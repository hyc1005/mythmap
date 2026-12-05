import { useEffect, useState } from 'react';

export { CHAPTER_TRANSITION_MS } from './map-timing';

const motionKey = 'shanhai-simple-motion';

export function simpleMotionEnabled() {
  try { return localStorage.getItem(motionKey) === '1'; } catch { return false; }
}

export function useSimpleMotion() {
  const [simple, setSimple] = useState(simpleMotionEnabled);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-simple-motion', simple);
    window.dispatchEvent(new Event('shanhai:motion'));
  }, [simple]);
  return [simple, value => {
    try { localStorage.setItem(motionKey, value ? '1' : '0'); } catch {}
    setSimple(value);
  }];
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches || simpleMotionEnabled());
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(query.matches || document.documentElement.hasAttribute('data-simple-motion'));
    query.addEventListener('change', change);
    window.addEventListener('shanhai:motion', change);
    change();
    return () => {
      query.removeEventListener('change', change);
      window.removeEventListener('shanhai:motion', change);
    };
  }, []);
  return reduced;
}

export function ChapterNotice({ change, title }) {
  return <div key={`${change}-${title}`} className={`chapter-transition-veil ${change ? 'is-visible' : ''}`} role="status" aria-live="polite">{Boolean(change) && <span>{title}</span>}</div>;
}
