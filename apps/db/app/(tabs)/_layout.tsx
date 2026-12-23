import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookMarked, Compass, FolderOpen, Home, Search, User } from '@manhwa/ui/icons';

import { useLibraryCounts } from '@manhwa/logic/hooks/useLibrary';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface TabIconProps {
  focused: boolean;
  Icon: typeof Home;
}

function TabIcon({ focused, Icon }: TabIconProps) {
  const colors = useThemeColors();
  return (
    <Icon
      size={iconTokens.size.nav}
      strokeWidth={focused ? 2.25 : iconTokens.stroke}
      color={focused ? colors.foreground : colors.muted}
    />
  );
}

export default function TabsLayout() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { total } = useLibraryCounts();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontSize: 12,
          lineHeight: 16,
          fontFamily: 'IBMPlexSansKR_500Medium',
        },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
          elevation: 0,
          shadowOpacity: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarAccessibilityLabel: 'Home tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={Home} />,
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: 'Explore',
          tabBarAccessibilityLabel: 'Explore tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={Compass} />,
        }}
      />
      <Tabs.Screen
        name="characters"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarAccessibilityLabel: 'Search tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={Search} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarAccessibilityLabel: 'Library tab',
          tabBarBadge: total > 0 ? total : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primary,
            color: colors.onPrimary,
            fontSize: 10,
            lineHeight: 14,
            fontFamily: 'IBMPlexSansKR_700Bold',
            borderWidth: 2,
            borderColor: colors.background,
          },
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={BookMarked} />,
        }}
      />
      <Tabs.Screen
        name="local"
        options={{
          title: 'Local',
          tabBarAccessibilityLabel: 'Local library tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={FolderOpen} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarAccessibilityLabel: 'Profile tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={User} />,
        }}
      />
    </Tabs>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
