import { useLocalSearchParams } from 'expo-router';
import { IS_READER_APP } from '@/shared/constants/variant';
import { ReaderScreen } from '@/ui/screens/reader/ReaderScreen';
import { SeriesDetailScreen } from '@/ui/screens/series/SeriesDetailScreen';

export default function SeriesDetailRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  // The reader app opens a series straight to its chapter list.
  if (IS_READER_APP) return <ReaderScreen slug={slug ?? ''} />;
  return <SeriesDetailScreen slug={slug ?? ''} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@/ui/components/feedback/RouteErrorBoundary';
