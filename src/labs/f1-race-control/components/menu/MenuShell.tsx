import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { announceClose, announceOpen, subscribeOpen } from "./menuBus.ts";

export type MenuApi = {
  active: number;
  setActive: (index: number) => void;
  listId: string;
  pick: (index: number) => void;
  close: () => void;
};

type MenuShellProps = {
  id: string;
  value: string;
  disabled?: boolean;
  describedBy?: string;
  className?: string;
  /** Panel is at least this many pixels wide, then clamped to the viewport. */
  panelMinWidth?: number;
  /** Wider panels grow left from the trigger so they stay over their own column. */
  align?: "start" | "end";
  optionCount: number;
  onPick: (index: number) => void;
  /** Filter popovers stay open so a second choice can replace the first. */
  closeOnPick?: boolean;
  /** When false, the trigger does not point aria-activedescendant at a missing option. */
  descendants?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: (api: MenuApi) => ReactNode;
};

const MARGIN = 8;

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea"));
}

function isActionTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("[data-menu-action]"));
}

/**
 * Shared trigger, focus, escape, outside-click, single-open, and viewport placement.
 * Each menu draws its own panel.
 */
export function MenuShell({
  id,
  value,
  disabled = false,
  describedBy,
  className = "",
  panelMinWidth = 0,
  align = "start",
  optionCount,
  onPick,
  closeOnPick = true,
  descendants = true,
  onOpenChange,
  children,
}: MenuShellProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const onPickRef = useRef(onPick);
  const onOpenChangeRef = useRef(onOpenChange);
  const keyboardNav = useRef(false);
  const listId = useId();
  const count = Math.max(optionCount, 0);
  onPickRef.current = onPick;
  onOpenChangeRef.current = onOpenChange;

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const pick = useCallback(
    (index: number) => {
      if (index < 0 || index >= count) return;
      onPickRef.current(index);
      if (closeOnPick) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    },
    [closeOnPick, count],
  );

  useEffect(() => {
    onOpenChangeRef.current?.(open);
    if (!open) return;
    announceOpen(id);
    return () => announceClose(id);
  }, [id, open]);

  useEffect(() => subscribeOpen((next) => {
    if (next && next !== id) setOpen(false);
  }), [id]);

  useEffect(() => {
    setActive((index) => Math.min(index, Math.max(count - 1, 0)));
  }, [count]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
    if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
    setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const place = useCallback(() => {
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!root || !panel) return;
    const trigger = root.getBoundingClientRect();
    const below = window.innerHeight - trigger.bottom - MARGIN;
    const above = trigger.top - MARGIN;
    const placeAbove = below < 200 && above > below;
    const maxHeight = Math.max(112, Math.min(320, (placeAbove ? above : below) - 4));
    const width = Math.min(
      Math.max(trigger.width, panelMinWidth),
      window.innerWidth - MARGIN * 2,
    );
    let left = align === "end" ? trigger.right - width : trigger.left;
    if (left + width > window.innerWidth - MARGIN) {
      left = Math.max(MARGIN, window.innerWidth - MARGIN - width);
    }
    left = Math.max(MARGIN, left);
    const height = Math.min(panel.scrollHeight, maxHeight);
    const top = placeAbove
      ? Math.max(MARGIN, trigger.top - 4 - height)
      : Math.min(trigger.bottom + 4, window.innerHeight - MARGIN - height);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.width = `${width}px`;
    panel.style.maxHeight = `${maxHeight}px`;
  }, [align, panelMinWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const frame = requestAnimationFrame(place);
    const onScroll = (event: Event) => {
      const panel = panelRef.current;
      if (panel && event.target instanceof Node && panel.contains(event.target)) return;
      setOpen(false);
    };
    const onResize = () => place();
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, place, count]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("[data-menu-focus]")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open || !keyboardNav.current) return;
    keyboardNav.current = false;
    const panel = panelRef.current;
    const option = panel?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    const list = option?.closest(".f1rc-menu__list");
    if (!option || !(list instanceof HTMLElement)) return;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [active, open]);

  const onKey = (event: ReactKeyboardEvent) => {
    if (!open) {
      if (disabled || event.currentTarget !== triggerRef.current) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        keyboardNav.current = true;
        setActive(0);
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (count === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      keyboardNav.current = true;
      setActive((index) => Math.min(index + 1, count - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      keyboardNav.current = true;
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home" && !isTypingTarget(event.target)) {
      event.preventDefault();
      keyboardNav.current = true;
      setActive(0);
    } else if (event.key === "End" && !isTypingTarget(event.target)) {
      event.preventDefault();
      keyboardNav.current = true;
      setActive(count - 1);
    } else if (event.key === "Enter" && !isActionTarget(event.target)) {
      event.preventDefault();
      pick(active);
    } else if (event.key === " " && !isTypingTarget(event.target) && !isActionTarget(event.target)) {
      event.preventDefault();
      pick(active);
    }
  };

  const api: MenuApi = { active, setActive, listId, pick, close };

  return (
    <div ref={rootRef} className={`f1rc-menu${open ? " f1rc-menu--open" : ""} ${className}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className="f1rc-menu__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && descendants && count > 0 ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
        }}
        onKeyDown={onKey}
      >
        <span className="f1rc-menu__value">{value}</span>
        <span className="f1rc-menu__chevron" aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <div ref={panelRef} className={`f1rc-menu__panel ${className}`.trim()} onKeyDown={onKey}>
              {children(api)}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
