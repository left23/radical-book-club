'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAudioRecordings } from './audio-recordings-context';
import { toWav, toFileSafePrefix, getHtmlDateTimeStamp, type UploadResponse } from './audio-utils';

type AudioRecorderProps = {
  nodeId: string;
  fileNamePrefix?: string;
};

export default function AudioRecorder({ nodeId, fileNamePrefix }: AudioRecorderProps) {
  const router = useRouter();
  const recordingsCtx = useAudioRecordings();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasPushedBackGuardRef = useRef(false);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [hasMounted, setHasMounted] = useState(false);

  const formattedElapsed = new Date(elapsedSeconds * 1000).toISOString().slice(11, 19);
  const hasPendingUpload = isRecording || isConverting || (!!audioBlob && !success);
  const isUploadDisabled = !hasMounted || !audioBlob || isUploading || isRecording || isConverting;

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }

      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }

      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [audioUrl]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasPendingUpload) {
        return;
      }

      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasPendingUpload]);

  useEffect(() => {
    if (!hasPendingUpload) {
      hasPushedBackGuardRef.current = false;
      return;
    }

    if (!hasPushedBackGuardRef.current) {
      window.history.pushState({ audioRecorderGuard: true }, '');
      hasPushedBackGuardRef.current = true;
    }

    const handlePopState = () => {
      const shouldLeave = window.confirm(
        'You have a recording that has not been uploaded. Leave this page?'
      );

      if (!shouldLeave) {
        window.history.pushState({ audioRecorderGuard: true }, '');
        return;
      }

      hasPushedBackGuardRef.current = false;
      window.removeEventListener('popstate', handlePopState);
      window.history.back();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [hasPendingUpload]);

  const startRecording = async () => {
    setError(null);
    setSuccess(null);

    if (typeof window === 'undefined' || !('MediaRecorder' in window)) {
      setError('Your browser does not support audio recording.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const rawBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }

        if (startedAtRef.current) {
          const finalSeconds = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
          setElapsedSeconds(finalSeconds);
          startedAtRef.current = null;
        }

        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());

        setIsConverting(true);
        toWav(rawBlob)
          .then((wavBlob) => {
            if (audioUrl) URL.revokeObjectURL(audioUrl);
            setAudioBlob(wavBlob);
            setAudioUrl(URL.createObjectURL(wavBlob));
          })
          .catch(() => {
            // WAV conversion failed — fall back to raw blob.
            if (audioUrl) URL.revokeObjectURL(audioUrl);
            setAudioBlob(rawBlob);
            setAudioUrl(URL.createObjectURL(rawBlob));
          })
          .finally(() => setIsConverting(false));
      };

      mediaRecorderRef.current = recorder;
      setElapsedSeconds(0);
      startedAtRef.current = Date.now();
      timerIntervalRef.current = setInterval(() => {
        if (!startedAtRef.current) return;
        const seconds = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
        setElapsedSeconds(seconds);
      }, 250);
      recorder.start();
      setIsRecording(true);
    } catch {
      setError('Could not access your microphone.');
    }
  };

  const stopRecording = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
      return;
    }

    mediaRecorderRef.current.stop();
    setIsRecording(false);
  };

  const uploadRecording = async () => {
    if (!audioBlob) {
      setError('Record audio first before uploading.');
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
        uploadError instanceof Error ? uploadError.message : 'Failed to upload recording.';
      setError(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <section className="rounded-lg p-4">
      <h2 className="mb-2 text-3xl font-semibold text-foreground">Record audio</h2>
      <p className="mb-4 rounded-md border border-(--warning-border) bg-(--warning-bg) p-3 text-(--warning-fg) text-xs">
        Uploads are capped at 25MB. With WAV conversion, keep recordings around 2–4 minutes to avoid upload failures.
      </p>

      <div className="flex flex-wrap gap-3">
        {!isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={isUploading}
            className="rounded-md border border-red-700 bg-red-600 px-4 py-2 text-white shadow-sm hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Record
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="rounded-md border border-zinc-700 bg-zinc-800 px-4 py-2 text-white shadow-sm hover:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500"
          >
            Stop
          </button>
        )}

        <button
          type="button"
          onClick={uploadRecording}
          disabled={isUploadDisabled}
          className="rounded-md border border-(--primary) bg-(--primary) px-4 py-2 text-(--primary-foreground) shadow-sm hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isUploading ? 'Uploading…' : isConverting ? 'Converting…' : 'Upload'}
        </button>
      </div>

      <p className="mt-3 text-sm text-muted">
        Timer: <span className="font-mono">{formattedElapsed}</span>
        {isRecording ? ' (recording)' : ''}
      </p>

      {audioUrl && (
        <audio controls src={audioUrl} className="audio-player mt-4 w-full" />
      )}

      {error && (
        <p className="mt-3 rounded-md border border-(--danger-border) bg-(--danger-bg) p-2 text-(--danger-fg) text-sm">
          {error}
        </p>
      )}
      {success && (
        <p className="mt-3 rounded-md border border-(--success-border) bg-(--success-bg) p-2 text-(--success-fg) text-sm">
          {success}
        </p>
      )}
    </section>
  );
}
