import { useLocalSearchParams } from 'expo-router';
import { SeriesDetailScreen } from '@/ui/screens/series/SeriesDetailScreen';

/**
 * Series details inside the reader app, used when the info app is not
 * installed.
 */
export default function SeriesInfoRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <SeriesDetailScreen slug={slug ?? ''} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@/ui/components/feedback/RouteErrorBoundary';
