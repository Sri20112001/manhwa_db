import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { getWaifuToonByPornhwaId } from '@manhwa/logic/waifudb';
import type { TrackingStatus } from '@manhwa/shared/constants/status';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Heart, Image as ImageIcon, List, PlusSquare, Sparkles, Star } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export const TRACKING_OPTIONS: { label: string; value: TrackingStatus }[] = [
  { label: 'Reading', value: 'reading' },
  { label: 'Plan to read', value: 'plan_to_read' },
  { label: 'Completed', value: 'completed' },
  { label: 'On hold', value: 'on_hold' },
  { label: 'Dropped', value: 'dropped' },
  { label: 'Re-reading', value: 're_reading' },
];

export function statusLabel(status: TrackingStatus): string {
  return TRACKING_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

interface SeriesActionRowProps {
  slug: string;
  seriesId: number;
  seriesTitle: string;
  currentStatus: TrackingStatus | null;
  isFavorited: boolean;
  onToggleStatusMenu: () => void;
  onIncrementChapter: () => void;
  onToggleFavorite: () => void;
}

export function SeriesActionRow({
  slug,
  seriesId,
  seriesTitle,
  currentStatus,
  isFavorited,
  onToggleStatusMenu,
  onIncrementChapter,
  onToggleFavorite,
}: SeriesActionRowProps) {
  const router = useRouter();
  const { openGallery } = useCrossAppNav();
  const colors = useThemeColors();
  const waifuToon = getWaifuToonByPornhwaId(seriesId);

  return (
    <View className="mt-md flex-row items-center justify-around border-y border-border px-lg py-sm">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Track status"
        onPress={onToggleStatusMenu}
        className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-xs active:bg-elevated"
      >
        <List size={16} color={currentStatus ? colors.primary : colors.foreground} />
        <Text className="text-caption font-inter-semibold text-foreground">
          {currentStatus ? statusLabel(currentStatus) : 'Status'}
        </Text>
      </Pressable>

      <IconButton
        icon={PlusSquare}
        accessibilityLabel="Increment chapter read"
        onPress={onIncrementChapter}
        variant="surface"
      />
      <IconButton
        icon={Heart}
        accessibilityLabel={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
        onPress={onToggleFavorite}
        variant={isFavorited ? 'primary' : 'surface'}
      />
      <IconButton
        icon={Star}
        accessibilityLabel="Rate and review"
        onPress={() => router.push(`/review/${slug}`)}
        variant="surface"
      />
      {waifuToon ? (
        <IconButton
          icon={Sparkles}
          accessibilityLabel="View character art on WaifuDB"
          onPress={() => router.push(`/waifus/${waifuToon.slug}`)}
          variant="surface"
        />
      ) : null}
      <IconButton
        icon={ImageIcon}
        accessibilityLabel="View series gallery"
        onPress={() => openGallery({ pornhwaId: seriesId, pornhwaTitle: seriesTitle })}
        variant="surface"
      />
    </View>
  );
}

export function TrackingStatusPicker({
  currentStatus,
  onSelect,
}: {
  currentStatus: TrackingStatus | null;
  onSelect: (status: TrackingStatus) => void;
}) {
  return (
    <View className="mx-lg my-md rounded-md border border-border bg-card p-md">
      <Text className="text-overline font-inter-semibold mb-sm text-muted">TRACKING STATUS</Text>
      <View className="flex-row flex-wrap gap-sm">
        {TRACKING_OPTIONS.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={currentStatus === opt.value}
            onPress={() => onSelect(opt.value)}
          />
        ))}
      </View>
    </View>
  );
}
