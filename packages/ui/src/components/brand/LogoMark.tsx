import Svg, { Circle, G, Rect } from 'react-native-svg';

import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface LogoMarkProps {
  size?: number;
  accessibilityLabel?: string;
}

export function LogoMark({ size = 28, accessibilityLabel = 'InkShelf' }: LogoMarkProps) {
  const colors = useThemeColors();

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {/* Dark badge matching icon-db.png */}
      <Circle cx="512" cy="512" r="448" fill={colors.surface} stroke={colors.border} strokeWidth="14" />

      {/* Three books standing on a shelf */}
      <G fill={colors.primary}>
        {/* Left book */}
        <Rect x="292" y="382" width="144" height="276" rx="44" />
        {/* Center tall book */}
        <Rect x="424" y="294" width="156" height="364" rx="46" />
        {/* Right short book */}
        <Rect x="568" y="438" width="140" height="220" rx="42" />

        {/* Shelf bar */}
        <Rect x="260" y="652" width="484" height="60" rx="30" />

        {/* Three shelf dots */}
        <Circle cx="368" cy="756" r="22" />
        <Circle cx="502" cy="756" r="22" />
        <Circle cx="636" cy="756" r="22" />
      </G>

      {/* Book spine cutouts */}
      <G fill={colors.surface}>
        <Rect x="348" y="434" width="38" height="178" rx="10" />
        <Rect x="480" y="350" width="40" height="262" rx="10" />
        <Rect x="616" y="490" width="38" height="122" rx="10" />
      </G>
    </Svg>
  );
}
