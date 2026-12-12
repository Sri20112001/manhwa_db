import { IS_READER_APP } from '@/shared/constants/variant';
import { DiscoverScreen } from '@/ui/screens/discover/DiscoverScreen';
import { ReaderHomeScreen } from '@/ui/screens/readerHome/ReaderHomeScreen';

export default function DiscoverRoute() {
  return IS_READER_APP ? <ReaderHomeScreen /> : <DiscoverScreen />;
}
