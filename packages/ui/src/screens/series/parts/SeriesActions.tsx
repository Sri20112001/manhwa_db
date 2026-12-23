import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Image as ImageIcon,
  Pencil,
  PlusSquare,
  Star,
  type LucideIcon,
} from '@manhwa/ui/icons';

import type { TrackingStatus } from '@manhwa/shared/constants/status';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { LiquidHeartButton } from '@manhwa/ui/components/motion/LiquidHeartButton';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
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
  isFavorited: boolean;
  currentChapter: number | null;
  onIncrementChapter: () => void;
  onEditProgress: () => void;
  onToggleFavorite: () => void;
}

function ActionTile({
  icon: Icon,
  label,
  active,
  onPress,
  accessibilityLabel,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      className="flex-1 items-center gap-xs rounded-xl py-sm active:bg-elevated"
    >
      <View
        className={`h-9 w-9 items-center justify-center rounded-xl ${
          active ? 'bg-primary' : 'bg-elevated'
        }`}
      >
        <Icon
          size={17}
          color={active ? colors.onPrimary : colors.foreground}
        />
      </View>
      <Text className="font-inter-medium text-micro text-muted">{label}</Text>
    </Pressable>
  );
}

export function SeriesActionRow({
  slug,
  seriesId,
  seriesTitle,
  isFavorited,
  currentChapter,
  onIncrementChapter,
  onEditProgress,
  onToggleFavorite,
}: SeriesActionRowProps) {
  const router = useRouter();
  const { openGallery } = useCrossAppNav();

  return (
    <View className="mx-lg mt-md flex-row items-center rounded-2xl border border-border bg-card p-xs">
      <ActionTile
        icon={Pencil}
        label={`Ch. ${currentChapter ?? 0}`}
        accessibilityLabel={`Chapters read: ${currentChapter ?? 0}. Set progress`}
        onPress={onEditProgress}
      />
      <ActionTile
        icon={PlusSquare}
        label="+1 Ch."
        accessibilityLabel="Increment chapter read"
        onPress={onIncrementChapter}
      />
      <View className="flex-1 items-center gap-xs py-xs">
        <LiquidHeartButton
          active={isFavorited}
          onPress={onToggleFavorite}
          size={18}
          accessibilityLabel={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
        />
        <Text className="font-inter-medium text-micro text-muted">
          {isFavorited ? 'Favorited' : 'Favorite'}
        </Text>
      </View>
      <ActionTile
        icon={Star}
        label="Review"
        accessibilityLabel="Rate and review"
        onPress={() => router.push(`/review/${slug}`)}
      />
      <ActionTile
        icon={ImageIcon}
        label="Gallery"
        accessibilityLabel="View series gallery"
        onPress={() => openGallery({ pornhwaId: seriesId, pornhwaTitle: seriesTitle })}
      />
    </View>
  );
}

interface TrackingStatusPickerProps {
  currentStatus: TrackingStatus | null;
  onSelect: (status: TrackingStatus) => void;
}

export function TrackingStatusPicker({ currentStatus, onSelect }: TrackingStatusPickerProps) {
  return (
    <View className="flex-row flex-wrap gap-sm">
      {TRACKING_OPTIONS.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          active={currentStatus === option.value}
          onPress={() => onSelect(option.value)}
        />
      ))}
    </View>
  );
}
