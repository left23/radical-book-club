import { useMemo } from 'react';

const uploadedAtFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function formatUploadedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return `${uploadedAtFormatter.format(date)} UTC`;
}

export type AudioRecording = {
  mediaId: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  createdAt?: string;
  status?: 'syncing' | 'synced' | 'failed';
};

type AudioRecordingsListProps = {
  recordings?: AudioRecording[];
  title?: string;
  emptyMessage?: string;
};

export default function AudioRecordingsList({
  recordings,
  title = 'Previous recordings',
  emptyMessage = 'No recordings yet.',
}: AudioRecordingsListProps) {
  const sortedRecordings = useMemo(() => {
    if (!recordings?.length) {
      return [];
    }

    return [...recordings].sort((a, b) => {
      const aTs = a.createdAt ? Date.parse(a.createdAt) : Number.NEGATIVE_INFINITY;
      const bTs = b.createdAt ? Date.parse(b.createdAt) : Number.NEGATIVE_INFINITY;

      const safeATs = Number.isNaN(aTs) ? Number.NEGATIVE_INFINITY : aTs;
      const safeBTs = Number.isNaN(bTs) ? Number.NEGATIVE_INFINITY : bTs;

      return safeBTs - safeATs;
    });
  }, [recordings]);

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-3xl font-semibold text-foreground">{title}</h2>

      {!sortedRecordings.length ? (
        <p className="text-sm text-muted">{emptyMessage}</p>
      ) : (
        <ul className="space-y-4">
          {sortedRecordings.map((recording) => (
            <li key={recording.mediaId} className="rounded-md border border-border bg-background p-3">
              <p className="mb-2 text-sm font-medium text-foreground">
                {recording.fileName}
                {recording.status === 'syncing' ? (
                  <span className="ml-2 rounded-full border border-(--success-border) bg-(--success-bg) px-2 py-0.5 text-(--success-fg) text-xs">
                    Syncing…
                  </span>
                ) : null}
                {recording.status === 'failed' ? (
                  <span className="ml-2 rounded-full border border-(--danger-border) bg-(--danger-bg) px-2 py-0.5 text-(--danger-fg) text-xs">
                    Sync failed
                  </span>
                ) : null}
              </p>
              {recording.createdAt ? (
                <p className="mb-2 text-xs text-muted">
                  Uploaded: {formatUploadedAt(recording.createdAt)}
                </p>
              ) : null}
              <audio controls preload="none" className="audio-player w-full">
                <source src={recording.fileUrl} type={recording.mimeType} />
                Your browser does not support audio playback.
              </audio>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
