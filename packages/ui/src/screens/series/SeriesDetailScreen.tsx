import { useState } from 'react';
import { ScrollView, Share, Text, View } from 'react-native';
import { ArrowLeft, Bookmark, Image as ImageIcon, Play, Share2 } from '@manhwa/ui/icons';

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
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesDetail } from '@manhwa/ui/components/feedback/Skeleton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { ChapterProgressSheet } from '@manhwa/ui/components/domain/ChapterProgressSheet';

import { SeriesActionRow, statusLabel, TrackingStatusPicker } from './parts/SeriesActions';
import { SeriesChaptersTab } from './parts/SeriesChaptersTab';
import { SeriesCharactersTab } from './parts/SeriesCharactersTab';
import { SeriesHero } from './parts/SeriesHero';
import { SeriesInfoTab } from './parts/SeriesInfoTab';
import { SeriesReviewsTab } from './parts/SeriesReviewsTab';
import { SeriesSimilarTab } from './parts/SeriesSimilarTab';

interface SeriesDetailScreenProps {
  slug: string;
}

const DETAIL_SECTIONS = [
  { id: 'chapters', label: 'Chapters' },
  { id: 'info', label: 'Info' },
  { id: 'characters', label: 'Characters' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'similar', label: 'Similar' },
] as const;

type DetailSection = (typeof DETAIL_SECTIONS)[number]['id'];

export function SeriesDetailScreen({ slug }: SeriesDetailScreenProps) {
  const { goBack } = useSafeBack();
  const { openChapter, openGallery } = useCrossAppNav();
  const [activeSection, setActiveSection] = useState<DetailSection>('chapters');
  const [showStatusSheet, setShowStatusSheet] = useState(false);
  const [showProgressSheet, setShowProgressSheet] = useState(false);

  const { series, isPending, isError, refetch } = useSeries(slug);
  const { entry } = useTrackingEntry(slug);
  const { isFavorited, setFavorited } = useFavorite(slug);
  const { setStatus, favorite, incrementChapter, setProgress } = useTrackingMutations();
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
          description="Failed to retrieve series details."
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
    : 'Start reading';

  const openSeriesGallery = () =>
    openGallery({ pornhwaId: series.id, pornhwaTitle: series.title });

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${series.title} on InkShelf: https://pornhwadb.com/pornhwa/${series.slug}`,
      });
    } catch {
      // ignore
    }
  };

  const handleSetStatus = (status: TrackingStatus) => {
    setStatus(slug, status);
    setShowStatusSheet(false);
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
            onPress={() => setShowStatusSheet(true)}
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
          isFavorited={isFavorited}
          currentChapter={entry?.currentChapter ?? null}
          onIncrementChapter={() => incrementChapter(slug)}
          onEditProgress={() => setShowProgressSheet(true)}
          onToggleFavorite={handleToggleFavorite}
        />

        {/* Pill Section Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-xs px-lg pt-lg"
        >
          {DETAIL_SECTIONS.map((section) => {
            const label =
              section.id === 'chapters' && chaptersQuery.chapters.length > 0
                ? `${section.label} · ${chaptersQuery.chapters.length}`
                : section.label;
            return (
              <Chip
                key={section.id}
                label={label}
                active={activeSection === section.id}
                onPress={() => {
                  if (activeSection === section.id) return;
                  hapticSelection();
                  setActiveSection(section.id);
                }}
              />
            );
          })}
        </ScrollView>

        <View className="p-lg">
          {activeSection === 'info' && <SeriesInfoTab series={series} />}
          {activeSection === 'characters' && <SeriesCharactersTab slug={slug} />}
          {activeSection === 'chapters' && (
            <SeriesChaptersTab
              series={series}
              chapters={chaptersQuery.chapters}
              isPending={chaptersQuery.isPending}
            />
          )}
          {activeSection === 'reviews' && <SeriesReviewsTab slug={slug} />}
          {activeSection === 'similar' && <SeriesSimilarTab slug={slug} />}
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
              else setShowStatusSheet(true);
            }}
            fullWidth
          />
        </View>
      </View>

      <ChapterProgressSheet
        visible={showProgressSheet}
        onClose={() => setShowProgressSheet(false)}
        seriesTitle={series.title}
        currentChapter={entry?.currentChapter ?? null}
        totalChapters={series.totalChapters ?? null}
        onSave={(chapter) => {
          setProgress(slug, entry, chapter);
          setShowProgressSheet(false);
        }}
      />

      <Sheet
        visible={showStatusSheet}
        onClose={() => setShowStatusSheet(false)}
        accessibilityLabel="Select reading status"
      >
        <View className="gap-md p-lg">
          <View className="gap-xs">
            <Text className="font-inter-bold text-h3 text-foreground">Reading Status</Text>
            <Text className="text-caption text-muted">
              Choose how you want to track {series.title}
            </Text>
          </View>
          <TrackingStatusPicker currentStatus={currentStatus} onSelect={handleSetStatus} />
        </View>
      </Sheet>
    </Screen>
  );
}
