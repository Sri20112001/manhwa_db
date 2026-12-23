import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_HEIGHT = 52;
const TAB_BAR_MARGIN = 10;

/** Above this offset the bar always shows. */
const TOP_ZONE = 24;
/** Movement needed before the bar reacts, so small finger shifts don't toggle it. */
const SCROLL_THRESHOLD = 10;

const VisibleContext = createContext(true);
const SetVisibleContext = createContext<((visible: boolean) => void) | null>(null);

/** Shares whether the floating tab bar is showing between the bar and the tab screens. */
export function TabBarVisibilityProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(true);
  return (
    <SetVisibleContext.Provider value={setVisible}>
      <VisibleContext.Provider value={visible}>{children}</VisibleContext.Provider>
    </SetVisibleContext.Provider>
  );
}

export function useTabBarVisible() {
  return useContext(VisibleContext);
}

export function useSetTabBarVisible() {
  return useContext(SetVisibleContext);
}

export function useTabBarOffset() {
  return Math.max(useSafeAreaInsets().bottom, TAB_BAR_MARGIN);
}

/**
 * Scroll props for a screen inside the tabs: hides the bar on the way down, shows it on the
 * way up. `bottomSpace` keeps the last row clear of the bar. Outside the tabs it does nothing.
 */
export function useTabBarScroll() {
  const setVisible = useContext(SetVisibleContext);
  const offset = useTabBarOffset();
  const anchor = useRef(0);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!setVisible) return;
      const y = event.nativeEvent.contentOffset.y;
      if (y <= TOP_ZONE) {
        setVisible(true);
        anchor.current = y;
      } else if (Math.abs(y - anchor.current) > SCROLL_THRESHOLD) {
        setVisible(y < anchor.current);
        anchor.current = y;
      }
    },
    [setVisible],
  );

  return useMemo(
    () => ({
      onScroll,
      bottomSpace: setVisible ? TAB_BAR_HEIGHT + offset + 12 : 0,
    }),
    [offset, onScroll, setVisible],
  );
}
