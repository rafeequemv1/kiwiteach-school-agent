import { type RefObject, useCallback, useEffect, useState } from 'react';

function useMedia(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/**
 * Steps through the scenes while the preview is on screen and the tab is
 * visible. Reduced motion keeps the first scene still; picking a tab stops
 * the loop on that scene (play starts it again).
 */
export function useHeroAutoplay(root: RefObject<HTMLElement | null>, count: number, ms: number) {
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const playing = !reduced && !stopped && inView && visible;

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      setIndex((i) => (i + 1) % count);
      setMoved(true);
    }, ms);
    return () => window.clearTimeout(id);
  }, [playing, index, count, ms]);

  const pick = useCallback((next: number) => {
    setIndex(next);
    setMoved(true);
    setStopped(true);
  }, []);

  return {
    index,
    pick,
    reduced,
    playing,
    /** A scene has followed the first one, so scenes now animate in. */
    moved,
    /** The loop is on (it may still wait for the preview to scroll into view). */
    running: !reduced && !stopped,
    toggle: () => setStopped((s) => !s),
  };
}
