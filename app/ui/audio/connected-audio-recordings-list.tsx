'use client';

import { useAudioRecordings } from './audio-recordings-context';
import AudioRecordingsList from './audio-recordings-list';
import type { AudioRecording } from './audio-recordings-list';

type Props = {
  title?: string;
  emptyMessage?: string;
};

export default function ConnectedAudioRecordingsList({ title, emptyMessage }: Props) {
  const ctx = useAudioRecordings();

  return (
    <AudioRecordingsList
      recordings={ctx?.recordings as AudioRecording[] | undefined}
      title={title}
      emptyMessage={emptyMessage}
    />
  );
}
