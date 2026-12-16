import { useLocalSearchParams } from 'expo-router';

import { ChapterReaderScreen } from '@manhwa/ui/screens/reader/ChapterReaderScreen';

export default function ChapterReadRoute() {
  const { slug, chapter, playlist } = useLocalSearchParams<{
    slug: string;
    chapter: string;
    playlist?: string;
  }>();

  const resolvedPlaylist =
    playlist === 'bookmarks' || playlist === 'favorites' ? playlist : undefined;

  return (
    <ChapterReaderScreen
      slug={slug ?? ''}
      chapter={chapter ?? '1'}
      playlist={resolvedPlaylist}
    />
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
