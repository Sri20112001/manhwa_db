import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useDiscoverSections } from '@manhwa/logic/hooks/useDiscover';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { SeriesShelf } from '@manhwa/ui/components/cover/SeriesShelf';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import {
  BarChart3,
  BookOpen,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  MessageSquare,
  Trophy,
  Users,
  iconTokens,
  type LucideIcon,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface Shortcut {
  label: string;
  icon: LucideIcon;
  path?: '/rankings' | '/tier-lists' | '/creators' | '/reviews' | '/chapters' | '/reader' | '/stats';
}

const SHORTCUTS: Shortcut[] = [
  { label: 'Rankings', icon: Trophy, path: '/rankings' },
  { label: 'Tier lists', icon: ListOrdered, path: '/tier-lists' },
  { label: 'Creators', icon: Users, path: '/creators' },
  { label: 'Chapters by tag', icon: Layers, path: '/chapters' },
  { label: 'Reviews', icon: MessageSquare, path: '/reviews' },
  { label: 'Gallery', icon: ImageIcon },
  { label: 'Reading', icon: BookOpen, path: '/reader' },
  { label: 'Stats', icon: BarChart3, path: '/stats' },
];

/** Shortcuts and discover feeds shown above the full series grid. */
export function BrowseHeader() {
  const router = useRouter();
  const colors = useThemeColors();
  const { openGallery } = useCrossAppNav();
  const { sections } = useDiscoverSections(['trending', 'new', 'recently-updated']);

  return (
    // The grid pads its content by 10; pull the shelves back out to the screen edge.
    <View className="gap-lg pb-xs" style={{ marginHorizontal: -10 }}>
      <View className="flex-row flex-wrap px-lg">
        {SHORTCUTS.map(({ label, icon: Icon, path }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => (path ? router.push(path) : openGallery())}
            className="h-11 w-1/2 flex-row items-center gap-md active:opacity-70"
          >
            <Icon size={iconTokens.size.inline} strokeWidth={iconTokens.stroke} color={colors.muted} />
            <Text className="flex-1 text-body text-foreground" numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {sections.map((section) => (
        <SeriesShelf key={section.key} section={section} />
      ))}
      <SectionHeader title="All series" />
    </View>
  );
}
