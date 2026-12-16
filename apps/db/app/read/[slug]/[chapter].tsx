import { useLocalSearchParams } from 'expo-router';

import { ChapterReaderScreen } from '@manhwa/ui/screens/reader/ChapterReaderScreen';

export default function ChapterReadRoute() {
  const { slug, chapter } = useLocalSearchParams<{ slug: string; chapter: string }>();

  return <ChapterReaderScreen slug={slug ?? ''} chapter={chapter ?? '1'} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
