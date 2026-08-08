import Link from 'next/link';
import { fetchBooks } from '@/app/lib/data';
import type { Book } from '@/app/lib/definitions';

export default async function Home() {
  const books: Book[] = await fetchBooks().then((data) => data.books);

  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-start bg-background px-4 py-8 pt-16 font-sans text-foreground sm:px-6">
      <div className="relative w-full max-w-3xl">
        <div aria-hidden className="pointer-events-none absolute inset-y-4 -right-4 z-0 border border-border bg-surface-muted/60" />
        <div aria-hidden className="pointer-events-none absolute inset-y-2 -right-2 z-0 border border-border bg-surface-muted/80" />

        <main className="relative z-10 flex min-h-[78vh] w-full flex-1 flex-col items-center justify-between gap-10 overflow-hidden border border-border bg-surface py-16 pl-20 pr-10 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] sm:min-h-[82vh] sm:items-start sm:py-24 sm:pl-24 sm:pr-16 dark:shadow-[0_24px_60px_-24px_rgba(2,6,23,0.9)]">
          <div className="absolute inset-y-0 left-0 z-10 w-12 bg-linear-to-b from-red-700 to-red-900 shadow-[inset_-2px_0_0_rgba(255,255,255,0.18)] sm:w-14">
            <Link
              href="/"
              aria-label="Go to homepage"
              className="absolute left-1/2 top-3 z-20 inline-flex -translate-x-1/2"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-8 w-8 fill-red-950 sm:h-9 sm:w-9"
              >
                <path d="M12 20L2.5 4h19L12 20Z" />
              </svg>
            </Link>
            <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs font-semibold uppercase tracking-[0.22em] text-red-50 [writing-mode:vertical-rl] [text-orientation:mixed] transform-[rotate(180deg)] sm:text-sm">
              Radical Book Club
            </span>
          </div>

          <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left w-full">
            <h1 className="text-4xl font-semibold leading-10 tracking-tight text-foreground md:text-5xl">Radical book club</h1>
            <p>Read, record, and share.</p>
            <Link
              href="/books"
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90"
            >
              Browse books
            </Link>
          </div>

          <section className="w-full">
            <h2 className="text-3xl font-semibold text-foreground">Books</h2>
            <ul className="grid w-full gap-2">
              {books.map((book) => (
                <li key={book.id}>
                  <Link
                    href={`/books/${book.slug}`}
                    className="text-primary hover:underline"
                  >
                    {book.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>
    </div>
  );
}
