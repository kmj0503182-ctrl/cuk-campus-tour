// 캐릭터를 가운데 두고 도는 카메라. 놓은 각도에 그대로 서고, 높낮이는 정해진 범위에서만 움직여요.
// 캐릭터와 카메라 사이에 벽이나 언덕이 끼면 각도는 두고 거리만 부드럽게 당겨요.
import * as THREE from "three";

export type RigRange = {
  tilt: { min: number; max: number }; // 수직에서 기운 각도(rad). 클수록 눕혀 봐요
  zoom: { min: number; max: number }; // 캐릭터까지의 거리
  ahead: number; // 거리의 이만큼 캐릭터 앞쪽(화면 안쪽)을 바라봐요
  close?: { near: number; far: number; drop: number }; // near보다 가까우면 drop만큼 아래(몸 가운데)를 바로 봐요. far까지 서서히 바뀌어요
};
const DEG = Math.PI / 180;
// 바깥: 수평에서 20°~55° 위. 지붕보다 건물 정면과 하늘이 보여요
export const OUTDOOR: RigRange = {
  tilt: { min: 35 * DEG, max: 70 * DEG },
  zoom: { min: 5, max: 140 },
  ahead: 0.25,
};
const TURN_SPEED = 0.8; // 화면 높이만큼 끌면 한 바퀴 × 이 값
const TILT_SPEED = TURN_SPEED * 0.6; // 위아래는 덜 민감하게
const FOLLOW = 10; // 작을수록 손을 뗀 뒤 더 미끄러지다 멈춰요
const DRAG_PX = 6; // 이만큼 끌기 전에는 누른 것으로 봐요
const REST = 0.15; // 이 시간(초) 동안 그대로면 멈춘 것으로 봐요
const ARM_MIN = 2.2; // 막혀도 이보다 가까이 가지 않아요
const ARM_GAP = 0.6; // 벽에서 띄우는 거리
const ARM_FAR = 40; // 이보다 멀리서 캠퍼스를 내려다볼 때는 당기지 않아요
const PULL_IN = 9;
const LET_OUT = 2.5; // 막힌 것이 없어지면 천천히 물러나요

const clamp = THREE.MathUtils.clamp;

export class CameraRig {
  readonly target = new THREE.Vector3();
  enabled = true;
  pinched = false; // 두 손가락을 쓴 동작이면 끝날 때 바닥을 누른 것으로 치지 않아요
  private now = { turn: 0, tilt: 1, zoom: 30 };
  private goal = { turn: 0, tilt: 1, zoom: 30 };
  private pull = 1; // 벽에 막혀 당긴 비율(1이면 그대로)
  private touches = new Map<number, { x: number; y: number }>();
  private dragging = false;
  private start = { x: 0, y: 0 };
  private spread = 0;
  private still = REST;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private el: HTMLElement,
    private instant: boolean,
    private floor: (x: number, z: number) => number,
    private range: RigRange = OUTDOOR,
    private reach?: (from: THREE.Vector3, to: THREE.Vector3) => number, // 벽이나 언덕에 닿기까지의 거리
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
    this.still = REST;
    this.pull = this.free();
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
    if (!jump) return;
    this.now = { ...aim };
    this.still = REST;
    this.pull = this.free();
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
    const free = this.free();
    this.pull += (free - this.pull) * (this.instant ? 1 : 1 - Math.exp(-dt * (free < this.pull ? PULL_IN : LET_OUT)));
    this.place();
  }

  private place() {
    const { turn, tilt, zoom } = this.now;
    const near = zoom * this.pull;
    this.eyeAt(this.target, { turn, tilt, zoom: near }, this.camera.position);
    // 가까이 당기면 캐릭터가 화면 아래로 밀리지 않게 몸 가운데를 바라봐요
    const { close } = this.range;
    const wide = close ? THREE.MathUtils.smoothstep(near, close.near, close.far) : 1;
    const ahead = near * this.range.ahead * wide;
    const y = this.target.y - (close ? close.drop * (1 - wide) : 0);
    this.camera.lookAt(this.target.x - Math.sin(turn) * ahead, y, this.target.z - Math.cos(turn) * ahead);
  }

  // 벽이나 언덕에 막히지 않으려면 거리를 얼마나 줄여야 하는지(비율)
  private free() {
    const { zoom } = this.now;
    if (!this.reach || zoom > ARM_FAR) return 1;
    const far = this.reach(this.target, new THREE.Vector3().setFromSphericalCoords(zoom + ARM_GAP, this.now.tilt, this.now.turn).add(this.target));
    return clamp((far - ARM_GAP) / zoom, Math.min(1, ARM_MIN / zoom), 1);
  }

  private zoomBy(by: number) {
    // 벽 때문에 당겨져 있으면 지금 보이는 거리에서부터 더 당겨요
    if (by < 1 && this.pull < 1) {
      this.now.zoom = Math.max(this.range.zoom.min, this.now.zoom * this.pull);
      this.goal.zoom = Math.min(this.goal.zoom, this.now.zoom);
      this.pull = 1;
    }
    this.goal.zoom = clamp(this.goal.zoom * by, this.range.zoom.min, this.range.zoom.max);
  }

  private gap() {
    const [a, b] = [...this.touches.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }

  private onDown = (e: PointerEvent) => {
    if (!this.enabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (this.touches.size === 0) {
      this.pinched = false;
      this.dragging = false;
      this.start = { x: e.clientX, y: e.clientY };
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
      this.zoomBy(this.spread / gap);
      this.spread = gap;
      return;
    }
    if (!this.dragging) {
      if (Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) < DRAG_PX) return;
      this.dragging = true;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    const lap = (Math.PI * 2) / (this.el.clientHeight || 1);
    this.goal.turn -= dx * lap * TURN_SPEED;
    this.goal.tilt = clamp(this.goal.tilt - dy * lap * TILT_SPEED, this.range.tilt.min, this.range.tilt.max);
  };

  private onEnd = (e: PointerEvent) => void this.touches.delete(e.pointerId);

  private onWheel = (e: WheelEvent) => {
    if (!this.enabled) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1) * (e.ctrlKey ? 10 : 1);
    this.zoomBy(Math.exp(clamp(px, -240, 240) * 0.0008));
  };

  private onMenu = (e: Event) => e.preventDefault();
}
