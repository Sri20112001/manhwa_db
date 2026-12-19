import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AUTO_SCROLL_SPEEDS, type AutoScrollSpeed } from '@manhwa/logic/store/readerPrefs.slice';

interface Scrollable {
  scrollToOffset(params: { offset: number; animated?: boolean }): void;
}

interface AutoScrollOptions {
  listRef: RefObject<Scrollable | null>;
  /** The reader's live vertical offset; kept in sync while auto-scrolling. */
  scrollY: RefObject<number>;
  speed: AutoScrollSpeed;
  /** Largest offset worth scrolling to (end of the last page). */
  maxOffset: number;
  /** Auto-scroll only runs in webtoon mode. */
  available: boolean;
}

/**
 * Smooth hands-free scrolling for the webtoon reader. Returns the running state plus controls;
 * the reader pauses it when the person drags, taps or reaches the end.
 */
export function useAutoScroll({ listRef, scrollY, speed, maxOffset, available }: AutoScrollOptions) {
  const [running, setRunning] = useState(false);
  const maxRef = useRef(maxOffset);
  useEffect(() => {
    maxRef.current = maxOffset;
  }, [maxOffset]);

  const active = running && available;

  useEffect(() => {
    if (!active) return;
    const pointsPerSecond = AUTO_SCROLL_SPEEDS[speed];
    let offset = scrollY.current ?? 0;
    let last: number | null = null;
    let frame = 0;
    const step = (time: number) => {
      if (last !== null) {
        offset += (pointsPerSecond * (time - last)) / 1000;
        if (offset >= maxRef.current) {
          offset = maxRef.current;
          listRef.current?.scrollToOffset({ offset, animated: false });
          setRunning(false);
          return;
        }
        listRef.current?.scrollToOffset({ offset, animated: false });
        scrollY.current = offset;
      }
      last = time;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [active, listRef, scrollY, speed]);

  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => setRunning((prev) => !prev), []);

  return { autoScrolling: active, pauseAutoScroll: pause, toggleAutoScroll: toggle };
}
