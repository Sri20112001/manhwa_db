import { IS_GALLERY_APP, IS_READER_APP } from '@/shared/constants/variant';
import { DiscoverScreen } from '@/ui/screens/discover/DiscoverScreen';
import { GalleryScreen } from '@/ui/screens/gallery/GalleryScreen';
import { ReaderHomeScreen } from '@/ui/screens/readerHome/ReaderHomeScreen';

export default function DiscoverRoute() {
  if (IS_READER_APP) return <ReaderHomeScreen />;
  // The gallery app is just the series gallery, full screen.
  if (IS_GALLERY_APP) return <GalleryScreen />;
  return <DiscoverScreen />;
}
