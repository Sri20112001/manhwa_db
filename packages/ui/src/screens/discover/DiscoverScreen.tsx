import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter, useScrollToTop } from 'expo-router';

import { useDiscoverSections } from '@manhwa/logic/hooks/useDiscover';
import { useVisibleReadingHistory } from '@manhwa/logic/hooks/useVisibleReadingHistory';
import { latestPerSeries } from '@manhwa/logic/reading/history';
import { checkForNewChapters } from '@manhwa/logic/updates/checker';
import { useRootStore } from '@manhwa/logic/store';
import { SeriesShelf } from '@manhwa/ui/components/cover/SeriesShelf';
import {
  ContinueReadingCard,
  ContinueReadingHero,
} from '@manhwa/ui/components/domain/ContinueReadingCard';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { useTabBarScroll } from '@manhwa/ui/components/layout/TabBarVisibility';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Bell } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { NewChaptersSection } from './parts/NewChaptersSection';

/** Home: what to read now, then what is new, then something to start next. */
export function DiscoverScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBar = useTabBarScroll();
  const readingHistory = useVisibleReadingHistory();
  const alertsEnabled = useRootStore((state) => state.chapterAlertsEnabled);
  const [current, ...others] = useMemo(() => latestPerSeries(readingHistory, 13), [readingHistory]);
  const { sections, refetch } = useDiscoverSections(['top-rated']);
  const topRated = sections[0]!;
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([refetch(), alertsEnabled ? checkForNewChapters() : null]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        divider={false}
        title="InkShelf"
        right={
          <IconButton
            icon={Bell}
            accessibilityLabel="Notifications"
            onPress={() => router.push('/notifications')}
          />
        }
      />

      <ScrollView
        ref={scrollRef}
        onScroll={tabBar.onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-xl"
        contentContainerStyle={{ paddingBottom: 32 + tabBar.bottomSpace }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.foreground}
          />
        }
      >
        {current ? (
          <ContinueReadingHero entry={current} />
        ) : (
          <View className="gap-lg px-lg pt-lg">
            <View className="gap-xs">
              <Text className="font-inter-bold text-h1 text-foreground">Find your first series</Text>
              <Text className="text-body text-muted">
                Your place is saved here once you open a chapter.
              </Text>
            </View>
            <Button label="Browse series" onPress={() => router.push('/(tabs)/browse')} fullWidth />
          </View>
        )}

        <NewChaptersSection hasHistory={current !== undefined} />

        {others.length > 0 ? (
          <View>
            <SectionHeader
              title="Keep reading"
              onPress={() => router.push('/history')}
              accessibilityLabel="View reading history"
            />
            <ScrollRow>
              {others.map((entry) => (
                <ContinueReadingCard key={entry.slug} entry={entry} />
              ))}
            </ScrollRow>
          </View>
        ) : null}

        {topRated.isError && topRated.data.length === 0 ? (
          <ErrorState
            error={topRated.error}
            title="Top rated didn't load"
            onRetry={() => void handleRefresh()}
          />
        ) : (
          <SeriesShelf section={topRated} />
        )}
      </ScrollView>
    </Screen>
  );
}
