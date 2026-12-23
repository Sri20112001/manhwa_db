import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatDistanceToNowStrict } from 'date-fns';

import { useChapterAlertToggle } from '@manhwa/logic/hooks/useChapterAlertToggle';
import { useRootStore } from '@manhwa/logic/store';
import { groupUnseenAlerts } from '@manhwa/logic/updates/chapterWatch';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { ListItem } from '@manhwa/ui/components/layout/ListGroup';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { Bell } from '@manhwa/ui/icons';

const MAX_ROWS = 5;

/** Followed series with chapters the person hasn't opened yet. */
export function NewChaptersSection({ hasHistory }: { hasHistory: boolean }) {
  const router = useRouter();
  const enabled = useRootStore((state) => state.chapterAlertsEnabled);
  const alerts = useRootStore((state) => state.chapterAlerts);
  const seenIds = useRootStore((state) => state.seenChapterAlertIds);
  const markSeen = useRootStore((state) => state.markChapterAlertsSeen);
  const toggleAlerts = useChapterAlertToggle();
  const updates = useMemo(() => groupUnseenAlerts(alerts, seenIds), [alerts, seenIds]);

  if (updates.length === 0) {
    if (enabled || !hasHistory) return null;
    return (
      <ListItem
        icon={Bell}
        title="Get new chapter alerts"
        subtitle="For the series you read or bookmark"
        onPress={() => void toggleAlerts(true)}
      />
    );
  }

  return (
    <View>
      <SectionHeader
        title="New chapters"
        onPress={updates.length > MAX_ROWS ? () => router.push('/notifications') : undefined}
      />
      {updates.slice(0, MAX_ROWS).map((update) => (
        <Pressable
          key={update.pornhwaId}
          accessibilityRole="button"
          accessibilityLabel={`${update.title}, ${update.added} new ${update.added === 1 ? 'chapter' : 'chapters'}`}
          onPress={() => {
            markSeen(update.alertIds);
            if (update.slug) router.push(`/series/${update.slug}`);
          }}
          className="flex-row items-center gap-md px-lg py-sm active:bg-elevated"
        >
          <CoverThumb uri={update.coverImage} width={52} height={78} />
          <View className="flex-1 gap-0.5">
            <Text className="font-inter-medium text-body text-foreground" numberOfLines={2}>
              {update.title}
            </Text>
            <Text className="text-callout text-muted" numberOfLines={1}>
              {formatDistanceToNowStrict(update.foundAt, { addSuffix: true })}
            </Text>
          </View>
          <Text className="font-inter-medium text-callout text-primary">{update.added} new</Text>
        </Pressable>
      ))}
    </View>
  );
}
