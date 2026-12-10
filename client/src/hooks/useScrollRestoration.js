import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { routeScrollCache } from '../store/uiStore.js';

/**
 * Remembers scroll position per route (solving Spotify's Back-button state loss).
 * Pass the scrollable container ref.
 */
export function useScrollRestoration(scrollRef) {
  const { pathname, search } = useLocation();
  const key = `${pathname}${search}`;

  useEffect(() => {
    const el = scrollRef?.current;
    if (!el) return;
    const saved = routeScrollCache.get(key);
    if (typeof saved === 'number') {
      requestAnimationFrame(() => {
        el.scrollTop = saved;
      });
    } else {
      el.scrollTop = 0;
    }

    const onScroll = () => {
      routeScrollCache.set(key, el.scrollTop);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [key, scrollRef]);
}
