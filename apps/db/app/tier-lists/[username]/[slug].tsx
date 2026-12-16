import { useLocalSearchParams } from 'expo-router';
import { TierListDetailScreen } from '@manhwa/ui/screens/tierLists/TierListDetailScreen';

export default function TierListDetailRoute() {
  const { username, slug } = useLocalSearchParams<{ username: string; slug: string }>();
  return <TierListDetailScreen username={username ?? ''} slug={slug ?? ''} />;
}
