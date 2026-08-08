import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/auth';
import { fetchBookById } from '@/app/lib/data';
import { fetchAuthors } from '@/app/lib/data';
import { AudioRecordingsProvider } from '@/app/ui/audio/audio-recordings-context';
import AudioRecorder from '@/app/ui/audio/audio-recorder';
import AudioFileUpload from '@/app/ui/audio/audio-file-upload';
import ConnectedAudioRecordingsList from '@/app/ui/audio/connected-audio-recordings-list';
import Sidebar from '@/app/ui/sidebar/sidebar';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { books } = await fetchBookById();
  const book = books.find((p: { slug: string }) => p.slug === slug);
  if (!book) {
    return {
      title: 'Book Not Found',
      description: 'The requested book could not be found',
    };
  }

  return {
    title: `${book.title} (ID: ${book.id}) | Your Site Name`,
    description: book.excerpt || 'View detailed information about this post',
  };
}

export default async function bookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getServerSession(authOptions);
  const { books, accessMessage } = await fetchBookById();
  const book = books.find((p: { slug: string; }) => p.slug === slug);
  const { authors, accessMessage: authorsAccessMessage } = await fetchAuthors();

  if (!book && !accessMessage) {
    notFound();
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background p-6 text-foreground">

      <AudioRecordingsProvider initialRecordings={book?.recordings}>
      <div className="mx-auto mt-2 flex min-h-0 w-full max-w-[1600px] flex-1">
        <div className="relative h-full min-h-0 overflow-hidden border border-border bg-surface shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] dark:shadow-[0_24px_60px_-24px_rgba(2,6,23,0.9)] lg:grid lg:grid-cols-2">
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-7 -translate-x-1/2 bg-linear-to-r from-slate-900/10 via-slate-900/0 to-slate-900/10 opacity-70 blur-[0.2px] lg:block dark:from-black/40 dark:via-black/10 dark:to-black/40 dark:opacity-35" />

        <Sidebar
          className="min-w-0 overflow-y-auto border-b border-border bg-surface-muted/40 p-8 lg:border-b-0 lg:border-r lg:px-10 lg:py-10"
          slot={book && session ? (
            <div className="space-y-6">
              <AudioRecorder nodeId={book.id} fileNamePrefix={book.slug} />
              <AudioFileUpload nodeId={book.id} fileNamePrefix={book.slug} />
              <ConnectedAudioRecordingsList
                title="Previous recordings"
                emptyMessage="No recordings yet for this book."
              />
            </div>
          ) : null}
        />

        <div className="min-w-0 overflow-y-auto bg-surface p-8 lg:px-10 lg:py-10">
          {accessMessage && (
            <p className="mb-6 rounded-md border border-warning-border bg-warning-bg p-4 text-sm text-warning-fg">
              {accessMessage}
            </p>
          )}

          {authorsAccessMessage && (
            <p className="mb-6 rounded-md border border-warning-border bg-warning-bg p-4 text-sm text-warning-fg">
              {authorsAccessMessage}
            </p>
          )}

          {!book && accessMessage ? null : (
          <article className="bg-surface p-8">
            <header className="mb-8">

              <h1 className="mb-4 text-4xl font-bold text-foreground md:text-5xl">
                {book.title}
              </h1>

            </header>

            <div className="prose prose-lg max-w-none">
              <div
                className="article__description leading-relaxed text-muted"
                dangerouslySetInnerHTML={{ __html: book.excerpt || '' }}
              />
            </div>
          </article>
          )}
        </div>
        </div>
      </div>
      </AudioRecordingsProvider>
    </main>
  );
}
