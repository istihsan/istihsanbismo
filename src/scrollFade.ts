/**
 * One fading indicator for every hidden scrollbar, horizontal or vertical.
 * Native bars stay hidden. The mark appears while that element is scrolling
 * and fades out once it is still.
 */

const HIDE_MS = 700;
const MIN_THUMB = 28;

type State = {
  host: HTMLDivElement;
  x: HTMLDivElement;
  y: HTMLDivElement;
  timer: number;
  frame: number;
};

const states = new WeakMap<HTMLElement, State>();

function scrollerOf(target: EventTarget | null): HTMLElement | null {
  if (target === document || target === document.documentElement || target === document.body) {
    const root = document.scrollingElement;
    return root instanceof HTMLElement ? root : null;
  }
  return target instanceof HTMLElement ? target : null;
}

function onDark(el: HTMLElement): boolean {
  if (el === document.documentElement || el === document.body) {
    return Boolean(document.querySelector(".f1rc, .on-dark"));
  }
  return Boolean(el.closest(".f1rc, .on-dark"));
}

function ensure(el: HTMLElement): State {
  const existing = states.get(el);
  if (existing) return existing;
  const host = document.createElement("div");
  host.className = "scroll-fade";
  host.setAttribute("aria-hidden", "true");
  const x = document.createElement("div");
  x.className = "scroll-fade__thumb scroll-fade__thumb--x";
  const y = document.createElement("div");
  y.className = "scroll-fade__thumb scroll-fade__thumb--y";
  host.append(x, y);
  document.body.append(host);
  const state: State = { host, x, y, timer: 0, frame: 0 };
  states.set(el, state);
  return state;
}

function place(el: HTMLElement, state: State) {
  const maxX = el.scrollWidth - el.clientWidth;
  const maxY = el.scrollHeight - el.clientHeight;
  if (!el.isConnected || (maxX <= 1 && maxY <= 1)) {
    window.clearTimeout(state.timer);
    state.host.remove();
    states.delete(el);
    return;
  }

  const box =
    el === document.documentElement || el === document.body
      ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
      : el.getBoundingClientRect();
  state.host.style.left = `${box.left}px`;
  state.host.style.top = `${box.top}px`;
  state.host.style.width = `${box.width}px`;
  state.host.style.height = `${box.height}px`;
  state.host.classList.toggle("scroll-fade--on-dark", onDark(el));

  if (maxX > 1) {
    const width = Math.max(MIN_THUMB, (el.clientWidth / el.scrollWidth) * box.width);
    const travel = Math.max(0, box.width - width);
    state.x.hidden = false;
    state.x.style.width = `${width}px`;
    state.x.style.transform = `translate3d(${(el.scrollLeft / maxX) * travel}px, 0, 0)`;
  } else {
    state.x.hidden = true;
  }

  if (maxY > 1) {
    const height = Math.max(MIN_THUMB, (el.clientHeight / el.scrollHeight) * box.height);
    const travel = Math.max(0, box.height - height);
    state.y.hidden = false;
    state.y.style.height = `${height}px`;
    state.y.style.transform = `translate3d(0, ${(el.scrollTop / maxY) * travel}px, 0)`;
  } else {
    state.y.hidden = true;
  }

  state.host.classList.add("is-scrolling");
  window.clearTimeout(state.timer);
  state.timer = window.setTimeout(() => {
    state.host.classList.remove("is-scrolling");
    if (!el.isConnected) {
      state.host.remove();
      states.delete(el);
    }
  }, HIDE_MS);
}

function start() {
  document.addEventListener(
    "scroll",
    (event) => {
      const el = scrollerOf(event.target);
      if (!el) return;
      const state = ensure(el);
      cancelAnimationFrame(state.frame);
      state.frame = requestAnimationFrame(() => {
        state.frame = 0;
        place(el, state);
      });
    },
    { capture: true, passive: true },
  );
}

const mark = Symbol.for("scroll-fade");
const root = window as unknown as Record<symbol, boolean>;
if (!root[mark]) {
  root[mark] = true;
  start();
}
