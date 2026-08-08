"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AuthorWithCount, Book } from '@/app/lib/definitions';
import Card from '@/app/ui/card/card';
import { SidebarToc, type AuthorGroup } from '@/app/ui/sidebar/sidebar-toc';

const AUTHOR_GROUPS: Record<Exclude<AuthorGroup, 'ALL'>, { min: string; max: string }> = {
  'A-D': { min: 'A', max: 'D' },
  'E-H': { min: 'E', max: 'H' },
  'I-L': { min: 'I', max: 'L' },
  'M-P': { min: 'M', max: 'P' },
  'Q-T': { min: 'Q', max: 'T' },
  'U-Z': { min: 'U', max: 'Z' },
};

function matchesAuthorGroup(authorName: string, group: AuthorGroup): boolean {
  if (group === 'ALL') return true;

  const first = authorName.trim().charAt(0).toUpperCase();
  if (!first || first < 'A' || first > 'Z') return false;

  const range = AUTHOR_GROUPS[group];
  return first >= range.min && first <= range.max;
}

type BooksListProps = {
  books: Book[];
  authors?: AuthorWithCount[];
  authorsAccessMessage?: string | null;
  title?: string;
  description?: string;
};

export default function BooksList({
  books,
  authors = [],
  authorsAccessMessage = null,
  title = 'Books',
  description,
}: BooksListProps) {
  const gridRef = useRef<HTMLUListElement | null>(null);
  const pagerRef = useRef<HTMLDivElement | null>(null);
  const [cardsPerPage, setCardsPerPage] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [activeGroup, setActiveGroup] = useState<AuthorGroup>('ALL');
  const [isMeasuringLayout, setIsMeasuringLayout] = useState<boolean>(true);

  const filteredBooks = useMemo(
    () => books.filter((book) => matchesAuthorGroup(book.author || '', activeGroup)),
    [books, activeGroup]
  );

  const effectiveCardsPerPage = Math.max(1, Math.min(cardsPerPage, Math.max(1, filteredBooks.length)));
  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / effectiveCardsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const visibleBooks = useMemo(() => {
    const start = (safeCurrentPage - 1) * effectiveCardsPerPage;
    return filteredBooks.slice(start, start + effectiveCardsPerPage);
  }, [filteredBooks, effectiveCardsPerPage, safeCurrentPage]);

  const booksToRender = useMemo(
    () => (isMeasuringLayout ? filteredBooks.slice(0, 6) : visibleBooks),
    [isMeasuringLayout, filteredBooks, visibleBooks]
  );

  useLayoutEffect(() => {
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const grid = gridRef.current;
      if (!grid || typeof window === 'undefined') return;

      const firstItem = grid.querySelector('li') as HTMLLIElement | null;
      if (!firstItem) {
        if (filteredBooks.length === 0) {
          setCardsPerPage(1);
          setIsMeasuringLayout(false);
          return;
        }

        window.requestAnimationFrame(measure);
        return;
      }

      const styles = window.getComputedStyle(grid);
      const rowGap = Number.parseFloat(styles.rowGap || styles.gap || '16') || 16;

      const columns =
        window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;

      let cardHeight = firstItem.getBoundingClientRect().height;
      if (cardHeight <= 24) {
        const card = firstItem.querySelector('article');
        if (card) {
          cardHeight = card.getBoundingClientRect().height;
        }
      }

      if (cardHeight <= 120) {
        window.requestAnimationFrame(measure);
        return;
      }

      const gridRect = grid.getBoundingClientRect();
      const gridTop = gridRect.top;
      const containerRect = grid.closest('main')?.getBoundingClientRect();
      const pagerHeight = Math.max(56, pagerRef.current?.getBoundingClientRect().height ?? 0);
      const bottomPadding = 24;
      const constrainedBottom = Math.min(
        window.innerHeight,
        containerRect?.bottom ?? window.innerHeight
      );
      const availableHeight = constrainedBottom - gridTop - pagerHeight - bottomPadding;

      const rows = Math.max(1, Math.floor((availableHeight + rowGap) / (cardHeight + rowGap)));
      const nextCardsPerPage = Math.max(columns, rows * columns);

      setCardsPerPage(Math.min(Math.max(1, filteredBooks.length), nextCardsPerPage));
      setIsMeasuringLayout(false);
    };

    const scheduleMeasure = () => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(measure);
      });
    };

    scheduleMeasure();
    const timeoutId = window.setTimeout(measure, 180);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('load', scheduleMeasure);

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    const grid = gridRef.current;
    const panel = grid?.closest('main');
    if (observer && grid) {
      observer.observe(grid);
    }
    if (observer && panel) {
      observer.observe(panel);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('load', scheduleMeasure);
      observer?.disconnect();
    };
  }, [books.length, filteredBooks.length]);

  useEffect(() => {
    setCurrentPage((previous) => Math.min(previous, totalPages));
  }, [totalPages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeGroup]);

  useEffect(() => {
    setIsMeasuringLayout(true);
  }, [activeGroup, filteredBooks.length]);

  useLayoutEffect(() => {
    if (isMeasuringLayout) return;

    const grid = gridRef.current;
    if (!grid || typeof window === 'undefined') return;

    const items = Array.from(grid.querySelectorAll('li')) as HTMLLIElement[];
    if (!items.length) return;

    const columns =
      window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;

    const lastItem = items[items.length - 1];
    const containerRect = grid.closest('main')?.getBoundingClientRect();
    const constrainedBottom = Math.min(
      window.innerHeight,
      containerRect?.bottom ?? window.innerHeight
    );
    const pagerHeight = Math.max(56, pagerRef.current?.getBoundingClientRect().height ?? 0);
    const bottomPadding = 24;
    const bottomLimit = constrainedBottom - pagerHeight - bottomPadding;
    const overflowPx = lastItem.getBoundingClientRect().bottom - bottomLimit;

    if (overflowPx > 2 && cardsPerPage > columns) {
      setCardsPerPage((previous) => Math.max(columns, previous - columns));
    }
  }, [isMeasuringLayout, cardsPerPage, visibleBooks.length]);

  return (
    <section className="w-full" aria-busy={isMeasuringLayout}>
      {/* <h2 className="text-3xl font-semibold text-foreground">{title}</h2> */}
      {description ? <p className="mb-4 mt-2 text-muted">{description}</p> : null}
      {authorsAccessMessage ? <p className="mb-4 text-sm text-muted">{authorsAccessMessage}</p> : null}

      <SidebarToc
        authors={authors}
        heading={title}
        activeGroup={activeGroup}
        onSelectGroup={setActiveGroup}
      />

      {isMeasuringLayout && filteredBooks.length > 0 ? (
        <p className="mb-3 text-sm text-muted animate-pulse" role="status" aria-live="polite">
          Loading books…
        </p>
      ) : null}

      <ul
        ref={gridRef}
        className={`grid w-full items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 ${isMeasuringLayout ? 'opacity-0' : ''}`}
      >
        {booksToRender.map((book) => (
          <li key={book.id} className="h-full">
            <Card
              title={book.title}
              subtitle={book.subtitle}
              meta={book.author}
              href={`/books/${book.slug}`}
              className="h-full"
            />
          </li>
        ))}
      </ul>

      {filteredBooks.length === 0 ? (
        <p className="mt-4 rounded-md border border-border bg-surface-muted px-4 py-3 text-sm text-muted">
          No books found for this tab.
        </p>
      ) : null}

      {!isMeasuringLayout && totalPages > 1 ? (
        <div ref={pagerRef} className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCurrentPage((value) => Math.max(1, value - 1))}
            disabled={safeCurrentPage === 1}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            Previous
          </button>

          <p className="text-sm text-muted">
            Page {safeCurrentPage} of {totalPages}
          </p>

          <button
            type="button"
            onClick={() => setCurrentPage((value) => Math.min(totalPages, value + 1))}
            disabled={safeCurrentPage === totalPages}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            Next
          </button>
        </div>
      ) : (
        <div ref={pagerRef} className="h-0" aria-hidden />
      )}
    </section>
  );
}
