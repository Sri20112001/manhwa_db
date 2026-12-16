import { useLocalSearchParams } from 'expo-router';

import { LocalReaderScreen } from '@manhwa/ui/screens/local/LocalReaderScreen';

export default function LocalReaderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LocalReaderScreen id={id ?? ''} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
