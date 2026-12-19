import { Text, View } from 'react-native';

import { useDownloadsStore } from '@manhwa/logic/downloads';
import {
  clearDownloadQueue,
  pauseDownloadQueue,
  removeDownloadJob,
  resumeDownloadQueue,
  retryDownloadJob,
  retryFailedDownloads,
  useDownloadQueue,
  type QueueJob,
} from '@manhwa/logic/downloads/queue';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Pause, Play, RotateCcw, X } from '@manhwa/ui/icons';

function JobRow({ job }: { job: QueueJob }) {
  const progress = useDownloadsStore((state) => state.active[job.id]);
  const status =
    job.status === 'downloading'
      ? progress
        ? `Downloading ${progress.done} / ${progress.total} pages`
        : 'Starting…'
      : job.status === 'failed'
        ? `Failed${job.error ? `: ${job.error}` : ''}`
        : 'Waiting';
  const ratio = progress && progress.total > 0 ? progress.done / progress.total : 0;

  return (
    <View className="gap-xs border-t border-border py-sm">
      <View className="flex-row items-center gap-sm">
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-inter-medium text-foreground" numberOfLines={1}>
            {job.seriesTitle} · Ch. {job.chapter}
          </Text>
          <Text
            className={`text-caption ${job.status === 'failed' ? 'text-destructive' : 'text-muted'}`}
            numberOfLines={2}
          >
            {status}
          </Text>
        </View>
        {job.status === 'failed' ? (
          <IconButton
            icon={RotateCcw}
            size={18}
            accessibilityLabel={`Retry ${job.seriesTitle} chapter ${job.chapter}`}
            onPress={() => retryDownloadJob(job.id)}
          />
        ) : null}
        {job.status !== 'downloading' ? (
          <IconButton
            icon={X}
            size={18}
            accessibilityLabel={`Remove ${job.seriesTitle} chapter ${job.chapter} from the queue`}
            onPress={() => removeDownloadJob(job.id)}
          />
        ) : null}
      </View>
      {job.status === 'downloading' ? (
        <View className="h-1 overflow-hidden rounded-full bg-elevated">
          <View className="h-full bg-primary" style={{ width: `${Math.round(ratio * 100)}%` }} />
        </View>
      ) : null}
    </View>
  );
}

/** Chapters waiting to download, with pause, resume and retry. Hidden when the queue is empty. */
export function DownloadQueuePanel() {
  const jobs = useDownloadQueue((state) => state.jobs);
  const paused = useDownloadQueue((state) => state.paused);

  if (jobs.length === 0) return null;

  const failed = jobs.filter((job) => job.status === 'failed').length;
  const waiting = jobs.length - failed;

  return (
    <View className="mx-lg mb-lg gap-sm rounded-lg border border-border bg-card p-lg">
      <View className="flex-row items-center justify-between gap-md">
        <View className="flex-1">
          <Text className="text-body font-inter-semibold text-foreground">Download queue</Text>
          <Text className="text-caption text-muted">
            {paused ? 'Paused · ' : ''}
            {waiting} waiting{failed > 0 ? ` · ${failed} failed` : ''}
          </Text>
        </View>
        <Button
          label={paused ? 'Resume' : 'Pause'}
          icon={paused ? Play : Pause}
          size="sm"
          variant="secondary"
          onPress={paused ? resumeDownloadQueue : pauseDownloadQueue}
        />
      </View>
      {paused ? (
        <Text className="text-caption text-muted">
          The chapter that was downloading finishes first, then the queue waits.
        </Text>
      ) : null}
      <View>
        {jobs.slice(0, 50).map((job) => (
          <JobRow key={job.id} job={job} />
        ))}
        {jobs.length > 50 ? (
          <Text className="pt-sm text-caption text-muted">and {jobs.length - 50} more</Text>
        ) : null}
      </View>
      <View className="flex-row gap-sm">
        {failed > 0 ? (
          <Button
            label="Retry failed"
            icon={RotateCcw}
            size="sm"
            variant="outline"
            onPress={retryFailedDownloads}
            className="flex-1"
          />
        ) : null}
        <Button
          label="Clear queue"
          size="sm"
          variant="ghost"
          onPress={clearDownloadQueue}
          className="flex-1"
        />
      </View>
    </View>
  );
}
