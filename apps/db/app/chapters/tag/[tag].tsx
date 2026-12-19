import { useLocalSearchParams } from 'expo-router';
import { ChapterTagScreen } from '@manhwa/ui/screens/chapters/ChapterTagScreen';

export default function ChapterTagRoute() {
  const { tag } = useLocalSearchParams<{ tag: string }>();
  return <ChapterTagScreen tag={tag ?? ''} />;
}
