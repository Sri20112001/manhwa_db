import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import type { TrackingStatus } from '@manhwa/shared/constants/status';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { ListItem } from '@manhwa/ui/components/layout/ListGroup';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import {
  BookMarked,
  Bookmark,
  Download,
  Heart,
  Image as ImageIcon,
  Pencil,
  Plus,
  Share2,
  Star,
} from '@manhwa/ui/icons';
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

interface SeriesPrimaryActionsProps {
  /** Label of the main button, or null when the series has nothing to read yet. */
  readLabel: string | null;
  isLoading: boolean;
  status: TrackingStatus | null;
  canDownload: boolean;
  onRead: () => void;
  onEditStatus: () => void;
  onDownload: () => void;
}

/** One main button, then library and download. Everything else lives in the menu. */
export function SeriesPrimaryActions({
  readLabel,
  isLoading,
  status,
  canDownload,
  onRead,
  onEditStatus,
  onDownload,
}: SeriesPrimaryActionsProps) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-xs px-lg pt-xs">
      <View className="flex-1">
        {readLabel || isLoading ? (
          <Button
            label={readLabel ?? 'Loading'}
            loading={isLoading && !readLabel}
            onPress={onRead}
            fullWidth
          />
        ) : (
          <Button
            label={status ? statusLabel(status) : 'Add to library'}
            onPress={onEditStatus}
            fullWidth
          />
        )}
      </View>
      <IconButton
        icon={Bookmark}
        fill={status ? colors.foreground : undefined}
        accessibilityLabel={
          status ? `In your library: ${statusLabel(status)}. Change status` : 'Add to library'
        }
        onPress={onEditStatus}
      />
      {canDownload ? (
        <IconButton icon={Download} accessibilityLabel="Download chapters" onPress={onDownload} />
      ) : null}
    </View>
  );
}

interface SeriesMenuSheetProps {
  visible: boolean;
  onClose: () => void;
  slug: string;
  seriesId: number;
  seriesTitle: string;
  status: TrackingStatus | null;
  isFavorited: boolean;
  currentChapter: number | null;
  onEditStatus: () => void;
  onEditProgress: () => void;
  onIncrementChapter: () => void;
  onToggleFavorite: () => void;
  onShare: () => void;
}

/** Less frequent actions for a series. */
export function SeriesMenuSheet({
  visible,
  onClose,
  slug,
  seriesId,
  seriesTitle,
  status,
  isFavorited,
  currentChapter,
  onEditStatus,
  onEditProgress,
  onIncrementChapter,
  onToggleFavorite,
  onShare,
}: SeriesMenuSheetProps) {
  const router = useRouter();
  const { openGallery } = useCrossAppNav();
  const closeThen = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel={`More actions for ${seriesTitle}`}>
      <ScrollView>
        <ListItem
          icon={BookMarked}
          title="Reading status"
          subtitle={status ? statusLabel(status) : 'Not in your library'}
          onPress={closeThen(onEditStatus)}
        />
        <ListItem
          icon={Pencil}
          title="Set chapters read"
          subtitle={`${currentChapter ?? 0} read`}
          onPress={closeThen(onEditProgress)}
        />
        <ListItem
          icon={Plus}
          title="Add one chapter read"
          onPress={onIncrementChapter}
          chevron={false}
        />
        <ListItem
          icon={Heart}
          title={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
          onPress={onToggleFavorite}
          chevron={false}
        />
        <ListItem
          icon={Star}
          title="Rate and review"
          onPress={closeThen(() => router.push(`/review/${slug}`))}
        />
        <ListItem
          icon={ImageIcon}
          title="Gallery"
          onPress={closeThen(() => openGallery({ pornhwaId: seriesId, pornhwaTitle: seriesTitle }))}
        />
        <ListItem icon={Share2} title="Share" onPress={closeThen(onShare)} chevron={false} />
      </ScrollView>
    </Sheet>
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
