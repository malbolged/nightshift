import { useEffect, useState } from 'react';

export type Route = { name: 'home' } | { name: 'settings' } | { name: 'kit' } | { name: 'shift'; id: string };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'settings') return { name: 'settings' };
  if (parts[0] === 'kit' && import.meta.env.DEV) return { name: 'kit' };
  if (parts[0] === 'shift' && parts[1]) return { name: 'shift', id: parts[1] };
  return { name: 'home' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path: string) {
  window.location.hash = path;
  window.scrollTo({ top: 0 });
}

export const SITE_URL = (import.meta.env.VITE_CONVEX_SITE_URL as string | undefined) ?? '';

export const STEPS = [
  { key: 'pitch', label: 'Pitch', who: 'AssemblyAI', blurb: 'Voice note to text' },
  { key: 'scout', label: 'Scout', who: 'Firecrawl + Mastra', blurb: 'Competitor research and brief' },
  { key: 'builder', label: 'Builder', who: 'Mastra + Daytona', blurb: 'Landing page, checked in a sandbox' },
  { key: 'tester', label: 'Tester', who: 'Anchor Browser', blurb: 'A real browser joins the waitlist' },
  { key: 'briefing', label: 'Briefing', who: 'Mastra', blurb: 'Your morning memo' },
] as const;

export function ago(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}
