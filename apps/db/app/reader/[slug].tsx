import { useLocalSearchParams } from 'expo-router';
import { ReaderScreen } from '@manhwa/ui/screens/reader/ReaderScreen';

export default function ReaderRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ReaderScreen slug={slug ?? ''} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
