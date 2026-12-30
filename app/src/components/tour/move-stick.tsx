import { useEffect, useRef, useState } from "react";

// 손가락으로 끌어서 걷는 동그란 막대(터치 화면에서만 보여요)
export function MoveStick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  const pad = useRef({ x: 0, y: 0, half: 1 }); // 손을 댔을 때의 가운데. 끄는 동안 아래 안내판 높이가 바뀌어도 방향이 흔들리지 않아요
  const move = useRef(onMove);
  move.current = onMove;
  useEffect(() => () => move.current(0, 0), []);
  const set = (e: React.PointerEvent<HTMLDivElement>) => {
    const { half } = pad.current;
    let x = (e.clientX - pad.current.x) / (half * 0.7);
    let y = (e.clientY - pad.current.y) / (half * 0.7);
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    setKnob({ x, y });
    move.current(len < 0.15 ? 0 : x, len < 0.15 ? 0 : -y);
  };
  const end = () => {
    active.current = null;
    setKnob({ x: 0, y: 0 });
    move.current(0, 0);
  };
  return (
    <div
      className="ct-stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pad.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, half: r.width / 2 };
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => {
        if (active.current === e.pointerId) set(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span style={{ transform: `translate(${knob.x * 38}px, ${knob.y * 38}px)` }} />
    </div>
  );
}
