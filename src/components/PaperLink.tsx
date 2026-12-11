import type { MouseEvent } from "react";
import { Link, useNavigate, type LinkProps } from "react-router-dom";

/** Which shell the link lands in; styles/paper-transition.css animates each way. */
export type PaperToward = "paper" | "folder";

const ARRIVAL: Record<PaperToward, string> = {
  paper: ".briefing-paper",
  folder: ".folder",
};

/** Resolves once the destination shell has committed; the router renders in a transition. */
function arrived(selector: string): Promise<void> {
  return new Promise((resolve) => {
    if (document.querySelector(selector)) return resolve();
    const done = () => {
      observer.disconnect();
      window.clearTimeout(timeout);
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) done();
    });
    const timeout = window.setTimeout(done, 1000);
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

type PaperLinkProps = Omit<LinkProps, "to"> & { to: string; toward: PaperToward };

/** A Link between the folder and the standalone briefing paper, with a view transition. */
export function PaperLink({ to, toward, onClick, ...rest }: PaperLinkProps) {
  const navigate = useNavigate();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    const plain =
      event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    if (event.defaultPrevented || !plain || typeof document.startViewTransition !== "function") {
      return;
    }
    event.preventDefault();
    const root = document.documentElement;
    root.dataset.paperTransition = toward;
    const transition = document.startViewTransition(() => {
      navigate(to);
      return arrived(ARRIVAL[toward]);
    });
    void transition.finished.finally(() => delete root.dataset.paperTransition);
  }

  return <Link to={to} onClick={handleClick} {...rest} />;
}
