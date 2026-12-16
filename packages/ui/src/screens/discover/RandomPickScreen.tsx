import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { useRandomSeries } from '@manhwa/logic/hooks/useRandomSeries';
import { useRootStore } from '@manhwa/logic/store';
import { formatRating } from '@manhwa/shared/lib/format';
import { hapticLight, hapticSelection } from '@manhwa/shared/lib/haptics';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import type { Series } from '@manhwa/shared/types/models';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Spinner } from '@manhwa/ui/components/feedback/Spinner';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { ArrowLeft, ArrowRight, BookOpen, Dices, RefreshCcw, Star } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

type OrientationFilter = 'all' | 'yaoi' | 'yuri';

export function RandomPickScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ orientation?: string }>();
  const { goBack } = useSafeBack();
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const pushToast = useRootStore((state) => state.pushToast);
  const { fetchRandom } = useRandomSeries();

  const initialOrientation: OrientationFilter =
    params.orientation === 'yaoi' || params.orientation === 'yuri' ? params.orientation : 'all';
  const [orientation, setOrientation] = useState<OrientationFilter>(initialOrientation);
  const [queue, setQueue] = useState<Series[]>([]);
  const [current, setCurrent] = useState<Series | null>(null);
  const [loading, setLoading] = useState(true);
  const [refetching, setRefetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seenSlugsRef = useRef<Set<string>>(new Set());

  const loadBatch = useCallback(
    async (filter: OrientationFilter, replaceCurrent: boolean) => {
      try {
        const picks = await fetchRandom({
          count: 8,
          orientation: filter === 'all' ? undefined : filter,
        });
        setError(null);
        const unseen = picks.filter((p) => !seenSlugsRef.current.has(p.slug));
        const pool = unseen.length > 0 ? unseen : picks;

        if (pool.length === 0) {
          if (replaceCurrent) setCurrent(null);
          setError('No random series matched this filter.');
          return;
        }

        if (replaceCurrent) {
          const [first, ...rest] = pool;
          if (first) seenSlugsRef.current.add(first.slug);
          setCurrent(first ?? null);
          setQueue(rest);
        } else {
          setQueue((prev) => [...prev, ...pool]);
        }
      } catch (err) {
        if (replaceCurrent) {
          setError(err instanceof Error ? err.message : 'Failed to fetch a random series.');
        } else {
          pushToast('Could not load more random picks', 'error');
        }
      }
    },
    [fetchRandom, pushToast],
  );

  useEffect(() => {
    let active = true;
    seenSlugsRef.current.clear();

    fetchRandom({
      count: 8,
      orientation: orientation === 'all' ? undefined : orientation,
    })
      .then((picks) => {
        if (!active) return;
        setError(null);
        if (picks.length === 0) {
          setCurrent(null);
          setQueue([]);
          setError('No random series matched this filter.');
          return;
        }
        const [first, ...rest] = picks;
        if (first) seenSlugsRef.current.add(first.slug);
        setCurrent(first ?? null);
        setQueue(rest);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to fetch a random series.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orientation, fetchRandom]);

  const handleRefetch = useCallback(async () => {
    if (loading || refetching) return;
    hapticSelection();

    if (queue.length > 0) {
      const [next, ...rest] = queue;
      if (next) {
        seenSlugsRef.current.add(next.slug);
        setCurrent(next);
        setQueue(rest);
      }
      if (rest.length <= 2) {
        void loadBatch(orientation, false);
      }
      return;
    }

    setRefetching(true);
    await loadBatch(orientation, true);
    setRefetching(false);
  }, [loading, refetching, queue, orientation, loadBatch]);

  const handleOpenSeries = useCallback(() => {
    if (!current) return;
    hapticLight();
    router.push(`/series/${current.slug}`);
  }, [current, router]);

  const handleOrientationChange = useCallback(
    (next: OrientationFilter) => {
      if (next === orientation) return;
      setLoading(true);
      setError(null);
      setOrientation(next);
    },
    [orientation],
  );

  const creatorLine =
    current?.authors[0] || current?.artists[0] || (current?.orientation ? current.orientation.toUpperCase() : null);

  return (
    <Screen edges={['top', 'bottom']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Random Pick"
        right={
          <IconButton
            icon={RefreshCcw}
            accessibilityLabel="Refetch random series"
            onPress={() => void handleRefetch()}
          />
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="flex-grow px-lg pt-md pb-2xl gap-lg"
      >
        <View className="flex-row items-center gap-xs">
          <Chip
            label="All"
            active={orientation === 'all'}
            onPress={() => handleOrientationChange('all')}
          />
          <Chip
            label="Yaoi"
            active={orientation === 'yaoi'}
            onPress={() => handleOrientationChange('yaoi')}
          />
          <Chip
            label="Yuri"
            active={orientation === 'yuri'}
            onPress={() => handleOrientationChange('yuri')}
          />
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center py-3xl gap-sm">
            <Spinner size="large" />
            <Text className="text-caption text-muted">Rolling a random series…</Text>
          </View>
        ) : error && !current ? (
          <ErrorState
            title="Could not pick a series"
            message={error}
            onRetry={() => {
              setLoading(true);
              void loadBatch(orientation, true).finally(() => setLoading(false));
            }}
          />
        ) : current ? (
          <Animated.View
            key={current.slug}
            entering={reducedMotion ? undefined : FadeIn.duration(220)}
            className="gap-lg"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${current.title}`}
              onPress={handleOpenSeries}
              className="overflow-hidden rounded-2xl border border-border bg-card active:opacity-95"
            >
              <View className="relative h-80 w-full bg-elevated">
                {current.coverImage ? (
                  <Image
                    source={{ uri: current.coverImage }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                    contentPosition="top"
                    transition={200}
                  />
                ) : (
                  <View className="flex-1 items-center justify-center">
                    <Dices size={42} color={colors.muted} />
                  </View>
                )}

                <View className="absolute left-md right-md top-md flex-row items-center justify-between">
                  {current.status ? (
                    <View className="rounded-full bg-black/75 px-md py-xs">
                      <Text className="font-inter-semibold text-overline text-white">
                        {current.status}
                      </Text>
                    </View>
                  ) : (
                    <View />
                  )}

                  {current.averageRating != null ? (
                    <View className="flex-row items-center gap-1 rounded-full bg-black/75 px-md py-xs">
                      <Star size={12} color={colors.warning} fill={colors.warning} />
                      <Text className="font-inter-semibold text-overline text-white">
                        {formatRating(current.averageRating)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <View className="gap-md p-lg">
                <View className="gap-xs">
                  <Text numberOfLines={2} className="font-inter-bold text-h2 text-foreground">
                    {current.title}
                  </Text>
                  <Text numberOfLines={1} className="text-caption text-muted">
                    {[
                      current.releaseYear ? String(current.releaseYear) : null,
                      `${current.chapterCount} ${current.chapterCount === 1 ? 'chapter' : 'chapters'}`,
                      creatorLine,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>

                {current.genreTags.length > 0 ? (
                  <View className="flex-row flex-wrap gap-xs">
                    {current.genreTags.slice(0, 4).map((tag) => (
                      <View
                        key={tag}
                        className="rounded-full border border-border/70 bg-elevated/70 px-2.5 py-0.5"
                      >
                        <Text className="font-inter-medium text-overline text-muted">{tag}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {current.description ? (
                  <Text numberOfLines={4} className="text-body leading-5 text-muted">
                    {current.description}
                  </Text>
                ) : null}
              </View>
            </Pressable>

            <View className="flex-row items-center gap-md">
              <Button
                label={refetching ? 'Rolling…' : 'Refetch'}
                variant="secondary"
                icon={RefreshCcw}
                loading={refetching}
                onPress={() => void handleRefetch()}
                className="flex-1"
              />
              <Button
                label="See Series"
                variant="primary"
                trailingIcon={BookOpen}
                onPress={handleOpenSeries}
                className="flex-1"
              />
            </View>

            <Pressable
              onPress={handleOpenSeries}
              className="flex-row items-center justify-center gap-xs py-xs active:opacity-70"
            >
              <Text className="text-caption text-muted">Tap the card or See Series to view chapters</Text>
              <ArrowRight size={13} color={colors.muted} />
            </Pressable>
          </Animated.View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
