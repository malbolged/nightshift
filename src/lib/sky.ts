import { useSyncExternalStore } from 'react';

// How far the night has gone: 0 is midnight, 1 is sunrise. The war room moves
// it as the crew works; every other page keeps it at deep night.
let phase = 0;
const listeners = new Set<() => void>();

export function setSkyPhase(next: number) {
  const clamped = Math.max(0, Math.min(1, next));
  if (clamped === phase) return;
  phase = clamped;
  listeners.forEach((l) => l());
}

export function useSkyPhase() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => phase,
  );
}

// Animation pause switch, remembered across visits.
const MOTION_KEY = 'nightshift.motion';
export function initMotionPref() {
  if (localStorage.getItem(MOTION_KEY) === 'off') document.documentElement.classList.add('motion-off');
}
export function toggleMotion(): boolean {
  const off = document.documentElement.classList.toggle('motion-off');
  localStorage.setItem(MOTION_KEY, off ? 'off' : 'on');
  return !off;
}
export function motionOn(): boolean {
  return !document.documentElement.classList.contains('motion-off');
}
