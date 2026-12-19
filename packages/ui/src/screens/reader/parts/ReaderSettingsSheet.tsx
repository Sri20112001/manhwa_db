import { ScrollView, Text, View } from 'react-native';

import { useReaderSettings } from '@manhwa/logic/hooks/useReadingSession';
import { volumeKeysSupported } from '@manhwa/logic/reading/volumeKeys';
import { useRootStore } from '@manhwa/logic/store';
import type {
  AutoScrollSpeed,
  ReaderMode,
  ReaderPageGap,
} from '@manhwa/logic/store/readerPrefs.slice';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { Switch } from '@manhwa/ui/components/primitives/Switch';

interface ReaderSettingsSheetProps {
  visible: boolean;
  onClose: () => void;
}

const MODE_OPTIONS: { label: string; value: ReaderMode }[] = [
  { label: 'Webtoon', value: 'webtoon' },
  { label: 'Paged', value: 'paged' },
];

const DIM_OPTIONS = [
  { label: 'Off', value: '0' },
  { label: 'Low', value: '0.2' },
  { label: 'Medium', value: '0.4' },
  { label: 'High', value: '0.6' },
] as const;

const GAP_OPTIONS = [
  { label: 'None', value: '0' },
  { label: 'Small', value: '8' },
  { label: 'Large', value: '24' },
] as const;

const AUTO_SCROLL_OPTIONS: { label: string; value: AutoScrollSpeed }[] = [
  { label: 'Slow', value: 'slow' },
  { label: 'Medium', value: 'medium' },
  { label: 'Fast', value: 'fast' },
];

function ToggleRow({
  title,
  description,
  value,
  onChange,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between gap-md py-sm">
      <View className="flex-1 gap-xs">
        <Text className="text-body font-inter-semibold text-foreground">{title}</Text>
        <Text className="text-caption text-muted">{description}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

function closest(options: readonly { value: string }[], value: number): string {
  let best = options[0]?.value ?? '0';
  for (const option of options) {
    if (Math.abs(Number(option.value) - value) < Math.abs(Number(best) - value)) best = option.value;
  }
  return best;
}

export function ReaderSettingsSheet({ visible, onClose }: ReaderSettingsSheetProps) {
  const settings = useReaderSettings();
  const setSetting = useRootStore((state) => state.setReaderSetting);

  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel="Reader settings">
      <ScrollView contentContainerClassName="gap-lg px-lg pb-md">
        <Text className="text-h3 font-inter-bold text-foreground">Reader settings</Text>

        <View className="gap-sm">
          <Text className="text-overline font-inter-semibold text-muted">READING MODE</Text>
          <Segmented
            options={MODE_OPTIONS.map((option) => ({ ...option }))}
            value={settings.readMode ?? 'webtoon'}
            onChange={(value) => setSetting('readMode', value as ReaderMode)}
          />
        </View>

        <View className="gap-sm">
          <Text className="text-overline font-inter-semibold text-muted">DIM PAGES</Text>
          <Segmented
            options={DIM_OPTIONS.map((option) => ({ ...option }))}
            value={closest(DIM_OPTIONS, settings.dim)}
            onChange={(value) => setSetting('dim', Number(value))}
          />
        </View>

        <View className="gap-sm">
          <Text className="text-overline font-inter-semibold text-muted">SPACE BETWEEN PAGES</Text>
          <Segmented
            options={GAP_OPTIONS.map((option) => ({ ...option }))}
            value={String(settings.pageGap)}
            onChange={(value) => setSetting('pageGap', Number(value) as ReaderPageGap)}
          />
        </View>

        <View className="gap-sm">
          <Text className="text-overline font-inter-semibold text-muted">AUTO-SCROLL SPEED</Text>
          <Segmented
            options={AUTO_SCROLL_OPTIONS.map((option) => ({ ...option }))}
            value={settings.autoScrollSpeed}
            onChange={(value) => setSetting('autoScrollSpeed', value as AutoScrollSpeed)}
          />
          <Text className="text-caption text-muted">
            Start auto-scroll with the play button at the bottom of the reader in Webtoon mode. Touching
            the screen pauses it.
          </Text>
        </View>

        <View className="gap-xs">
          <ToggleRow
            title="Fit images to screen"
            description="Scale webtoon panels to fit cleanly inside the screen width without clipping."
            value={settings.fitToScreen ?? true}
            onChange={(value) => setSetting('fitToScreen', value)}
          />
          <ToggleRow
            title="Keep screen on"
            description="Stop the screen from sleeping while a chapter is open."
            value={settings.keepAwake}
            onChange={(value) => setSetting('keepAwake', value)}
          />
          <ToggleRow
            title="Tap to scroll"
            description="Tap the top or bottom of the screen to move a screen up or down. Tap the middle to show or hide controls."
            value={settings.tapZones}
            onChange={(value) => setSetting('tapZones', value)}
          />
          {volumeKeysSupported() ? (
            <ToggleRow
              title="Volume keys turn pages"
              description="Volume down moves forward and volume up moves back while a chapter is open. The volume doesn't change while reading."
              value={settings.volumeKeys}
              onChange={(value) => setSetting('volumeKeys', value)}
            />
          ) : null}
          <ToggleRow
            title="Swipe to change chapter"
            description="Swipe left for the next chapter, right for the previous one."
            value={settings.swipeChapters}
            onChange={(value) => setSetting('swipeChapters', value)}
          />
          <ToggleRow
            title="Update library progress"
            description="When you finish a chapter, set your progress to it. Adds the series to your library as Reading if it isn't there yet."
            value={settings.autoTrack}
            onChange={(value) => setSetting('autoTrack', value)}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}
