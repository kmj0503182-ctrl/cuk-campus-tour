// 3D 이름표가 화면 끝이나 버튼에 걸려 글자가 잘려 보이지 않게 해요
const EDGE = 6;

export class LabelFit {
  private panels: DOMRect[] = [];
  private checked = -Infinity;
  private sizes = new Map<HTMLElement, [number, number]>(); // 반폭·반높이(px)

  constructor(
    private container: HTMLElement,
    private panelSelector: string,
  ) {
    document.fonts?.ready.then(() => this.reset());
    document.fonts?.addEventListener("loadingdone", this.reset);
  }

  reset = () => this.sizes.clear();

  dispose() {
    document.fonts?.removeEventListener("loadingdone", this.reset);
  }

  size(el: HTMLElement) {
    let size = this.sizes.get(el);
    if (!size && el.offsetWidth) this.sizes.set(el, (size = [el.offsetWidth / 2, el.offsetHeight / 2]));
    return size;
  }

  // 화면 안으로 옆걸음할 거리(px)
  shift(x: number, half: number) {
    const w = this.container.clientWidth;
    const at = Math.max(0, Math.min(w, x)); // 화면 밖으로 나간 것은 끝에 붙잡아 두지 않아요
    return Math.round(Math.max(half + EDGE, Math.min(w - half - EDGE, at)) - at);
  }

  slide(el: HTMLElement, dx: number) {
    const left = dx ? `${dx}px` : "";
    if (el.style.left !== left) el.style.left = left;
  }

  // 가운데가 화면 밖이거나, 위아래가 잘리거나, 버튼·안내나 다른 이름표에 가리면 숨겨요. 보이면 true
  place(el: HTMLElement, x: number, y: number, [hw, hh]: [number, number], dx: number, crowded = false) {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (performance.now() - this.checked > 250) {
      this.checked = performance.now();
      const root = this.container.parentElement;
      this.panels = root ? [...root.querySelectorAll(this.panelSelector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0) : [];
    }
    const at = x + dx;
    const cut = crowded || x < 0 || x > w || y - hh < 0 || y + hh > h || this.panels.some((r) => at + hw > r.left && at - hw < r.right && y + hh > r.top && y - hh < r.bottom);
    this.slide(el, dx);
    if (el.classList.contains("is-cut") !== cut) el.classList.toggle("is-cut", cut);
    return !cut;
  }
}
