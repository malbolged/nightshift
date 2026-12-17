import { useState } from 'react';
import { Authenticated, AuthLoading, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos-inc/authkit-react';
import { go, useRoute } from './lib/route';
import { motionOn, toggleMotion } from './lib/sky';
import { Landing } from './components/Landing';
import { Dashboard } from './components/Dashboard';
import { WarRoom } from './components/WarRoom';
import { Settings } from './components/Settings';
import { Sky } from './components/Sky';
import { Logo, Mascot } from './components/Crew';
import type { Id } from '../convex/_generated/dataModel';
import { lazy, Suspense } from 'react';

const Kit = import.meta.env.DEV ? lazy(() => import('./components/Kit').then((m) => ({ default: m.Kit }))) : null;

export default function App() {
  const route = useRoute();
  return (
    <div className="relative min-h-screen">
      <Sky />
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 pb-40 pt-6 sm:px-6">
        {route.name === 'kit' && Kit ? (
          <Suspense fallback={null}>
            <Kit />
          </Suspense>
        ) : route.name === 'shift' ? (
          // Demo shifts are viewable without signing in.
          <WarRoom shiftId={route.id as Id<'shifts'>} />
        ) : (
          <>
            <AuthLoading>
              <div className="mt-24 flex flex-col items-center gap-3 text-white/60">
                <Mascot who="scout" size={90} active />
                <p className="font-pixel text-xs uppercase">Waking the crew…</p>
              </div>
            </AuthLoading>
            <Unauthenticated>
              <Landing />
            </Unauthenticated>
            <Authenticated>{route.name === 'settings' ? <Settings /> : <Dashboard />}</Authenticated>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Header() {
  const { user, signIn, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
      <div
        className="mx-auto flex h-16 max-w-6xl items-center justify-between rounded-[20px] border-[3px] border-black bg-night/90 px-3 backdrop-blur sm:px-4"
        style={{ boxShadow: '5px 5px 0 0 #000' }}
      >
        <button onClick={() => go('/')} className="wobble-hover flex items-center gap-2.5" aria-label="Nightshift home">
          <Logo size={34} />
          <span className="font-display text-xl font-black tracking-tight">
            Night<span className="text-amber">shift</span>
          </span>
        </button>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <button className="btn-ghost px-3 py-1.5" onClick={() => go('/')}>
                Deck
              </button>
              <button className="btn-ghost px-3 py-1.5" onClick={() => go('/settings')}>
                Keys
              </button>
              <button className="btn-ghost px-3 py-1.5" onClick={() => signOut()} aria-label="Clock out">
                <span className="sm:hidden">⏻</span>
                <span className="hidden sm:inline">Clock out</span>
              </button>
            </>
          ) : (
            <button className="btn btn-pink px-4 py-2" onClick={() => void signIn()}>
              Clock in
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const [on, setOn] = useState(motionOn);
  return (
    <footer className="relative z-10 mx-auto max-w-6xl px-4 pb-8 text-center sm:px-6">
      <div className="flex flex-col items-center gap-3 rounded-[20px] border-[3px] border-black bg-night/85 px-4 py-4 text-xs text-white/60 sm:flex-row sm:justify-between">
        <p>
          Nightshift · made for <span className="text-amber">Build Break</span> with Convex, WorkOS, AssemblyAI, Mastra, Firecrawl, Daytona,
          Anchor Browser and Sentry
        </p>
        <button className="btn-ghost shrink-0 px-3 py-1 text-xs" onClick={() => setOn(toggleMotion())} aria-pressed={!on}>
          {on ? '❚❚ Pause the sky' : '▶ Play the sky'}
        </button>
      </div>
    </footer>
  );
}
