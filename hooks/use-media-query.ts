'use client';

import { useEffect, useState } from 'react';

/**
 * Whether a media query matches, or null before the page has mounted (server HTML and the first
 * client render must agree, so they cannot know the screen size). Used to draw only the variant that
 * is on screen instead of a phone copy and a desktop copy with one hidden by CSS.
 */
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return matches;
}
