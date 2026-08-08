'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AudioRecording } from './audio-recordings-list';

type AudioRecordingsContextValue = {
  recordings: AudioRecording[];
  addRecording: (recording: AudioRecording) => void;
};

const AudioRecordingsContext = createContext<AudioRecordingsContextValue | null>(null);

const EMPTY_RECORDINGS: AudioRecording[] = [];

function normalizeServerRecordings(items: AudioRecording[]): AudioRecording[] {
  return items.map((item) => ({
    ...item,
    status: item.status ?? 'synced',
  }));
}

function reconcileRecordings(prev: AudioRecording[], incoming: AudioRecording[]): AudioRecording[] {
  const normalizedIncoming = normalizeServerRecordings(incoming);
  const incomingIds = new Set(normalizedIncoming.map((item) => item.mediaId));

  const pendingLocal = prev.filter(
    (item) => item.status === 'syncing' && !incomingIds.has(item.mediaId)
  );

  return [...pendingLocal, ...normalizedIncoming];
}

export function AudioRecordingsProvider({
  children,
  initialRecordings = EMPTY_RECORDINGS,
}: {
  children: ReactNode;
  initialRecordings?: AudioRecording[];
}) {
  const [recordings, setRecordings] = useState<AudioRecording[]>(
    normalizeServerRecordings(initialRecordings)
  );

  useEffect(() => {
    setRecordings((prev) => reconcileRecordings(prev, initialRecordings));
  }, [initialRecordings]);

  const addRecording = (recording: AudioRecording) => {
    setRecordings((prev) => {
      const normalized: AudioRecording = {
        ...recording,
        status: recording.status ?? 'syncing',
      };

      const withoutExisting = prev.filter((item) => item.mediaId !== normalized.mediaId);
      return [normalized, ...withoutExisting];
    });
  };

  return (
    <AudioRecordingsContext.Provider value={{ recordings, addRecording }}>
      {children}
    </AudioRecordingsContext.Provider>
  );
}

/** Returns null when used outside a provider — components can handle both cases. */
export function useAudioRecordings() {
  return useContext(AudioRecordingsContext);
}
