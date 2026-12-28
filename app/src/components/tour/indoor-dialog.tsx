import { useEffect, useRef, useState } from "react";

import type { OutfitId } from "../../lib/departments";
import { INDOOR_PLANS } from "../../lib/indoor-plan";
import type { CharacterId } from "./characters";
import { Icon } from "./icons";
import type { IndoorScene } from "./indoor-scene";

// 건물 안을 걸어 보는 전체 화면 창
export function IndoorDialog({
  planId,
  character,
  outfit,
  paused,
  onPhoto,
  onExit,
}: {
  planId: string;
  character: CharacterId;
  outfit: OutfitId | null;
  paused: boolean;
  onPhoto: (take: () => { shot: HTMLCanvasElement; place: string } | undefined) => void;
  onExit: () => void;
}) {
  const plan = INDOOR_PLANS[planId];
  const ref = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<IndoorScene | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [roomId, setRoomId] = useState(plan.rooms[0].id);
  const [lying, setLying] = useState(false);
  const room = plan.rooms.find((r) => r.id === roomId);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    stage.current?.focus();
    let gone = false;
    import("./indoor-scene")
      .then(({ IndoorScene }) => {
        if (gone || !stage.current) return;
        scene.current = new IndoorScene(stage.current, plan, {
          character,
          outfit,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onRoom: setRoomId,
          onRest: setLying,
          onExit,
        });
        setState("ready");
      })
      .catch((err) => {
        console.error(err);
        if (!gone) setState("failed");
      });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [plan, character, outfit, onExit]);

  useEffect(() => {
    if (state === "ready") scene.current?.setPaused(paused);
  }, [paused, state]);

  return (
    <dialog
      ref={ref}
      className="ct-indoor"
      aria-labelledby="ct-indoor-title"
      onCancel={(e) => {
        e.preventDefault();
        onExit();
      }}
    >
      <div ref={stage} className="ct-stage" tabIndex={0} role="region" aria-label={`${plan.title} 실내. 화살표 키나 W, A, S, D 키로 움직이거나 아래 단추로 방까지 걸어갈 수 있어요.`} />
      <header className="ct-indoor-head">
        <h2 id="ct-indoor-title">{plan.title}</h2>
        <button
          type="button"
          className="ct-indoor-photo"
          disabled={state !== "ready"}
          onClick={() => onPhoto(() => scene.current ? { shot: scene.current.takePhoto(), place: plan.title } : undefined)}
        >
          <Icon kind="camera" />
          인증샷
        </button>
        <button type="button" onClick={onExit}>
          밖으로 나가기
        </button>
      </header>
      {state !== "ready" && (
        <p className="ct-veil" role="status">
          {state === "loading" ? "실내를 준비하는 중이에요…" : "실내를 열지 못했어요. 밖으로 나갔다가 다시 들어와 주세요."}
        </p>
      )}
      <section className="ct-indoor-info" aria-label="실내 안내">
        <div role="status" aria-live="polite">
          <strong>{lying ? "간이 침대" : room?.name}</strong>
          <p>{lying ? `누워서 쉬는 중이에요. ${character === "wheel" ? "휠체어는 침대 옆에 세워 뒀어요. " : ""}다시 움직이면 일어나요.` : room?.note}</p>
        </div>
        <div className="ct-indoor-go" role="group" aria-label="걸어갈 곳">
          {plan.rooms
            .filter((r) => r.goTo)
            .map((r) => (
              <button key={r.id} type="button" disabled={state !== "ready"} aria-pressed={r.id === roomId} onClick={() => scene.current?.goTo(r.id)}>
                {r.name}
              </button>
            ))}
          {plan.beds && (
            <button type="button" disabled={state !== "ready"} aria-pressed={lying} onClick={() => scene.current?.goToBed()}>
              침대에 눕기
            </button>
          )}
        </div>
        <details className="ct-indoor-note">
          <summary>배치 안내와 출처</summary>
          <p>
            {plan.caveat} 출처:{" "}
            {plan.source.href ? (
              <a href={plan.source.href} target="_blank" rel="noreferrer">
                {plan.source.label}
                <span className="ct-sr"> (새 창)</span>
              </a>
            ) : (
              plan.source.label
            )}
          </p>
        </details>
      </section>
    </dialog>
  );
}
