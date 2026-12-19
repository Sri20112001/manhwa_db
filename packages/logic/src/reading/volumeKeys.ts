import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

export type VolumeKeyDirection = 'up' | 'down';

interface ReaderKeysNativeModule {
  setCapturing(enabled: boolean): void;
  addListener(
    event: 'onVolumeKey',
    listener: (payload: { direction: VolumeKeyDirection }) => void,
  ): EventSubscription;
}

let cachedModule: ReaderKeysNativeModule | null | undefined;

function getReaderKeys(): ReaderKeysNativeModule | null {
  if (cachedModule !== undefined) return cachedModule;
  if (Platform.OS !== 'android') {
    cachedModule = null;
    return cachedModule;
  }
  try {
    cachedModule = requireOptionalNativeModule<ReaderKeysNativeModule>('ReaderKeys');
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

/** True when this build includes the native volume-key module (Android dev or release builds). */
export function volumeKeysSupported(): boolean {
  return getReaderKeys() !== null;
}

/**
 * While `enabled`, the hardware volume keys stop changing the volume and call `onKey` instead.
 * Capture is released when the reader closes or the setting is turned off.
 */
export function useVolumeKeys(enabled: boolean, onKey: (direction: VolumeKeyDirection) => void) {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  }, [onKey]);

  useEffect(() => {
    const native = getReaderKeys();
    if (!enabled || !native) return;
    const subscription = native.addListener('onVolumeKey', ({ direction }) => {
      handler.current(direction);
    });
    native.setCapturing(true);
    return () => {
      native.setCapturing(false);
      subscription.remove();
    };
  }, [enabled]);
}
