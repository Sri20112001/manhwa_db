import { useLocalSearchParams } from 'expo-router';

import { ChapterReaderScreen } from '@manhwa/ui/screens/reader/ChapterReaderScreen';

export default function ChapterReadRoute() {
  const { slug, chapter, playlist, page } = useLocalSearchParams<{
    slug: string;
    chapter: string;
    playlist?: string;
    page?: string;
  }>();

  const resolvedPlaylist =
    playlist === 'bookmarks' || playlist === 'favorites' ? playlist : undefined;
  const parsedPage = page !== undefined ? Number(page) : NaN;
  const initialPage = Number.isFinite(parsedPage) && parsedPage >= 0 ? Math.floor(parsedPage) : undefined;

  return (
    <ChapterReaderScreen
      slug={slug ?? ''}
      chapter={chapter ?? '1'}
      playlist={resolvedPlaylist}
      initialPage={initialPage}
    />
  );
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
