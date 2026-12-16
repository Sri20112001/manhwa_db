import { useEffect, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';

import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface PageScrubberProps {
  /** Zero-based current page. */
  page: number;
  total: number;
  /** Called with the page under the finger while dragging, and on release. */
  onSeek: (page: number) => void;
}

const THUMB = 18;

/** A one-value slider for jumping through a chapter's pages. */
export function PageScrubber({ page, total, onSeek }: PageScrubberProps) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);
  const [dragPage, setDragPage] = useState<number | null>(null);
  const state = useRef({ width: 0, total, onSeek, startX: 0 });

  useEffect(() => {
    state.current.total = total;
    state.current.onSeek = onSeek;
  }, [total, onSeek]);

  const pageAt = (x: number) => {
    const { width: w, total: t } = state.current;
    if (w <= 0 || t <= 1) return 0;
    return Math.max(0, Math.min(t - 1, Math.round((x / w) * (t - 1))));
  };

  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => {
        state.current.startX = event.nativeEvent.locationX;
        const next = pageAt(state.current.startX);
        setDragPage(next);
      },
      onPanResponderMove: (_event, gesture) => {
        const next = pageAt(state.current.startX + gesture.dx);
        setDragPage(next);
        state.current.onSeek(next);
      },
      onPanResponderRelease: (_event, gesture) => {
        const next = pageAt(state.current.startX + gesture.dx);
        setDragPage(null);
        state.current.onSeek(next);
      },
      onPanResponderTerminate: () => setDragPage(null),
    }),
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    state.current.width = w;
    setWidth(w);
  };

  const shown = dragPage ?? page;
  const ratio = total > 1 ? shown / (total - 1) : 0;
  const x = ratio * width;

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="Page"
      accessibilityValue={{ min: 1, max: Math.max(1, total), now: shown + 1 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onSeek(Math.min(total - 1, page + 1));
        if (event.nativeEvent.actionName === 'decrement') onSeek(Math.max(0, page - 1));
      }}
      className="h-8 flex-1 justify-center"
      onLayout={onLayout}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" className="h-1 w-full rounded-pill bg-elevated" />
      <View
        pointerEvents="none"
        className="absolute h-1 rounded-pill bg-primary"
        style={{ left: 0, width: x }}
      />
      <View
        pointerEvents="none"
        className="absolute rounded-full border-2 bg-background"
        style={{
          left: Math.max(0, Math.min(width - THUMB, x - THUMB / 2)),
          width: THUMB,
          height: THUMB,
          borderColor: colors.primary,
        }}
      />
    </View>
  );
}
