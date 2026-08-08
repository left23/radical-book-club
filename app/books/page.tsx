import Link from 'next/link';
import { fetchAuthorsWithCounts, fetchBooks } from '@/app/lib/data';
import type { AuthorWithCount, Book } from '@/app/lib/definitions';
import BooksList from '@/app/ui/books/books-list';

export default async function BooksPage() {
  const [booksResponse, authorsResponse] = await Promise.all([
    fetchBooks(),
    fetchAuthorsWithCounts(),
  ]);
  const books: Book[] = booksResponse.books;
  const authorsWithCounts: AuthorWithCount[] = authorsResponse.authorsWithCounts || [];
  const authorsAccessMessage = authorsResponse.accessMessage || null;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-hidden bg-background px-4 py-8 pt-16 font-sans text-foreground sm:px-6">

      <div className="relative h-full w-full max-w-3xl">
        <div aria-hidden className="pointer-events-none absolute inset-y-4 -right-4 z-0 border border-border bg-surface-muted/60" />
        <div aria-hidden className="pointer-events-none absolute inset-y-2 -right-2 z-0 border border-border bg-surface-muted/80" />
        <main className="relative z-10 flex h-full min-h-[calc(100dvh-8rem)] w-full max-w-3xl flex-1 flex-col items-center justify-between gap-10 overflow-visible border border-border bg-surface py-16 pl-20 pr-10 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] sm:items-start sm:py-24 sm:pl-24 sm:pr-16 dark:shadow-[0_24px_60px_-24px_rgba(2,6,23,0.9)]">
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
            <h1 className="text-4xl leading-10 tracking-tight text-foreground md:text-5xl">Book list</h1>
            <BooksList
              books={books}
              authors={authorsWithCounts}
              authorsAccessMessage={authorsAccessMessage}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
