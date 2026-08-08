import Link from 'next/link';

export default function BookDetailLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
        <div className="mx-auto flex w-full max-w-[1600px] items-center px-4 py-3 sm:px-6">
          <h1 className="mx-auto text-base font-semibold tracking-tight text-foreground sm:text-lg">
            <Link href="/" className="inline-flex items-center gap-2 hover:opacity-80">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-red-950"
              >
                <path d="M12 20L2.5 4h19L12 20Z" />
              </svg>
              <span>Radical book club</span>
            </Link>
          </h1>
        </div>
      </header>
      {children}
    </>
  );
}
