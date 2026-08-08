'use client';

import { AudioRecordingsProvider } from './audio-recordings-context';
import AudioRecorder from './audio-recorder';
import AudioFileUpload from './audio-file-upload';
import ConnectedAudioRecordingsList from './connected-audio-recordings-list';
import type { AudioRecording } from './audio-recordings-list';

type AudioRecordingsPanelProps = {
  nodeId: string;
  fileNamePrefix?: string;
  initialRecordings?: AudioRecording[];
  title?: string;
  emptyMessage?: string;
};

export default function AudioRecordingsPanel({
  nodeId,
  fileNamePrefix,
  initialRecordings,
  title = 'Previous recordings',
  emptyMessage = 'No recordings yet.',
}: AudioRecordingsPanelProps) {
  return (
    <AudioRecordingsProvider initialRecordings={initialRecordings}>
      <AudioRecorder
        nodeId={nodeId}
        fileNamePrefix={fileNamePrefix}
      />
      <AudioFileUpload
        nodeId={nodeId}
        fileNamePrefix={fileNamePrefix}
      />
      <ConnectedAudioRecordingsList
        title={title}
        emptyMessage={emptyMessage}
      />
    </AudioRecordingsProvider>
  );
}
