// 캐릭터를 가운데 두고 도는 카메라. 한 손으로 끌어도 화면이 출렁이지 않게
// 좌우 돌리기와 높낮이를 나누고, 손을 떼면 높낮이와 줌이 가까운 단계에 멈춰요.
import * as THREE from "three";

export type RigRange = {
  tilt: { min: number; max: number; stops: number[] }; // 수직에서 기운 각도(rad). 클수록 눕혀 봐요
  zoom: { min: number; max: number; stops: number[] }; // 캐릭터까지의 거리
};
// 바깥: 높낮이는 위에서·비스듬히, 줌은 가까이·보통·전체
const OUTDOOR: RigRange = {
  tilt: { min: 0.3, max: 1.12, stops: [0.4, 0.96] },
  zoom: { min: 5, max: 140, stops: [12.5, 25, 80] },
};
const LEAVE = 0.35; // 다음 단계까지의 거리에서 이만큼 움직이면 넘어가요(작을수록 잘 넘어가요)
const TURN_SPEED = 0.8; // 화면 높이만큼 끌면 한 바퀴 × 이 값
const TILT_SPEED = 0.4;
const FOLLOW = 16; // 클수록 손을 바로 따라오고, 단계에 빨리 멈춰요
const LOCK_PX = 6; // 이만큼 끈 뒤에 좌우인지 위아래인지 정해요
const REST = 0.15; // 이 시간(초) 동안 그대로면 멈춘 것으로 봐요

const clamp = THREE.MathUtils.clamp;

// 움직인 쪽을 살짝 편들어 멈출 단계를 골라요
function pickStop(stops: number[], from: number, to: number) {
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b] = [stops[i], stops[i + 1]];
    if (to <= a) return a;
    if (to < b) {
      const line = to > from ? LEAVE : to < from ? 1 - LEAVE : 0.5;
      return (to - a) / (b - a) < line ? a : b;
    }
  }
  return stops[stops.length - 1];
}

