import { Image } from 'expo-image';
import type { StyleProp, ImageStyle } from 'react-native';

import { WAIFU_IMAGE_HEADERS, waifuImageUrl } from '@manhwa/logic/waifudb';

interface WaifuImageProps {
  /** Path from the WaifuDB index, e.g. "Toon/Name.webp". */
  path: string;
  /** Requested width from the site's image route (thumbnails 384, full 1080). */
  width?: number;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain';
}

/**
 * WaifuDB artwork. The site's image route rejects requests without a referer,
 * so the headers travel with every image.
 */
export function WaifuImage({ path, width = 384, style, contentFit = 'cover' }: WaifuImageProps) {
  return (
    <Image
      source={{ uri: waifuImageUrl(path, width), headers: WAIFU_IMAGE_HEADERS }}
      style={style}
      contentFit={contentFit}
      cachePolicy="disk"
      transition={160}
      accessibilityIgnoresInvertColors
    />
  );
}
