import { useLocalSearchParams } from 'expo-router';
import { FollowsScreen } from '@manhwa/ui/screens/follows/FollowsScreen';

export default function FollowsRoute() {
  const { uid, mode } = useLocalSearchParams<{ uid: string; mode?: string }>();
  return <FollowsScreen uid={uid ?? ''} initialMode={mode === 'following' ? 'following' : 'followers'} />;
}
