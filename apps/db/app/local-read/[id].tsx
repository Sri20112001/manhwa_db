import { useLocalSearchParams } from 'expo-router';

import { LocalReaderScreen } from '@manhwa/ui/screens/local/LocalReaderScreen';

export default function LocalReaderRoute() {
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const parsedPage = page !== undefined ? Number(page) : NaN;
  const initialPage =
    Number.isFinite(parsedPage) && parsedPage >= 0 ? Math.floor(parsedPage) : undefined;
  return <LocalReaderScreen id={id ?? ''} initialPage={initialPage} />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
