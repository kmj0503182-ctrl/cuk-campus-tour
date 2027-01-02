import { useEffect, useRef, type RefObject } from "react";

import { CAMPUS_MAP } from "../../lib/campus-map";
import { findRoute, onCampusMap, routeSummary, type RouteGuide, type RoutePoint } from "../../lib/route-guides";
import { BUILDINGS } from "../../lib/campus-data";
import type { GuideState } from "./campus-scene";
import { Icon } from "./icons";

const nameOf = (id: string) => BUILDINGS.find((b) => b.id === id)?.shortName ?? "";

// 학교 지도에서 지나가는 곳만 크게 보여 주고 길을 그려요. 번호는 아래 순서와 같아요
function RouteMap({ guide }: { guide: RouteGuide }) {
  const all = guide.steps.flatMap((s) => (s.path ?? []).map(onCampusMap));
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const pad = 38;
  const [x0, y0] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  const [w, h] = [Math.max(...xs) + pad - x0, Math.max(...ys) + pad - y0];
  const k = Math.max(w, h) / 420; // 어느 길이든 선과 번호가 비슷한 크기로 보이게
  const line = (path: RoutePoint[]) => path.map((p) => onCampusMap(p).map((v) => v.toFixed(1)).join(",")).join(" ");
  // 번호: 걷는 구간은 가운데쯤, 엘리베이터는 타는 자리와 내리는 자리 사이
  const marks = guide.steps.map((s, i): RoutePoint => {
    if (s.path) {
      const pts = s.path.map(onCampusMap);
      const legs = pts.slice(1).map((p, j) => Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]));
      let left = legs.reduce((a, b) => a + b, 0) / 2;
      for (let j = 0; j < legs.length; j++) {
        if (left <= legs[j]) return [pts[j][0] + ((pts[j + 1][0] - pts[j][0]) * left) / legs[j], pts[j][1] + ((pts[j + 1][1] - pts[j][1]) * left) / legs[j]];
        left -= legs[j];
      }
      return pts[pts.length - 1];
    }
    const [a, b] = [onCampusMap(guide.steps[i - 1].path!.at(-1)!), onCampusMap(guide.steps[i + 1].path![0])];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  });
  const end = onCampusMap(guide.steps.at(-1)!.path!.at(-1)!);
  return (
    <svg className="ct-route-map" viewBox={`${x0} ${y0} ${w} ${h}`} role="img" aria-label={`학교 지도에 그린 정문에서 ${nameOf(guide.id)}까지 가는 길. 자세한 순서는 아래 글로 읽을 수 있어요.`}>
      <image href={CAMPUS_MAP.href} width={CAMPUS_MAP.width} height={CAMPUS_MAP.height} />
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        {guide.steps.map((s, i) => {
          if (s.path) return <polyline key={i} points={line(s.path)} stroke="#fff" strokeWidth={9 * k} />;
          return <polyline key={i} points={line([guide.steps[i - 1].path!.at(-1)!, guide.steps[i + 1].path![0]])} stroke="#3b78c2" strokeWidth={4 * k} strokeDasharray={`${0.1 * k} ${7 * k}`} />;
        })}
        {guide.steps.map((s, i) => s.path && <polyline key={i} points={line(s.path)} stroke={s.steep ? "#c2410c" : "#d3202a"} strokeWidth={5 * k} strokeDasharray={s.steep ? `${6 * k} ${7 * k}` : undefined} />)}
      </g>
      <circle cx={end[0]} cy={end[1]} r={6 * k} fill="#d3202a" stroke="#fff" strokeWidth={2.5 * k} />
      {marks.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <circle r="10" fill={guide.steps[i].lift ? "#3b78c2" : "#0b2a6f"} stroke="#fff" strokeWidth="2" />
          <text y="4.6" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function RouteDialog({
  id,
  now,
  canWalk,
  onWalk,
  onClose,
}: {
  id: string | null;
  now: number | null; // 따라가는 중이면 지금 몇 번째 순서인지
  canWalk: boolean;
  onWalk: (guide: RouteGuide) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const guide = findRoute(id);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (id && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>("[data-first]")?.focus();
      d.scrollTop = 0;
    }
    if (!id && d.open) d.close();
  }, [id]);
  const sum = guide && routeSummary(guide);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--route" aria-labelledby="ct-route-title" onClose={onClose}>
      {guide && sum && (
        <>
          <div className="ct-browse-head">
            <h2 id="ct-route-title" tabIndex={-1} data-first>
              정문에서 {nameOf(guide.id)}까지
            </h2>
            <button type="button" className="ct-x" onClick={onClose} aria-label="가는 길 닫기">
              <Icon kind="close" size={18} />
            </button>
          </div>
          <ul className="ct-route-sum">
            <li>계단 없는 길</li>
            <li>약 {sum.length}m</li>
            <li>엘리베이터 {sum.lifts}번</li>
            <li data-steep>급경사 약 {sum.steep}m</li>
          </ul>
          {guide.note && <p className="ct-route-note">{guide.note}</p>}
          <RouteMap guide={guide} />
          <p className="ct-route-key">
            <i data-kind="steep" aria-hidden="true" /> 점선은 급경사, <i data-kind="lift" aria-hidden="true" /> 파란 번호는 엘리베이터예요.
          </p>
          <ol className="ct-route-steps">
            {guide.steps.map((s, i) => (
              <li key={i} aria-current={now === i ? "step" : undefined}>
                <span className="ct-route-num" data-lift={s.lift ? "" : undefined} aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <strong>{s.title}</strong>
                  {s.note && <p>{s.note}</p>}
                  {s.warn && (
                    <p className="ct-route-warn">
                      <Icon kind="warning" size={18} />
                      <span>
                        <span className="ct-sr">주의: </span>
                        {s.warn}
                      </span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="ct-route-goal">도착: {guide.goal}</p>
          <p className="ct-route-check">
            이 길은 학교 지도와 시설조사 자료로 만들었고, 처음부터 끝까지 휠체어로 다녀 보며 확인하지는 않았어요. 거리는 지도로 잰 어림값이에요. 건물이 닫힌 시간에는 엘리베이터를 탈 수 없어요.
          </p>
          <div className="ct-route-go">
            <button type="button" className="ct-help-close" disabled={!canWalk} onClick={() => onWalk(guide)}>
              {now === null ? "3D로 따라가기" : "정문부터 다시 따라가기"}
            </button>
            {!canWalk && <p>3D 지도가 열리면 따라갈 수 있어요.</p>}
          </div>
        </>
      )}
    </dialog>
  );
}

// 3D로 따라가는 동안 화면 아래에 지금 할 일을 보여 줘요
export function GuideBar({ state, onResume, onList, onStop, barRef }: { state: GuideState; onResume: () => void; onList: () => void; onStop: () => void; barRef: RefObject<HTMLDivElement | null> }) {
  const guide = findRoute(state.id);
  if (!guide) return null;
  const done = state.phase === "arrived";
  return (
    <div className="ct-guide" role="group" aria-label="길 안내" tabIndex={-1} ref={barRef}>
      <p role="status" aria-live="polite">
        <b>{done ? "도착" : `${state.step + 1}/${guide.steps.length}`}</b>
        <span>{done ? guide.arrive : guide.steps[state.step].title}</span>
      </p>
      <div>
        {state.phase === "paused" && (
          <button type="button" className="ct-guide-go" onClick={onResume}>
            이어서 가기
          </button>
        )}
        <button type="button" onClick={onList}>
          전체 순서
        </button>
        <button type="button" onClick={onStop}>
          안내 끝내기
        </button>
      </div>
    </div>
  );
}
