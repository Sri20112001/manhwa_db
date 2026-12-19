import { Redirect, useLocalSearchParams } from 'expo-router';

import { isDiscoverFeed } from '@manhwa/logic/hooks/useDiscover';
import { DiscoverFeedScreen } from '@manhwa/ui/screens/discover/DiscoverFeedScreen';

export default function DiscoverFeedRoute() {
  const { feed } = useLocalSearchParams<{ feed: string }>();
  if (!feed || !isDiscoverFeed(feed)) return <Redirect href="/(tabs)/browse" />;
  return <DiscoverFeedScreen feed={feed} />;
}
