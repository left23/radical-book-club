import Link from 'next/link';
import type { ReactNode } from 'react';

type CardProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  href?: string;
  linkLabel?: string;
  className?: string;
  children?: ReactNode;
};

export default function Card({
  title,
  subtitle,
  meta,
  href,
  linkLabel = 'Read more',
  className = '',
  children,
}: CardProps) {
  return (
    <article
      className={`flex h-full flex-col rounded-xl border border-border bg-surface p-6 text-foreground shadow-sm ${className}`.trim()}
    >
      <h3 className="mb-2 text-lg font-semibold">
        <strong>{title}</strong>
      </h3>

      {subtitle ? <p className="mb-2 text-muted">{subtitle}</p> : null}
      {meta ? <p className="mb-4 text-sm text-muted">{meta}</p> : null}

      {children}

      {href ? (
        <Link
          href={href}
          className="mt-auto pt-4 inline-flex items-center text-sm font-medium text-primary hover:underline"
        >
          {linkLabel}
        </Link>
      ) : null}
    </article>
  );
}
