import { useEffect, useRef, useState } from "react";

import type { OutfitId } from "../../lib/departments";
import { INDOOR_PLANS } from "../../lib/indoor-plan";
import type { CharacterId } from "./characters";
import { Icon } from "./icons";
import type { IndoorScene } from "./indoor-scene";
import { MoveStick } from "./move-stick";

// 건물 안을 걸어 보는 전체 화면 창
export function IndoorDialog({
  planId,
  character,
  company,
  outfit,
  paused,
  onPhoto,
  onExit,
}: {
  planId: string;
  character: CharacterId;
  company: boolean;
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
  const [noModel, setNoModel] = useState(""); // 캐릭터를 못 불러왔을 때의 안내
  const room = plan.rooms.find((r) => r.id === roomId);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    stage.current?.focus();
    let gone = false;
    setNoModel("");
    import("./indoor-scene")
      .then(({ IndoorScene, NO_MODEL_NOTICE }) => {
        if (gone || !stage.current) return;
        scene.current = new IndoorScene(stage.current, plan, {
          character,
          company,
          outfit,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onRoom: setRoomId,
          onRest: setLying,
          onNoModel: () => setNoModel(NO_MODEL_NOTICE),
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
  }, [plan, character, company, outfit, onExit]);

  // 걸어갈 곳이 한 줄로 밀리는 휴대폰에서, 지금 있는 곳의 단추가 보이게 해요
  const go = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = go.current;
    const now = row?.querySelector<HTMLElement>(lying ? "button:last-child" : '[aria-pressed="true"]');
    if (!row || !now) return;
    const [a, b] = [row.getBoundingClientRect(), now.getBoundingClientRect()];
    row.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2 });
  }, [roomId, lying, state]);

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
        {state === "ready" && <MoveStick onMove={(x, y) => scene.current?.setStick(x, y)} />}
        <div role="status" aria-live="polite">
          {noModel && <p>{noModel}</p>}
          <strong>{lying ? "간이 침대" : room?.name}</strong>
          <p>{lying ? `누워서 쉬는 중이에요. ${character === "wheel" ? "휠체어는 침대 옆에 세워 뒀어요. " : ""}다시 움직이면 일어나요.` : room?.note}</p>
        </div>
        <div className="ct-indoor-go" ref={go} role="group" aria-label="걸어갈 곳">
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
      </section>
    </dialog>
  );
}
