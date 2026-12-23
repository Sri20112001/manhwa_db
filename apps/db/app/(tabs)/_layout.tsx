import { Tabs } from 'expo-router';

import { useRootStore } from '@manhwa/logic/store';
import { FloatingTabBar } from '@manhwa/ui/components/layout/FloatingTabBar';
import { TabBarVisibilityProvider } from '@manhwa/ui/components/layout/TabBarVisibility';

const TABS = [
  { name: 'index', title: 'Home' },
  { name: 'browse', title: 'Explore' },
  { name: 'search', title: 'Search' },
  { name: 'library', title: 'Library' },
  { name: 'local', title: 'Local' },
  { name: 'profile', title: 'Profile' },
];

export default function TabsLayout() {
  const hasNewChapters = useRootStore((state) =>
    state.chapterAlerts.some((alert) => !state.seenChapterAlertIds.includes(alert.id)),
  );
  const tabs = TABS.map((tab) => ({ ...tab, dot: tab.name === 'index' && hasNewChapters }));

  return (
    <TabBarVisibilityProvider>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <FloatingTabBar {...props} tabs={tabs} />}
      >
        {TABS.map(({ name, title }) => (
          <Tabs.Screen key={name} name={name} options={{ title }} />
        ))}
        <Tabs.Screen name="characters" options={{ href: null }} />
      </Tabs>
    </TabBarVisibilityProvider>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
