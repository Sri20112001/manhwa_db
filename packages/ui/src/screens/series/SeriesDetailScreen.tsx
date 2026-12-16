import { useState } from 'react';
import { ScrollView, Share, View } from 'react-native';

import { useChapters } from '@manhwa/logic/hooks/useChapters';
import { useSeries } from '@manhwa/logic/hooks/useSeries';
import {
  useFavorite,
  useTrackingEntry,
  useTrackingMutations,
} from '@manhwa/logic/hooks/useTrackingMutations';
import { resumeTarget } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import type { TrackingStatus } from '@manhwa/shared/constants/status';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesDetail } from '@manhwa/ui/components/feedback/Skeleton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Tabs } from '@manhwa/ui/components/primitives/Tabs';
import { ArrowLeft, Bookmark, Image as ImageIcon, Play, Share2 } from '@manhwa/ui/icons';

import { SeriesActionRow, statusLabel, TrackingStatusPicker } from './parts/SeriesActions';
import { SeriesCharactersTab } from './parts/SeriesCharactersTab';
import { SeriesChaptersTab } from './parts/SeriesChaptersTab';
import { SeriesHero } from './parts/SeriesHero';
import { SeriesInfoTab } from './parts/SeriesInfoTab';
import { SeriesReviewsTab } from './parts/SeriesReviewsTab';
import { SeriesSimilarTab } from './parts/SeriesSimilarTab';

interface SeriesDetailScreenProps {
  slug: string;
}

const DETAIL_TABS = [
  { id: 'info', label: 'Info' },
  { id: 'characters', label: 'Characters' },
  { id: 'chapters', label: 'Chapters' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'similar', label: 'Similar' },
] as const;

type DetailTab = (typeof DETAIL_TABS)[number]['id'];

export function SeriesDetailScreen({ slug }: SeriesDetailScreenProps) {
  const { goBack } = useSafeBack();
  const { openChapter, openGallery } = useCrossAppNav();
  const [activeTab, setActiveTab] = useState<DetailTab>('info');
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  const { series, isPending, isError, refetch } = useSeries(slug);
  const { entry } = useTrackingEntry(slug);
  const { isFavorited, setFavorited } = useFavorite(slug);
  const { setStatus, favorite, incrementChapter } = useTrackingMutations();
  const chaptersQuery = useChapters(slug, series?.id ?? 0);
  const readingHistory = useRootStore((state) => state.readingHistory);

  if (isPending && !series) {
    return (
      <Screen edges={['top']}>
        <SkeletonSeriesDetail />
      </Screen>
    );
  }

  if (isError && !series) {
    return (
      <Screen edges={['top']} className="items-center justify-center p-xl">
        <ErrorState
          title="Could not load series"
          description="Failed to retrieve manhwa details."
          onRetry={refetch}
        />
      </Screen>
    );
  }

  if (!series) return null;

  const currentStatus = entry?.status ?? null;
  const resume = resumeTarget(readingHistory, slug);
  const firstChapter = chaptersQuery.chapters.reduce<number | null>(
    (min, ch) => (min === null || ch.chapterStart < min ? ch.chapterStart : min),
    null,
  );
  const readChapter = resume?.chapter ?? firstChapter;
  const readLabel = resume
    ? resume.kind === 'next'
      ? `Next: Ch. ${resume.chapter}`
      : resume.kind === 'reread'
        ? `Re-read Ch. ${resume.chapter}`
        : `Continue Ch. ${resume.chapter}`
    : `Start reading`;

  const openSeriesGallery = () =>
    openGallery({ pornhwaId: series.id, pornhwaTitle: series.title });

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${series.title} on WaifuDB: https://pornhwadb.com/pornhwa/${series.slug}`,
      });
    } catch {
      // ignore
    }
  };

  const handleSetStatus = (status: TrackingStatus) => {
    setStatus(slug, status);
    setShowStatusMenu(false);
  };

  const handleToggleFavorite = () => {
    const next = !isFavorited;
    setFavorited(next);
    favorite(slug, next);
  };

  return (
    <Screen edges={['top']}>
      <View className="absolute left-0 right-0 top-0 z-20 flex-row items-center justify-between p-md">
        <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} variant="surface" />
        <View className="flex-row items-center gap-xs">
          <IconButton
            icon={ImageIcon}
            accessibilityLabel="View series gallery"
            onPress={openSeriesGallery}
            variant="surface"
          />
          <IconButton
            icon={Share2}
            accessibilityLabel="Share series"
            onPress={handleShare}
            variant="surface"
          />
          <IconButton
            icon={Bookmark}
            accessibilityLabel={currentStatus ? 'Tracked in library' : 'Bookmark series'}
            onPress={() => setShowStatusMenu((v) => !v)}
            variant={currentStatus ? 'primary-soft' : 'surface'}
          />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-3xl">
        <SeriesHero series={series} />

        <SeriesActionRow
          slug={slug}
          seriesId={series.id}
          seriesTitle={series.title}
          currentStatus={currentStatus}
          isFavorited={isFavorited}
          onToggleStatusMenu={() => setShowStatusMenu((v) => !v)}
          onIncrementChapter={() => incrementChapter(slug)}
          onToggleFavorite={handleToggleFavorite}
        />

        {showStatusMenu ? (
          <TrackingStatusPicker currentStatus={currentStatus} onSelect={handleSetStatus} />
        ) : null}

        <View className="mt-md">
          <Tabs
            items={DETAIL_TABS.map((t) => ({ value: t.id, label: t.label }))}
            value={activeTab}
            onChange={(value) => setActiveTab(value as DetailTab)}
          />
        </View>

        <View className="p-lg">
          {activeTab === 'info' && <SeriesInfoTab series={series} />}
          {activeTab === 'characters' && (
            <SeriesCharactersTab slug={slug} pornhwaId={series.id} />
          )}
          {activeTab === 'chapters' && (
            <SeriesChaptersTab
              series={series}
              chapters={chaptersQuery.chapters}
              isPending={chaptersQuery.isPending}
            />
          )}
          {activeTab === 'reviews' && <SeriesReviewsTab slug={slug} />}
          {activeTab === 'similar' && <SeriesSimilarTab slug={slug} />}
        </View>
      </ScrollView>

      <View className="flex-row gap-sm border-t border-border bg-card p-lg">
        {readChapter != null ? (
          <View className="flex-1">
            <Button
              label={readLabel}
              icon={Play}
              onPress={() => openChapter(slug, readChapter)}
              fullWidth
            />
          </View>
        ) : null}
        <View className="flex-1">
          <Button
            label={currentStatus ? statusLabel(currentStatus) : 'Add to library'}
            icon={Bookmark}
            variant={readChapter != null ? 'secondary' : 'primary'}
            onPress={() => {
              if (!currentStatus) setStatus(slug, 'reading');
              else setShowStatusMenu((v) => !v);
            }}
            fullWidth
          />
        </View>
      </View>
    </Screen>
  );
}
