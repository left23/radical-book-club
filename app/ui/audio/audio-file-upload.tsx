'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAudioRecordings } from './audio-recordings-context';
import { toWav, toFileSafePrefix, getHtmlDateTimeStamp, type UploadResponse } from './audio-utils';

const uploadSecret = process.env.NEXT_PUBLIC_UPLOAD_ROUTE_SHARED_SECRET;

type AudioFileUploadProps = {
  nodeId: string;
  fileNamePrefix?: string;
};

export default function AudioFileUpload({ nodeId, fileNamePrefix }: AudioFileUploadProps) {
  const router = useRouter();
  const recordingsCtx = useAudioRecordings();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setSuccess(null);
    setSelectedFile(file);
    setAudioBlob(null);

    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);

    setIsConverting(true);
    try {
      const wavBlob = await toWav(file);
      setAudioBlob(wavBlob);
      setAudioUrl(URL.createObjectURL(wavBlob));
    } catch {
      // WAV conversion failed — fall back to the original file.
      setAudioBlob(file);
      setAudioUrl(URL.createObjectURL(file));
    } finally {
      setIsConverting(false);
    }

    // Reset so the same file can be re-selected if needed.
    event.target.value = '';
  };

  const uploadFile = async () => {
    if (!audioBlob) {
      setError('Choose an audio file first.');
      return;
    }

    setError(null);
    setSuccess(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      const safePrefix = toFileSafePrefix(fileNamePrefix);
      const filename = `${safePrefix}-${getHtmlDateTimeStamp()}.wav`;

      formData.append('audio', audioBlob, filename);
      formData.append('nodeId', nodeId);

      const response = await fetch('/api/drupal/audio', {
        method: 'POST',
        headers: uploadSecret ? { 'x-upload-secret': uploadSecret } : undefined,
        body: formData,
      });

      const payload = (await response.json()) as UploadResponse;

      if (!response.ok) {
        throw new Error(payload.error || 'Upload failed.');
      }

      setSuccess(payload.message || 'Audio uploaded and linked to this book.');

      recordingsCtx?.addRecording({
        mediaId: payload.fileId || `optimistic-${Date.now()}`,
        fileName: filename,
        fileUrl: audioUrl || '',
        mimeType: audioBlob.type || 'audio/wav',
        createdAt: new Date().toISOString(),
        status: 'syncing',
      });

      router.refresh();
    } catch (uploadError) {
      const message =
        uploadError instanceof Error ? uploadError.message : 'Failed to upload file.';
      setError(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <details className="group rounded-lg border border-border bg-surface p-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 marker:content-none">
        <h2 className="text-3xl font-semibold text-foreground">Upload audio file</h2>
        <span
          aria-hidden
          className="inline-flex items-center justify-center text-muted transition-transform duration-200 group-open:rotate-180"
        >
          <svg viewBox="0 0 20 20" className="h-7 w-7" fill="currentColor">
            <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.18l3.71-3.95a.75.75 0 1 1 1.08 1.04l-4.25 4.52a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" />
          </svg>
        </span>
      </summary>

      <div className="mt-4">
        <p className="mb-4 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg text-xs">
          Uploads are capped at 25MB. Non-WAV files will be converted to WAV automatically.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isConverting || isUploading}
            className="rounded-md border border-zinc-700 bg-zinc-800 px-4 py-2 text-white shadow-sm hover:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isConverting ? 'Converting…' : 'Choose file'}
          </button>

          {selectedFile && !isConverting && (
            <span className="max-w-xs truncate text-sm text-muted">
              {selectedFile.name}
            </span>
          )}

          <button
            type="button"
            onClick={uploadFile}
            disabled={!audioBlob || isConverting || isUploading}
            className="rounded-md border border-primary bg-primary px-4 py-2 text-primary-foreground shadow-sm hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? 'Uploading…' : 'Upload'}
          </button>
        </div>

        {audioUrl && (
          <audio controls src={audioUrl} className="audio-player mt-4 w-full" />
        )}

        {error && (
          <p className="mt-3 rounded-md border border-danger-border bg-danger-bg p-2 text-danger-fg text-sm">
            {error}
          </p>
        )}
        {success && (
          <p className="mt-3 rounded-md border border-success-border bg-success-bg p-2 text-success-fg text-sm">
            {success}
          </p>
        )}
      </div>
    </details>
  );
}
