import { useLocalSearchParams } from 'expo-router';
import { ChapterDetailScreen } from '@manhwa/ui/screens/chapters/ChapterDetailScreen';

export default function ChapterDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChapterDetailScreen id={Number(id) || 0} />;
}
