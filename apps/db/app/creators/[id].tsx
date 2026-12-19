import { useLocalSearchParams } from 'expo-router';
import { CreatorDetailScreen } from '@manhwa/ui/screens/creators/CreatorDetailScreen';

export default function CreatorDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CreatorDetailScreen id={Number(id) || 0} />;
}
