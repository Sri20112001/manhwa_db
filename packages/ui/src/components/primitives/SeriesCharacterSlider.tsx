import { useEffect, useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { BookOpen, Users } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export type SeriesCharacterSegment = 'series' | 'characters';

interface SeriesCharacterSliderProps {
  value: SeriesCharacterSegment;
  onChange: (next: SeriesCharacterSegment) => void;
}

/**
 * Full-width editorial mode slider for switching between Series and Characters
 * with a Reanimated spring indicator.
 */
export function SeriesCharacterSlider({ value, onChange }: SeriesCharacterSliderProps) {
  const colors = useThemeColors();
  const [trackWidth, setTrackWidth] = useState(0);
  const sliderX = useSharedValue(0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    sliderX.value = withSpring(value === 'series' ? 0 : trackWidth / 2, {
      damping: 22,
      stiffness: 260,
      mass: 0.7,
    });
  }, [sliderX, trackWidth, value]);

  const sliderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sliderX.value }],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      className="relative flex-row overflow-hidden rounded border border-border bg-card p-1"
    >
      {trackWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            sliderStyle,
            {
              width: Math.max(0, trackWidth / 2 - 4),
              top: 4,
              bottom: 4,
              left: 4,
            },
          ]}
          className="absolute rounded-sm border border-border/80 bg-elevated"
        />
      ) : null}

      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: value === 'series' }}
        onPress={() => {
          if (value === 'series') return;
          hapticSelection();
          onChange('series');
        }}
        className="z-10 flex-1 flex-row items-center justify-center gap-xs py-sm"
      >
        <BookOpen size={15} color={value === 'series' ? colors.foreground : colors.muted} />
        <Text
          className={`font-inter-semibold text-callout ${
            value === 'series' ? 'text-foreground' : 'text-muted'
          }`}
        >
          Series
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: value === 'characters' }}
        onPress={() => {
          if (value === 'characters') return;
          hapticSelection();
          onChange('characters');
        }}
        className="z-10 flex-1 flex-row items-center justify-center gap-xs py-sm"
      >
        <Users size={15} color={value === 'characters' ? colors.foreground : colors.muted} />
        <Text
          className={`font-inter-semibold text-callout ${
            value === 'characters' ? 'text-foreground' : 'text-muted'
          }`}
        >
          Characters
        </Text>
      </Pressable>
    </View>
  );
}
