export default function LoadingBookDetailPage() {
  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background p-6 text-foreground">
      <div className="mx-auto mt-2 flex min-h-0 w-full max-w-[1600px] flex-1">
        <div className="relative h-full min-h-0 overflow-hidden border border-border bg-surface shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] dark:shadow-[0_24px_60px_-24px_rgba(2,6,23,0.9)] lg:grid lg:grid-cols-2">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-7 -translate-x-1/2 bg-linear-to-r from-slate-900/10 via-slate-900/0 to-slate-900/10 opacity-70 blur-[0.2px] lg:block dark:from-black/40 dark:via-black/10 dark:to-black/40 dark:opacity-35"
          />

          <section className="min-w-0 border-b border-border bg-surface-muted/40 p-8 lg:border-b-0 lg:border-r lg:px-10 lg:py-10">
            <div className="animate-pulse space-y-6">
              <div className="h-8 w-40 rounded bg-surface-muted" />
              <div className="space-y-3">
                <div className="h-4 w-full rounded bg-surface-muted" />
                <div className="h-4 w-11/12 rounded bg-surface-muted" />
                <div className="h-4 w-10/12 rounded bg-surface-muted" />
              </div>
              <div className="h-10 w-full rounded bg-surface-muted" />
              <div className="h-10 w-full rounded bg-surface-muted" />
            </div>
          </section>

          <section className="min-w-0 bg-surface p-8 lg:px-10 lg:py-10">
            <div className="animate-pulse space-y-6">
              <div className="h-12 w-3/4 rounded bg-surface-muted" />
              <div className="space-y-3">
                <div className="h-4 w-full rounded bg-surface-muted" />
                <div className="h-4 w-full rounded bg-surface-muted" />
                <div className="h-4 w-11/12 rounded bg-surface-muted" />
                <div className="h-4 w-10/12 rounded bg-surface-muted" />
                <div className="h-4 w-9/12 rounded bg-surface-muted" />
              </div>
              <p className="text-sm text-muted">Loading book details…</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
