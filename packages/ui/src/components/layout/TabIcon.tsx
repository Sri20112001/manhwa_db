import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

export type TabIconName = 'home' | 'explore' | 'search' | 'library' | 'local' | 'profile';

interface GlyphProps {
  /** Outline colour, and the fill once the tab is open. */
  color: string;
  /** Colour of details cut out of a filled shape. */
  cutout: string;
  focused: boolean;
}

/** Each icon has an outline for closed tabs and a solid version for the open one. */
const GLYPHS: Record<TabIconName, (props: GlyphProps) => React.ReactElement> = {
  home: ({ color, cutout, focused }) => (
    <>
      <Path
        d="M3 10.6a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
        fill={focused ? color : 'none'}
      />
      <Path d="M12 21v-6" stroke={focused ? cutout : color} />
    </>
  ),
  explore: ({ color, cutout, focused }) => (
    <>
      <Circle cx={12} cy={12} r={9.5} fill={focused ? color : 'none'} />
      <Path
        d="m15.8 8.2-2 5.6-5.6 2 2-5.6z"
        fill={focused ? cutout : 'none'}
        stroke={focused ? cutout : color}
      />
    </>
  ),
  // A solid lens reads as a different object, so the open state is a heavier outline.
  search: ({ focused }) => (
    <>
      <Circle cx={11} cy={11} r={7.5} strokeWidth={focused ? 2.75 : undefined} />
      <Path d="m20.5 20.5-4-4" strokeWidth={focused ? 2.75 : undefined} />
    </>
  ),
  library: ({ color, focused }) => (
    <>
      <Rect x={3} y={3.5} width={4.5} height={17} rx={1} fill={focused ? color : 'none'} />
      <Rect x={9.5} y={3.5} width={4.5} height={17} rx={1} fill={focused ? color : 'none'} />
      <Path
        d="m15.9 6.1 2.9-.8a.8.8 0 0 1 1 .6l3 12.6a.8.8 0 0 1-.6 1l-2.5.7a.8.8 0 0 1-1-.6L15.3 7.1a.8.8 0 0 1 .6-1z"
        fill={focused ? color : 'none'}
      />
    </>
  ),
  local: ({ color, cutout, focused }) => (
    <>
      <Path
        d="M2.5 18.5v-13a2 2 0 0 1 2-2h4.4a2 2 0 0 1 1.6.8l1 1.4a2 2 0 0 0 1.6.8h6.4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z"
        fill={focused ? color : 'none'}
      />
      <Path d="M2.5 11h19" stroke={focused ? cutout : color} />
    </>
  ),
  profile: ({ color, focused }) => (
    <>
      <Circle cx={12} cy={7.5} r={4.5} fill={focused ? color : 'none'} />
      <Path d="M4 21a8 6.5 0 0 1 16 0z" fill={focused ? color : 'none'} />
    </>
  ),
};

interface TabIconProps {
  name: TabIconName;
  focused: boolean;
  /** Pink dot for new chapters. */
  dot?: boolean;
}

export function TabIcon({ name, focused, dot }: TabIconProps) {
  const colors = useThemeColors();
  const size = iconTokens.size.nav;
  const color = focused ? colors.foreground : colors.muted;
  const Glyph = GLYPHS[name];

  return (
    <View style={{ width: size, height: size }}>
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={iconTokens.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Glyph color={color} cutout={colors.background} focused={focused} />
      </Svg>
      {dot ? (
        <View
          className="absolute h-2.5 w-2.5 rounded-full border-2 border-background bg-primary"
          style={{ top: -2, right: -4 }}
        />
      ) : null}
    </View>
  );
}
