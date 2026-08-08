export default function LoadingBooksPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden bg-background px-4 py-8 font-sans text-foreground sm:px-6">
      <div className="relative h-full w-full max-w-3xl">
        <div aria-hidden className="pointer-events-none absolute inset-y-4 -right-4 z-0 border border-border bg-surface-muted/60" />
        <div aria-hidden className="pointer-events-none absolute inset-y-2 -right-2 z-0 border border-border bg-surface-muted/80" />

        <main className="relative z-10 flex h-full min-h-[calc(100dvh-8rem)] w-full max-w-3xl flex-1 flex-col items-center gap-10 overflow-visible border border-border bg-surface py-16 pl-20 pr-10 sm:items-start sm:py-24 sm:pl-24 sm:pr-16">
          <div className="absolute inset-y-0 left-0 z-10 w-12 bg-linear-to-b from-red-700 to-red-900 shadow-[inset_-2px_0_0_rgba(255,255,255,0.18)] sm:w-14">
            <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs font-semibold uppercase tracking-[0.22em] text-red-50 [writing-mode:vertical-rl] [text-orientation:mixed] transform-[rotate(180deg)] sm:text-sm">
              Radical Book Club
            </span>
          </div>

          <div className="w-full animate-pulse space-y-6">
            <div className="h-10 w-48 rounded bg-surface-muted" />
            <div className="space-y-3">
              <div className="h-4 w-full rounded bg-surface-muted" />
              <div className="h-4 w-11/12 rounded bg-surface-muted" />
              <div className="h-4 w-10/12 rounded bg-surface-muted" />
              <div className="h-4 w-9/12 rounded bg-surface-muted" />
              <div className="h-4 w-8/12 rounded bg-surface-muted" />
            </div>
            <p className="text-sm text-muted">Loading books…</p>
          </div>
        </main>
      </div>
    </div>
  );
}
