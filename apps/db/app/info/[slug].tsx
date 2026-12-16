import { useLocalSearchParams } from 'expo-router';
import { SeriesDetailScreen } from '@manhwa/ui/screens/series/SeriesDetailScreen';

/**
 * Series details inside the reader app, used when the info app is not
 * installed.
 */
export default function SeriesInfoRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <SeriesDetailScreen slug={slug ?? ''} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
