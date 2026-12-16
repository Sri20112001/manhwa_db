import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface GradientFadeProps {
  /** Colour to fade into at the bottom. Defaults to the theme background. */
  color?: string;
  /** Opacity at the very top (0 = fully transparent). */
  fromOpacity?: number;
}

/**
 * Vertical fade from transparent at the top to the theme background at the bottom.
 * Uses react-native-svg because NativeWind gradient classes do not render on native.
 */
export function GradientFade({ color, fromOpacity = 0 }: GradientFadeProps) {
  const colors = useThemeColors();
  const stopColor = color ?? colors.background;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stopColor} stopOpacity={fromOpacity} />
            <Stop offset="0.55" stopColor={stopColor} stopOpacity={0.6} />
            <Stop offset="1" stopColor={stopColor} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}
