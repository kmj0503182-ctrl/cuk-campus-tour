import { useEffect, useRef, useState } from "react";

import { Icon } from "./icons";

// 글씨 크기, 고대비, 시점 고정, 흩날리는 꽃잎·낙엽·눈. 이 기기에서 기억해요
export type ViewSettings = { text: "base" | "large" | "xlarge"; contrast: boolean; snap: boolean; falling: boolean };

const VIEW_KEY = "cuk-tour-view";
const TEXT_SIZES: { id: ViewSettings["text"]; name: string; scale: number }[] = [
  { id: "base", name: "보통", scale: 1 },
  { id: "large", name: "크게", scale: 1.15 },
  { id: "xlarge", name: "아주 크게", scale: 1.3 },
];

export function useViewSettings() {
  const [view, setView] = useState<ViewSettings>({ text: "base", contrast: false, snap: true, falling: false });

  useEffect(() => {
    let saved: Partial<ViewSettings> | null = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(VIEW_KEY) ?? "null") as Partial<ViewSettings> | null;
    } catch {
      // 저장소를 쓸 수 없으면 기기 설정만 따라요
    }
    setView({
      text: TEXT_SIZES.find((t) => t.id === saved?.text)?.id ?? "base",
      contrast: typeof saved?.contrast === "boolean" ? saved.contrast : window.matchMedia("(prefers-contrast: more)").matches,
      snap: typeof saved?.snap === "boolean" ? saved.snap : true,
      // 움직임 줄이기를 켠 기기에서는 직접 켤 때만 날려요
      falling: typeof saved?.falling === "boolean" ? saved.falling : !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
  }, []);

  // 글씨 크기는 모두 rem이라 문서 기준 크기만 바꾸면 함께 커져요
  useEffect(() => {
    const scale = TEXT_SIZES.find((t) => t.id === view.text)!.scale;
    const root = document.documentElement.style;
    root.fontSize = scale === 1 ? "" : `${scale * 100}%`;
    root.setProperty("--ct-zoom", String(scale));
    return () => {
      root.fontSize = "";
      root.removeProperty("--ct-zoom");
    };
  }, [view.text]);

  const change = (next: Partial<ViewSettings>) => {
    const all = { ...view, ...next };
    setView(all);
    try {
      window.localStorage.setItem(VIEW_KEY, JSON.stringify(all));
    } catch {
      // 기억하지 못해도 이번에는 그대로 적용돼요
    }
  };
  return [view, change] as const;
}

export function ViewDialog({ open, view, onChange, onClose }: { open: boolean; view: ViewSettings; onChange: (next: Partial<ViewSettings>) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--view" aria-labelledby="ct-view-title" onClose={onClose}>
      <div className="ct-browse-head">
        <h2 id="ct-view-title">화면 설정</h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="화면 설정 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      <fieldset className="ct-text-sizes">
        <legend>글씨 크기</legend>
        <div>
          {TEXT_SIZES.map((t) => (
            <label key={t.id}>
              <input type="radio" name="ct-text" checked={view.text === t.id} onChange={() => onChange({ text: t.id })} />
              <span aria-hidden="true" style={{ fontSize: `${17 * t.scale}px` }}>
                가
              </span>
              {t.name}
            </label>
          ))}
        </div>
        <p className="ct-text-note">모바일에서는 &lsquo;아주 크게&rsquo;&#8288;가 불편할 수 있어요. PC로 보면 편해요.</p>
      </fieldset>
      <button type="button" className="ct-switch" role="switch" aria-checked={view.contrast} onClick={() => onChange({ contrast: !view.contrast })}>
        <span>
          <strong>고대비</strong>
          <small>글과 버튼의 색을 더 또렷하게 해요</small>
        </span>
        <i aria-hidden="true" />
      </button>
      <button type="button" className="ct-switch" role="switch" aria-checked={view.snap} onClick={() => onChange({ snap: !view.snap })}>
        <span>
          <strong>시점 자동 맞춤</strong>
          <small>손을 떼면 어중간한 각도와 크기를 반듯하게 맞춰요</small>
        </span>
        <i aria-hidden="true" />
      </button>
      <p className="ct-photo-note">이 기기에서 다음에도 그대로 보여요. 3D 그림의 색은 바뀌지 않아요.</p>
    </dialog>
  );
}
