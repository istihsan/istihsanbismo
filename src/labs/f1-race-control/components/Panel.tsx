import { forwardRef, type ReactNode } from "react";

type PanelProps = {
  id: string;
  heading: string;
  /** Workstation sequence mark, such as "01". Omitted on the explorer. */
  index?: string;
  /** Text readout beside the heading. */
  status?: string;
  statusError?: boolean;
  /** Announce status changes politely. Off for readouts that follow the replay, which change constantly. */
  statusLive?: boolean;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
};

/** The heading takes programmatic focus when the control that had it disappears. */
export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { id, heading, index, status, statusError = false, statusLive = true, className = "", footer, children },
  ref,
) {
  const headingId = `${id}-heading`;
  return (
    <section ref={ref} id={id} aria-labelledby={headingId} className={`f1rc-panel ${className}`}>
      <header className="f1rc-panel__head">
        <div className="f1rc-panel__id">
          {index ? (
            <span className="f1rc-panel__index" aria-hidden="true">
              {index}
            </span>
          ) : null}
          <h2 id={headingId} className="f1rc-panel__title" tabIndex={-1}>
            {heading}
          </h2>
        </div>
        {status !== undefined ? (
          <p
            role={statusLive ? "status" : undefined}
            className={`f1rc-panel__status${statusError ? " f1rc-panel__status--error" : ""}`}
          >
            {status}
          </p>
        ) : null}
      </header>
      <div className="f1rc-panel__body">{children}</div>
      {footer ? <div className="f1rc-panel__foot">{footer}</div> : null}
    </section>
  );
});
