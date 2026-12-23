import { type ComponentRef, useRef, useState } from 'react';
import { ScrollView, Share, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowLeft, ChevronUp, MoreVertical } from '@manhwa/ui/icons';

import { downloadsSupported } from '@manhwa/logic/downloads';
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
import { ChapterProgressSheet } from '@manhwa/ui/components/domain/ChapterProgressSheet';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesDetail } from '@manhwa/ui/components/feedback/Skeleton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { Tabs } from '@manhwa/ui/components/primitives/Tabs';
import { scrim } from '@manhwa/ui/theme/tokens';

import {
  SeriesMenuSheet,
  SeriesPrimaryActions,
  TrackingStatusPicker,
} from './parts/SeriesActions';
import { SeriesChaptersTab } from './parts/SeriesChaptersTab';
import { SeriesCharactersTab } from './parts/SeriesCharactersTab';
import { SeriesHero, SeriesSummary } from './parts/SeriesHero';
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

/** Scroll distance after which the header needs its own background and title. */
const HEADER_SOLID_AT = 220;
const HEADER_HEIGHT = 56;

export function SeriesDetailScreen({ slug }: SeriesDetailScreenProps) {
  const { goBack } = useSafeBack();
  const { openChapter } = useCrossAppNav();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabsY = useRef(0);
  const [headerSolid, setHeaderSolid] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [selectingDownloads, setSelectingDownloads] = useState(false);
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
          title="This series didn't load"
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
  const readLabel =
    readChapter == null
      ? null
      : resume?.kind === 'continue'
        ? `Continue chapter ${readChapter}`
        : resume?.kind === 'reread'
          ? `Read chapter ${readChapter} again`
          : `Start chapter ${readChapter}`;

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

  const handleDownload = () => {
    setActiveSection('chapters');
    setSelectingDownloads(true);
    scrollRef.current?.scrollTo({ y: Math.max(0, tabsY.current - HEADER_HEIGHT - insets.top), animated: true });
  };

  return (
    <Screen edges={[]}>
      {headerSolid ? null : <StatusBar style="light" />}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-3xl"
        scrollEventThrottle={32}
        onScroll={(event) => {
          const y = event.nativeEvent.contentOffset.y;
          setHeaderSolid(y > HEADER_SOLID_AT);
          setShowScrollTop(y > tabsY.current + 400);
        }}
      >
        <SeriesHero series={series} />
        <SeriesPrimaryActions
          readLabel={readLabel}
          isLoading={chaptersQuery.isPending}
          status={currentStatus}
          canDownload={downloadsSupported && chaptersQuery.chapters.length > 0}
          onRead={() => {
            if (readChapter != null) openChapter(slug, readChapter);
          }}
          onEditStatus={() => setShowStatusSheet(true)}
          onDownload={handleDownload}
        />
        <SeriesSummary series={series} />

        <View
          className="pt-lg"
          onLayout={(event) => {
            tabsY.current = event.nativeEvent.layout.y;
          }}
        >
          <Tabs
            items={DETAIL_SECTIONS.map(({ id, label }) => ({ value: id, label }))}
            value={activeSection}
            onChange={(section) => {
              if (section === activeSection) return;
              hapticSelection();
              setActiveSection(section);
            }}
          />
        </View>

        {activeSection === 'chapters' ? (
          <SeriesChaptersTab
            series={series}
            chapters={chaptersQuery.chapters}
            isPending={chaptersQuery.isPending}
            readUpTo={entry?.currentChapter ?? null}
            selectMode={selectingDownloads}
            onSelectModeChange={setSelectingDownloads}
          />
        ) : (
          <View className="p-lg">
            {activeSection === 'info' && <SeriesInfoTab series={series} />}
            {activeSection === 'characters' && <SeriesCharactersTab slug={slug} />}
            {activeSection === 'pages' && (
              <SeriesPagesTab series={series} chapters={chaptersQuery.chapters} />
            )}
            {activeSection === 'reviews' && <SeriesReviewsTab slug={slug} />}
            {activeSection === 'similar' && <SeriesSimilarTab slug={slug} />}
          </View>
        )}
      </ScrollView>

      <Screen
        edges={['top']}
        className={`absolute left-0 right-0 top-0 flex-none ${headerSolid ? 'bg-background' : 'bg-transparent'}`}
      >
        <SeriesTopBar
          title={series.title}
          solid={headerSolid}
          onBack={goBack}
          onMenu={() => setShowMenu(true)}
        />
      </Screen>

      {showScrollTop ? (
        <View className="absolute bottom-xl right-lg">
          <IconButton
            icon={ChevronUp}
            variant="surface"
            accessibilityLabel="Scroll to top"
            onPress={() => {
              hapticSelection();
              scrollRef.current?.scrollTo({ y: 0, animated: true });
            }}
          />
        </View>
      ) : null}

      <SeriesMenuSheet
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        slug={slug}
        seriesId={series.id}
        seriesTitle={series.title}
        status={currentStatus}
        isFavorited={isFavorited}
        currentChapter={entry?.currentChapter ?? null}
        onEditStatus={() => setShowStatusSheet(true)}
        onEditProgress={() => setShowProgressSheet(true)}
        onIncrementChapter={() => incrementChapter(slug)}
        onToggleFavorite={handleToggleFavorite}
        onShare={() => void handleShare()}
      />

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
          <Text className="font-inter-bold text-h2 text-foreground">Reading status</Text>
          <TrackingStatusPicker currentStatus={currentStatus} onSelect={handleSetStatus} />
        </View>
      </Sheet>
    </Screen>
  );
}

interface SeriesTopBarProps {
  title: string;
  solid: boolean;
  onBack: () => void;
  onMenu: () => void;
}

/** Back and menu. Clear over the cover, solid with the title once the cover scrolls away. */
function SeriesTopBar({ title, solid, onBack, onMenu }: SeriesTopBarProps) {
  const insets = useSafeAreaInsets();
  const iconColor = solid ? undefined : scrim.text;
  return (
    <View
      className={`flex-row items-center px-xs ${solid ? 'border-b border-border' : ''}`}
      style={{ height: HEADER_HEIGHT }}
    >
      {solid ? null : (
        <View pointerEvents="none" className="absolute left-0 right-0" style={{ top: -insets.top, height: insets.top + 88 }}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="series-top-scrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="black" stopOpacity={0.55} />
                <Stop offset="1" stopColor="black" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#series-top-scrim)" />
          </Svg>
        </View>
      )}
      <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} color={iconColor} />
      <Text className="flex-1 px-sm font-inter-bold text-h3 text-foreground" numberOfLines={1}>
        {solid ? title : ''}
      </Text>
      <IconButton icon={MoreVertical} accessibilityLabel="More actions" onPress={onMenu} color={iconColor} />
    </View>
  );
}
