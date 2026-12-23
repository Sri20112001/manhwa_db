import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronUp, Image as ImageIcon, Pencil, Play, Share2 } from '@manhwa/ui/icons';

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
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { ChapterProgressSheet } from '@manhwa/ui/components/domain/ChapterProgressSheet';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesActionRow, statusLabel, TrackingStatusPicker } from './parts/SeriesActions';
import { SeriesChaptersTab } from './parts/SeriesChaptersTab';
import { SeriesCharactersTab } from './parts/SeriesCharactersTab';
import { SeriesHero } from './parts/SeriesHero';
import { SeriesInfoTab } from './parts/SeriesInfoTab';
import { SeriesPagesTab } from './parts/SeriesPagesTab';
import { SeriesReviewsTab } from './parts/SeriesReviewsTab';
import { SeriesSimilarTab } from './parts/SeriesSimilarTab';

interface SeriesDetailScreenProps {
  slug: string;
}

const DETAIL_SECTIONS = [
  { id: 'chapters', label: 'Chapters' },
  { id: 'pages', label: 'Pages' },
  { id: 'info', label: 'Info' },
  { id: 'characters', label: 'Characters' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'similar', label: 'Similar' },
] as const;

type DetailSection = (typeof DETAIL_SECTIONS)[number]['id'];

export function SeriesDetailScreen({ slug }: SeriesDetailScreenProps) {
  const { goBack } = useSafeBack();
  const { openChapter, openGallery } = useCrossAppNav();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { height: windowHeight } = useWindowDimensions();
  const tabAreaHeight = Math.max(360, Math.round(windowHeight * 0.62));
  const outerScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [activeSection, setActiveSection] = useState<DetailSection>('chapters');
  const [showStatusSheet, setShowStatusSheet] = useState(false);
  const [showProgressSheet, setShowProgressSheet] = useState(false);

  const { series, isPending, isError, error, refetch } = useSeries(slug);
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
      <Screen edges={['top']} className="p-xl items-center justify-center">
        <ErrorState
          error={error}
          title="Could not load series"
          description="This series didn’t load. Try again."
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
  const resumePage =
    readChapter != null && resume?.kind === 'continue'
      ? (readingHistory.find((h) => h.slug === slug && h.chapter === readChapter)?.page ?? 0) + 1
      : null;
  const fullReadLabel =
    readChapter != null
      ? resumePage != null
        ? `Ch. ${readChapter} · p.${resumePage}`
        : `Ch. ${readChapter}`
      : 'Ch. 1';
  const readLabel =
    readChapter != null && fullReadLabel.length > 14 ? `Ch. ${readChapter}` : fullReadLabel;

  const openSeriesGallery = () => openGallery({ pornhwaId: series.id, pornhwaTitle: series.title });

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
      <View className="p-md absolute left-0 right-0 top-0 z-20 flex-row items-center justify-between">
        <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} variant="surface" />
        <View className="gap-xs flex-row items-center">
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              currentStatus ? `Edit status: ${statusLabel(currentStatus)}` : 'Edit reading status'
            }
            onPress={() => setShowStatusSheet(true)}
            className={`gap-xs h-9 flex-row items-center rounded-full border active:opacity-80 ${
              currentStatus
                ? 'border-primary/40 bg-primary-soft px-md'
                : 'border-border bg-surface/90 w-9 justify-center'
            }`}
          >
            <Pencil size={14} color={currentStatus ? colors.primary : colors.foreground} />
            {currentStatus ? (
              <Text className="font-inter-semibold text-caption text-primary" numberOfLines={1}>
                {statusLabel(currentStatus)}
              </Text>
            ) : null}
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={outerScrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-20"
      >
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
        <View className="flex-row items-center gap-xs pr-lg pt-lg">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-xs px-lg"
            className="flex-1"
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
                    tabScrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                />
              );
            })}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scroll to top"
            onPress={() => {
              hapticSelection();
              tabScrollRef.current?.scrollTo({ y: 0, animated: true });
              outerScrollRef.current?.scrollTo({ y: 0, animated: true });
            }}
            className="h-8 w-8 items-center justify-center rounded-full border border-border bg-card active:bg-elevated"
          >
            <ChevronUp size={14} color={colors.muted} />
          </Pressable>
        </View>

        <ScrollView
          ref={tabScrollRef}
          nestedScrollEnabled
          showsVerticalScrollIndicator
          style={{ height: tabAreaHeight }}
          contentContainerClassName="p-lg pb-24"
        >
          {activeSection === 'info' && <SeriesInfoTab series={series} />}
          {activeSection === 'characters' && <SeriesCharactersTab slug={slug} />}
          {activeSection === 'chapters' && (
            <SeriesChaptersTab
              series={series}
              chapters={chaptersQuery.chapters}
              isPending={chaptersQuery.isPending}
            />
          )}
          {activeSection === 'pages' && (
            <SeriesPagesTab series={series} chapters={chaptersQuery.chapters} />
          )}
          {activeSection === 'reviews' && <SeriesReviewsTab slug={slug} />}
          {activeSection === 'similar' && <SeriesSimilarTab slug={slug} />}
        </ScrollView>
      </ScrollView>

      {readChapter != null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={readLabel}
          onPress={() => openChapter(slug, readChapter)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: Math.max(insets.bottom, 16),
          }}
          className="gap-xs bg-primary px-lg py-md flex-row items-center rounded-full shadow-lg active:opacity-85"
        >
          <Play size={16} color={colors.onPrimary} />
          <Text
            className="font-inter-semibold text-callout"
            style={{ color: colors.onPrimary }}
            numberOfLines={1}
          >
            {readLabel}
          </Text>
        </Pressable>
      ) : null}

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
