import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { F1Copy } from "../i18n/index.ts";
import { markStartupPlayed } from "../motion/startup.ts";

export type BootStep = "wait" | "ready" | "empty" | "failed";

type SessionBootProps = {
  sessionKey: number;
  title: string;
  sessionName: string;
  drivers: BootStep;
  timing: BootStep;
  circuit: BootStep;
  positions: BootStep;
  /** Real circuit path and its viewBox, once geometry has resolved. */
  path: string | null;
  viewBox: string | null;
  reduced: boolean;
  onRetry?: () => void;
  /** Panels may start their entrance while this overlay is still fading. */
  onReveal: () => void;
  onDone: () => void;
  copy: F1Copy;
};

const LEAVE_MS = 720;
/** One turn, started the moment the circuit exists. Dragging cannot cancel it. */
const SPIN_MS = 3400;

function label(step: BootStep, name: string, copy: F1Copy): string {
  if (step === "ready") return name;
  if (step === "empty") return `${name} — ${copy.boot.unavailable}`;
  if (step === "failed") return `${name} — ${copy.boot.failed}`;
  return name;
}

/**
 * Startup overlay. Each line follows a real query. The circuit turns as soon
 * as it exists, then waits for Replay memories. It never invents a percentage.
 */
export function SessionBoot({
  sessionKey,
  title,
  sessionName,
  drivers,
  timing,
  circuit,
  positions,
  path,
  viewBox,
  reduced,
  onRetry,
  onReveal,
  onDone,
  copy,
}: SessionBootProps) {
  const { boot } = copy;
  const [leaving, setLeaving] = useState(false);
  const [turned, setTurned] = useState(false);
  const spinning = Boolean(path) && !reduced;
  const finish = useRef(onDone);
  const reveal = useRef(onReveal);
  finish.current = onDone;
  reveal.current = onReveal;
  const blocked = drivers === "failed";
  const settled =
    drivers !== "wait" && timing !== "wait" && circuit !== "wait" && positions !== "wait";
  const ready = settled && !blocked;
  const canEnter = ready && (reduced || !path || turned);

  useEffect(() => {
    const root = document.documentElement;
    const scrollY = window.scrollY;
    root.classList.add("f1rc-boot-lock");

    const insideScrollableBoot = (target: EventTarget | null) => {
      const boot = document.querySelector(".f1rc-boot");
      return (
        boot instanceof HTMLElement &&
        boot.scrollHeight > boot.clientHeight + 1 &&
        target instanceof Node &&
        boot.contains(target)
      );
    };
    const stopScroll = (event: Event) => {
      if (insideScrollableBoot(event.target)) return;
      event.preventDefault();
    };
    const blockKeys = (event: KeyboardEvent) => {
      if (![" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      if (event.target instanceof HTMLElement && event.target.closest("button, a, input, textarea")) return;
      if (insideScrollableBoot(event.target)) return;
      event.preventDefault();
    };

    window.addEventListener("wheel", stopScroll, { passive: false, capture: true });
    window.addEventListener("touchmove", stopScroll, { passive: false, capture: true });
    window.addEventListener("keydown", blockKeys, { capture: true });
    return () => {
      root.classList.remove("f1rc-boot-lock");
      window.removeEventListener("wheel", stopScroll, { capture: true });
      window.removeEventListener("touchmove", stopScroll, { capture: true });
      window.removeEventListener("keydown", blockKeys, { capture: true });
      window.scrollTo(0, scrollY);
    };
  }, []);

  useEffect(() => {
    if (!path || reduced) return;
    const done = window.setTimeout(() => setTurned(true), SPIN_MS);
    return () => window.clearTimeout(done);
  }, [path, reduced]);

  const enter = () => {
    if (!canEnter || leaving) return;
    markStartupPlayed(sessionKey);
    reveal.current();
    if (reduced) {
      finish.current();
      return;
    }
    setLeaving(true);
    window.setTimeout(() => finish.current(), LEAVE_MS);
  };
  const memoriesRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, y: 0, px: 0, py: 0, active: false });
  const enterRef = useRef(enter);
  enterRef.current = enter;

  const holdCircuit = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const stage = stageRef.current;
    if (!stage) return;
    drag.current.active = true;
    drag.current.px = event.clientX;
    drag.current.py = event.clientY;
    stage.classList.add("is-dragging");
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer can already be gone. Moves still track while it stays over the circuit. */
    }
  };

  const turnCircuit = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const dx = event.clientX - drag.current.px;
    const dy = event.clientY - drag.current.py;
    drag.current.px = event.clientX;
    drag.current.py = event.clientY;
    drag.current.y += dx * 0.45;
    drag.current.x = Math.max(-75, Math.min(75, drag.current.x - dy * 0.32));
    if (orbitRef.current) {
      orbitRef.current.style.transform = `rotateX(${drag.current.x}deg) rotateY(${drag.current.y}deg)`;
    }
  };

  const releaseCircuit = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    drag.current.active = false;
    stageRef.current?.classList.remove("is-dragging");
    if (stageRef.current?.hasPointerCapture(event.pointerId)) {
      stageRef.current.releasePointerCapture(event.pointerId);
    }
  };

  useEffect(() => {
    if (canEnter) memoriesRef.current?.focus({ preventScroll: true });
  }, [canEnter]);

  useEffect(() => {
    if (!canEnter) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      enterRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEnter]);

  const lines: [BootStep, string][] = [
    ["ready", boot.session],
    [drivers, boot.drivers],
    [circuit, circuit === "ready" ? boot.align : boot.circuit],
    [timing, boot.timing],
    [positions, boot.positions],
  ];

  return (
    <div
      className={`f1rc-boot${leaving ? " is-leaving" : ""}${spinning ? " is-spinning" : ""}${path && !reduced ? " is-tilted" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="f1rc-boot__copy">
        <p className="f1rc-boot__kicker">{boot.title}</p>
        <h2 className="f1rc-boot__title">{title}</h2>
        <p className="f1rc-boot__session">{sessionName}</p>
        <ul className="f1rc-boot__steps">
          {lines.map(([step, name]) => (
            <li key={name} data-state={step}>
              {label(step, name, copy)}
            </li>
          ))}
        </ul>
        <p className="f1rc-boot__result">{ready ? boot.ready : blocked ? boot.failed : boot.title}</p>
        {blocked ? null : (
          <p className="f1rc-boot__actions">
            {canEnter ? (
              <button
                ref={memoriesRef}
                type="button"
                className="f1rc-button f1rc-button--primary f1rc-boot__enter"
                onClick={enter}
              >
                {boot.memories}
              </button>
            ) : null}
          </p>
        )}
        {blocked ? (
          <p className="f1rc-boot__actions">
            {onRetry ? (
              <button type="button" className="f1rc-text-button" onClick={onRetry}>
                {copy.states.retry}
              </button>
            ) : null}
            <button
              type="button"
              className="f1rc-text-button"
              onClick={() => {
                markStartupPlayed(sessionKey);
                reveal.current();
                finish.current();
              }}
            >
              {boot.continue}
            </button>
          </p>
        ) : null}
      </div>
      {path && !reduced ? (
        <div
          ref={stageRef}
          className="f1rc-boot__stage"
          aria-hidden="true"
          onPointerDown={holdCircuit}
          onPointerMove={turnCircuit}
          onPointerUp={releaseCircuit}
          onPointerCancel={releaseCircuit}
        >
          <div ref={orbitRef} className="f1rc-boot__orbit">
            <svg viewBox={viewBox ?? undefined} className="f1rc-boot__map">
              <path className="f1rc-boot__trace" d={path} pathLength={1} vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        </div>
      ) : null}
    </div>
  );
}
