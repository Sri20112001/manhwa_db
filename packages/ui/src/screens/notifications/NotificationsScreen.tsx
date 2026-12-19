import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, Check } from '@manhwa/ui/icons';

import { useActivity } from '@manhwa/logic/hooks/useActivity';
import { useRootStore } from '@manhwa/logic/store';
import { ActivityRow } from '@manhwa/ui/components/domain/ActivityRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { CheckCircle as EmptyCheckCircle } from '@manhwa/ui/icons';

import { ChapterAlertsSection } from './parts/ChapterAlertsSection';

export function NotificationsScreen() {
  const router = useRouter();
  const readNotificationIds = useRootStore((state) => state.readNotificationIds);
  const markNotificationRead = useRootStore((state) => state.markNotificationRead);
  const markAllNotificationsRead = useRootStore((state) => state.markAllNotificationsRead);

  const { items, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, isRefetching } =
    useActivity();

  const chapterAlerts = useRootStore((state) => state.chapterAlerts);
  const markChapterAlertsSeen = useRootStore((state) => state.markChapterAlertsSeen);

  const handleMarkAllRead = () => {
    markAllNotificationsRead(items.map((it) => String(it.id)));
    markChapterAlertsSeen(chapterAlerts.map((alert) => alert.id));
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel="Back"
            onPress={() => router.back()}
          />
        }
        title="Notifications"
        right={
          items.length > 0 || chapterAlerts.length > 0 ? (
            <IconButton
              icon={Check}
              accessibilityLabel="Mark all as read"
              onPress={handleMarkAllRead}
            />
          ) : null
        }
      />

      {items.length === 0 && chapterAlerts.length > 0 ? (
        <ScrollView>
          <ChapterAlertsSection />
        </ScrollView>
      ) : isPending && items.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : isError && items.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            title="Could not load notifications"
            description="Failed to fetch updates."
            onRetry={refetch}
          />
        </View>
      ) : items.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={EmptyCheckCircle}
            title="All caught up"
            description="You have no unread updates or notifications."
          />
        </View>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(item) => String(item.id)}
          ListHeaderComponent={ChapterAlertsSection}
          refreshing={isRefetching}
          onRefresh={refetch}
          renderItem={({ item }) => {
            const isRead = readNotificationIds.includes(String(item.id));
            return (
              <View className={isRead ? 'opacity-60' : 'bg-primary-soft/10'}>
                <ActivityRow
                  item={item}
                  onPress={() => {
                    markNotificationRead(String(item.id));
                    if (item.target.kind === 'pornhwa') {
                      router.push(`/series/${item.target.slug}`);
                    } else if (item.target.kind === 'character') {
                      router.push(`/character/${item.target.id}`);
                    } else if (item.target.kind === 'list') {
                      router.push(`/lists/${item.actor.username}/${item.target.slug}`);
                    }
                  }}
                />
              </View>
            );
          }}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
        />
      )}
    </Screen>
  );
}
