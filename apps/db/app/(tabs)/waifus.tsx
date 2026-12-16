import { WaifuBrowseScreen } from '@manhwa/ui/screens/waifu/WaifuBrowseScreen';

export default function WaifuBrowseRoute() {
  return <WaifuBrowseScreen embedded />;
}

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';
