import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { remoteImage } from '@manhwa/shared/lib/images';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const MAX_HEIGHT = 420;

interface CoverHeroProps {
  uri: string | null | undefined;
  /** Hero height as a share of the screen width. */
  ratio?: number;
  /** Title and details, placed over the fade at the bottom. */
  children: React.ReactNode;
}

/** Full-width cover that fades into the page, with text over the fade. */
export function CoverHero({ uri, ratio = 0.84, children }: CoverHeroProps) {
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const height = Math.min(MAX_HEIGHT, Math.round(width * ratio));

  return (
    <View className="w-full justify-end overflow-hidden bg-elevated" style={{ minHeight: height }}>
      <Image
        {...remoteImage(uri)}
        contentFit="cover"
        contentPosition="top"
        style={StyleSheet.absoluteFill}
        accessibilityIgnoresInvertColors
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="cover-hero-fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.2" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="0.6" stopColor={colors.background} stopOpacity={0.7} />
              <Stop offset="0.82" stopColor={colors.background} stopOpacity={0.94} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#cover-hero-fade)" />
        </Svg>
      </View>
      <View className="px-lg pb-sm" style={{ paddingTop: Math.round(height * 0.5) }}>
        {children}
      </View>
    </View>
  );
}