export class CameraRig {
  readonly target = new THREE.Vector3();
  enabled = true;
  snapping = true;
  pinched = false; // 두 손가락을 쓴 동작이면 끝날 때 바닥을 누른 것으로 치지 않아요
  private now = { turn: 0, tilt: 1, zoom: 30 };
  private goal = { turn: 0, tilt: 1, zoom: 30 };
  private from = { tilt: 1, zoom: 30 }; // 끌기 시작할 때의 값
  private touches = new Map<number, { x: number; y: number }>();
  private axis: "turn" | "tilt" | "both" | null = null;
  private start = { x: 0, y: 0 };
  private spread = 0;
  private still = REST;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private el: HTMLElement,
    private instant: boolean,
    private floor: (x: number, z: number) => number,
    private range: RigRange = OUTDOOR,
  ) {
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointermove", this.onMove);
    el.addEventListener("pointerup", this.onEnd);
    el.addEventListener("pointercancel", this.onEnd);
    el.addEventListener("wheel", this.onWheel, { passive: false });
    el.addEventListener("contextmenu", this.onMenu);
  }

  dispose() {
    const { el } = this;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointermove", this.onMove);
    el.removeEventListener("pointerup", this.onEnd);
    el.removeEventListener("pointercancel", this.onEnd);
    el.removeEventListener("wheel", this.onWheel);
    el.removeEventListener("contextmenu", this.onMenu);
  }

  // 시점을 돌리거나 당기는 중인지(걸을 때 따라가는 움직임은 빼요)
  get moving() {
    return this.still < REST;
  }

  get yaw() {
    return this.now.turn;
  }

  // 카메라를 직접 옮긴 뒤에 불러요
  sync() {
    const s = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.target));
    this.now = { turn: s.theta, tilt: clamp(s.phi, this.range.tilt.min, this.range.tilt.max), zoom: clamp(s.radius, this.range.zoom.min, this.range.zoom.max) };
    this.goal = { ...this.now };
    this.from = { ...this.now };
    this.still = REST;
    this.place();
  }

  // 지금 향하고 있는 시점(좌우, 높낮이, 거리)
  get aim() {
    return { ...this.goal };
  }

  // 그 시점에서 at을 볼 때 카메라가 놓일 자리
  eyeAt(at: THREE.Vector3, { turn, tilt, zoom }: { turn: number; tilt: number; zoom: number }, out = new THREE.Vector3()) {
    out.setFromSphericalCoords(zoom, tilt, turn).add(at);
    out.y = Math.max(out.y, this.floor(out.x, out.z)); // 오르막에서 땅속으로 들어가지 않게
    return out;
  }

  // 시점을 바꿔요. jump면 움직임 없이 바로
  look(aim: { turn: number; tilt: number; zoom: number }, jump: boolean) {
    this.goal = { ...aim };
    this.from = { tilt: aim.tilt, zoom: aim.zoom };
    if (!jump) return;
    this.now = { ...aim };
    this.still = REST;
    this.place();
  }

  update(dt: number) {
    const { now, goal } = this;
    const k = this.instant ? 1 : 1 - Math.exp(-dt * FOLLOW);
    const far = Math.max(Math.abs(goal.turn - now.turn), Math.abs(goal.tilt - now.tilt), Math.abs(Math.log(goal.zoom / now.zoom)));
    if (far < 0.002) {
      Object.assign(now, goal);
      this.still += dt;
    } else {
      now.turn += (goal.turn - now.turn) * k;
      now.tilt += (goal.tilt - now.tilt) * k;
      now.zoom *= Math.pow(goal.zoom / now.zoom, k);
      this.still = 0;
    }
    this.place();
  }

  private place() {
    this.eyeAt(this.target, this.now, this.camera.position);
    this.camera.lookAt(this.target);
  }

  private gap() {
    const [a, b] = [...this.touches.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }

  private onDown = (e: PointerEvent) => {
    if (!this.enabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (this.touches.size === 0) {
      this.pinched = false;
      this.axis = null;
      this.start = { x: e.clientX, y: e.clientY };
      this.from = { tilt: this.goal.tilt, zoom: this.goal.zoom };
    }
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.el.setPointerCapture(e.pointerId);
    if (this.touches.size === 2) {
      this.pinched = true;
      this.spread = this.gap();
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.touches.get(e.pointerId);
    if (!p || !this.enabled) return;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    if (this.pinched) {
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.touches.size !== 2) return; // 한 손가락만 남아도 갑자기 돌지 않게
      const gap = this.gap();
      this.goal.zoom = clamp((this.goal.zoom * this.spread) / gap, this.range.zoom.min, this.range.zoom.max);
      this.spread = gap;
      return;
    }
    if (!this.axis) {
      const [sx, sy] = [Math.abs(e.clientX - this.start.x), Math.abs(e.clientY - this.start.y)];
      if (Math.hypot(sx, sy) < LOCK_PX) return;
      this.axis = e.pointerType === "mouse" ? "both" : sy > sx * 1.2 ? "tilt" : "turn";
    }
    p.x = e.clientX;
    p.y = e.clientY;
    const lap = (Math.PI * 2) / (this.el.clientHeight || 1);
    if (this.axis !== "tilt") this.goal.turn -= dx * lap * TURN_SPEED;
    if (this.axis !== "turn") this.goal.tilt = clamp(this.goal.tilt - dy * lap * TILT_SPEED, this.range.tilt.min, this.range.tilt.max);
  };

  private onEnd = (e: PointerEvent) => {
    if (!this.touches.delete(e.pointerId) || this.touches.size > 0 || !this.enabled || !this.snapping) return;
    // 이번에 움직인 것만 단계에 맞춰요
    const { goal, from } = this;
    if (goal.tilt !== from.tilt) goal.tilt = pickStop(this.range.tilt.stops, from.tilt, goal.tilt);
    if (goal.zoom !== from.zoom) goal.zoom = Math.exp(pickStop(this.range.zoom.stops.map(Math.log), Math.log(from.zoom), Math.log(goal.zoom)));
  };

  // 마우스 휠은 한 칸씩 끊어 굴리므로 단계 없이 그대로 둬요
  private onWheel = (e: WheelEvent) => {
    if (!this.enabled) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1) * (e.ctrlKey ? 10 : 1);
    this.goal.zoom = clamp(this.goal.zoom * Math.exp(clamp(px, -240, 240) * 0.0008), this.range.zoom.min, this.range.zoom.max);
  };

  private onMenu = (e: Event) => e.preventDefault();
}
