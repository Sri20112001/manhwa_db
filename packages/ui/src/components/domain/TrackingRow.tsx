import { Pressable, Text, View } from 'react-native';
import { Flag, MoreVertical, Pencil, Plus, Star } from 'lucide-react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { progressLabel, progressRatio } from '@manhwa/shared/lib/format';
import { TRACKING_STATUS_LABEL } from '@manhwa/shared/constants/status';
import type { TrackingEntry } from '@manhwa/shared/types/models';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { ProgressBar } from '@manhwa/ui/components/domain/ProgressBar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface TrackingRowProps {
  entry: TrackingEntry;
  onPress?: () => void;
  onIncrement?: () => void;
  onRate?: () => void;
  onMenu?: () => void;
  /** Opens the sheet that sets the chapter count to an exact number. */
  onEditProgress?: () => void;
}

export function TrackingRow({
  entry,
  onPress,
  onIncrement,
  onRate,
  onMenu,
  onEditProgress,
}: TrackingRowProps) {
  const colors = useThemeColors();

  const rightActions = () => (
    <View className="flex-row items-center gap-sm bg-elevated px-md">
      <IconButton
        icon={Plus}
        accessibilityLabel={`Add one chapter to ${entry.series.title}`}
        onPress={onIncrement}
        variant="primary-soft"
      />
      {onEditProgress ? (
        <IconButton
          icon={Pencil}
          accessibilityLabel={`Set chapters read for ${entry.series.title}`}
          onPress={onEditProgress}
          variant="surface"
          size={20}
        />
      ) : null}
      <IconButton
        icon={Star}
        accessibilityLabel={`Rate ${entry.series.title}`}
        onPress={onRate}
        variant="surface"
        size={20}
      />
    </View>
  );

  return (
    <ReanimatedSwipeable renderRightActions={rightActions} overshootRight={false}>
      <View className="flex-row items-center border-b border-border bg-background px-lg py-md">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={entry.series.title}
          onPress={onPress}
          disabled={!onPress}
          className="flex-1 flex-row items-center gap-md active:opacity-75"
        >
          <CoverThumb uri={entry.series.coverImage} width={64} height={96} />
          <View className="flex-1 gap-sm">
            <Text className="text-h3 leading-5 text-foreground" numberOfLines={2}>
              {entry.series.title}
            </Text>
            <ProgressBar
              ratio={progressRatio(entry.currentChapter, entry.series.totalChapters)}
              className="mt-xs"
            />
            <View className="flex-row items-center justify-between">
              <Text className="text-caption text-primary">
                {progressLabel(entry.currentChapter, entry.series.totalChapters)}
              </Text>
              <Text className="text-caption text-muted">{TRACKING_STATUS_LABEL[entry.status]}</Text>
            </View>
          </View>
        </Pressable>

        <View className="ml-md items-center gap-xs">
          {entry.priority != null ? (
            <Flag size={16} strokeWidth={iconTokens.stroke} color={colors.primary} />
          ) : null}
          {onMenu || !onEditProgress ? (
            <IconButton
              icon={MoreVertical}
              accessibilityLabel={`Options for ${entry.series.title}`}
              onPress={onMenu}
              size={18}
            />
          ) : (
            <IconButton
              icon={Pencil}
              accessibilityLabel={`Set chapters read for ${entry.series.title}`}
              onPress={onEditProgress}
              size={18}
            />
          )}
        </View>
      </View>
    </ReanimatedSwipeable>
  );
}
