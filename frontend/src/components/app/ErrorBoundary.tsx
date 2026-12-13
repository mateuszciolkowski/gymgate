import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

/**
 * Root error boundary: a render error shows a message with a reload button
 * instead of a white screen. It deliberately does NOT clear local data -
 * unsynced workouts stay in IndexedDB and are sent after the reload.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary] Render error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center"
        style={{ background: "var(--gg-bg)", color: "var(--gg-text)" }}
      >
        <h1 className="font-barlow font-extrabold text-[24px]">Coś poszło nie tak</h1>
        <p className="text-[14px]" style={{ color: "var(--gg-text-muted)" }}>
          Wystąpił nieoczekiwany błąd aplikacji. Twoje dane zapisane na
          urządzeniu są bezpieczne — odśwież aplikację, aby kontynuować.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl px-5 py-3 text-[14px] font-bold text-[var(--gg-on-accent)] border-none cursor-pointer"
          style={{ background: "var(--gg-btn-bg)" }}
        >
          Odśwież aplikację
        </button>
      </div>
    );
  }
}
