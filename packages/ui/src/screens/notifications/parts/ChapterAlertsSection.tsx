import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatDistanceToNowStrict } from 'date-fns';

import { useRootStore } from '@manhwa/logic/store';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { ListAction } from '@manhwa/ui/components/layout/ListGroup';

/** New chapters found by the background check, shown at the top of Notifications. */
export function ChapterAlertsSection() {
  const router = useRouter();
  const alerts = useRootStore((state) => state.chapterAlerts);
  const seenIds = useRootStore((state) => state.seenChapterAlertIds);
  const markSeen = useRootStore((state) => state.markChapterAlertsSeen);
  const clearAlerts = useRootStore((state) => state.clearChapterAlerts);

  if (alerts.length === 0) return null;

  return (
    <View className="gap-sm border-b border-border/40 px-lg pb-md pt-sm">
      <View className="flex-row items-center justify-between">
        <Text className="text-overline font-inter-semibold text-muted">NEW CHAPTERS</Text>
        <ListAction label="Clear" accessibilityLabel="Clear new chapter alerts" onPress={clearAlerts} />
      </View>
      {alerts.slice(0, 20).map((alert) => {
        const added = alert.chapterCount - alert.previousCount;
        const seen = seenIds.includes(alert.id);
        return (
          <Pressable
            key={alert.id}
            accessibilityRole="button"
            accessibilityLabel={`${alert.title}, ${added} new ${added === 1 ? 'chapter' : 'chapters'}`}
            onPress={() => {
              markSeen([alert.id]);
              if (alert.slug) router.push(`/series/${alert.slug}`);
            }}
            className={`flex-row items-center gap-md rounded p-sm active:opacity-70 ${
              seen ? 'opacity-60' : 'bg-primary-soft/10'
            }`}
          >
            <CoverThumb uri={alert.coverImage} width={40} height={56} />
            <View className="flex-1 gap-xs">
              <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
                {alert.title}
              </Text>
              <Text className="text-caption text-muted" numberOfLines={1}>
                {added === 1 ? '1 new chapter' : `${added} new chapters`} ·{' '}
                {formatDistanceToNowStrict(alert.foundAt, { addSuffix: true })}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
