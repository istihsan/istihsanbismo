import { Component, type ReactNode } from "react";

type Props = { children: ReactNode };

/** A lazy route whose chunk fails to load (offline, stale deploy) offers a manual reload. */
export class LazyRouteBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  // Not getDerivedStateFromError: its class keyword doubles as a Tailwind utility name
  // and would add a rule to the global stylesheet.
  componentDidCatch() {
    this.setState({ failed: true });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const indonesian = window.location.pathname.startsWith("/id/");
    return (
      <main className="plate font-sans antialiased">
        <p role="alert" className="prose">
          {indonesian ? "Halaman ini gagal dimuat." : "This page could not be loaded."}
        </p>
        <p className="prose">
          <a href={window.location.href} className="underline underline-offset-4">
            {indonesian ? "Muat ulang" : "Reload"}
          </a>
        </p>
      </main>
    );
  }
}
