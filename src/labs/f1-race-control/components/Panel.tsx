import { forwardRef, type ReactNode } from "react";

type PanelProps = {
  id: string;
  heading: string;
  /** Text readout beside the heading; announced politely when it changes. */
  status?: string;
  statusError?: boolean;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
};

export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { id, heading, status, statusError = false, className = "", footer, children },
  ref,
) {
  const headingId = `${id}-heading`;
  return (
    <section ref={ref} id={id} aria-labelledby={headingId} className={`f1rc-panel ${className}`}>
      <header className="f1rc-panel__head">
        <h2 id={headingId} className="f1rc-panel__title">
          {heading}
        </h2>
        {status !== undefined ? (
          <p
            role="status"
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
