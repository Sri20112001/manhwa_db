import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRootStore } from '@manhwa/logic/store';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { TabIcon, type TabIconName } from '@manhwa/ui/components/layout/TabIcon';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { type } from '@manhwa/ui/theme/tokens';

const BAR_HEIGHT = 60;

const TABS: { name: string; title: string; icon: TabIconName }[] = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'browse', title: 'Explore', icon: 'explore' },
  { name: 'search', title: 'Search', icon: 'search' },
  { name: 'library', title: 'Library', icon: 'library' },
  { name: 'local', title: 'Local', icon: 'local' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
];

export default function TabsLayout() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const hasNewChapters = useRootStore((state) =>
    state.chapterAlerts.some((alert) => !state.seenChapterAlertIds.includes(alert.id)),
  );

  return (
    <Tabs
      screenListeners={{ tabPress: () => hapticSelection() }}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: {
          fontSize: type.micro.size,
          lineHeight: type.micro.lineHeight,
          marginTop: 1,
          fontFamily: 'IBMPlexSansKR_500Medium',
        },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: BAR_HEIGHT + bottomPad,
          paddingTop: 2,
          paddingBottom: bottomPad,
          elevation: 0,
          shadowOpacity: 0,
        },
      }}
    >
      {TABS.map(({ name, title, icon }) => {
        const dot = name === 'index' && hasNewChapters;
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarAccessibilityLabel: dot ? `${title} tab, new chapters` : `${title} tab`,
              tabBarIcon: ({ focused }) => <TabIcon name={icon} focused={focused} dot={dot} />,
            }}
          />
        );
      })}
      <Tabs.Screen name="characters" options={{ href: null }} />
    </Tabs>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
