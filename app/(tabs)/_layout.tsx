import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookMarked, Compass, Home, Image as ImageIcon, Search, User } from '@/ui/icons';

import { useLibraryCounts } from '@/logic/hooks/useLibrary';
import { IS_GALLERY_APP, IS_READER_APP } from '@/shared/constants/variant';
import { useThemeColors } from '@/ui/theme/ThemeProvider';
import { iconTokens } from '@/ui/theme/tokens';

interface TabIconProps {
  focused: boolean;
  Icon: typeof Home;
}

function TabIcon({ focused, Icon }: TabIconProps) {
  const colors = useThemeColors();
  return (
    <View
      className={`h-9 w-14 items-center justify-center rounded-full ${
        focused ? 'bg-primary-soft' : 'bg-transparent'
      }`}
    >
      <Icon
        size={iconTokens.size.action}
        strokeWidth={focused ? 2.1 : iconTokens.stroke}
        color={focused ? colors.primary : colors.muted}
      />
    </View>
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
        tabBarShowLabel: false,
        tabBarStyle: IS_GALLERY_APP
          ? { display: 'none' }
          : {
              backgroundColor: colors.background,
              borderTopColor: colors.border,
              borderTopWidth: 1,
              height: 56 + bottomPad,
              paddingTop: 8,
              paddingBottom: bottomPad,
              elevation: 0,
              shadowOpacity: 0,
            },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: IS_GALLERY_APP ? 'Gallery' : IS_READER_APP ? 'Reading' : 'Home',
          tabBarAccessibilityLabel: IS_GALLERY_APP
            ? 'Gallery tab'
            : IS_READER_APP
              ? 'Reading tab'
              : 'Home tab',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} Icon={IS_GALLERY_APP ? ImageIcon : Home} />
          ),
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: 'Browse',
          // The reader and gallery apps have no catalogue browsing.
          href: IS_READER_APP || IS_GALLERY_APP ? null : undefined,
          tabBarAccessibilityLabel: 'Browse tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={Compass} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          href: IS_GALLERY_APP ? null : undefined,
          tabBarAccessibilityLabel: 'Search tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={Search} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          href: IS_GALLERY_APP ? null : undefined,
          tabBarAccessibilityLabel: 'Library tab',
          tabBarBadge: total > 0 ? total : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primary,
            color: colors.onPrimary,
            fontSize: 10,
            lineHeight: 14,
            fontFamily: 'Inter_700Bold',
            borderWidth: 2,
            borderColor: colors.background,
          },
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={BookMarked} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          href: IS_READER_APP || IS_GALLERY_APP ? null : undefined,
          tabBarAccessibilityLabel: 'Profile tab',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} Icon={User} />,
        }}
      />
    </Tabs>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@/ui/components/feedback/RouteErrorBoundary';
