import { Authenticated, AuthLoading, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos-inc/authkit-react';
import { go, useRoute } from './lib/route';
import { Landing } from './components/Landing';
import { Dashboard } from './components/Dashboard';
import { WarRoom } from './components/WarRoom';
import { Settings } from './components/Settings';
import type { Id } from '../convex/_generated/dataModel';

export default function App() {
  const route = useRoute();
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6">
        {route.name === 'shift' ? (
          // Demo shifts are viewable without signing in.
          <WarRoom shiftId={route.id as Id<'shifts'>} />
        ) : (
          <>
            <AuthLoading>
              <p className="mt-24 text-center text-white/50">Waking the crew…</p>
            </AuthLoading>
            <Unauthenticated>
              <Landing />
            </Unauthenticated>
            <Authenticated>{route.name === 'settings' ? <Settings /> : <Dashboard />}</Authenticated>
          </>
        )}
      </main>
      <footer className="border-t border-line/60 py-6 text-center text-xs text-white/40">
        Nightshift · built for Build Break on Convex, WorkOS, AssemblyAI, Mastra, Firecrawl, Daytona, Anchor Browser and
        Sentry
      </footer>
    </div>
  );
}

function Header() {
  const { user, signIn, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-night/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button onClick={() => go('/')} className="flex items-center gap-2 font-semibold tracking-tight">
          <Moon />
          <span>Nightshift</span>
        </button>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <button className="btn-ghost" onClick={() => go('/')}>
                Shifts
              </button>
              <button className="btn-ghost" onClick={() => go('/settings')}>
                Keys
              </button>
              <button className="btn-ghost" onClick={() => signOut()}>
                Sign out
              </button>
            </>
          ) : (
            <button className="btn-primary" onClick={() => void signIn()}>
              Sign in
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Moon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M40 8a24 24 0 1 0 16 42A26 26 0 0 1 40 8z" fill="#f5e6b8" />
      <circle cx="18" cy="16" r="2.5" fill="#8b7cff" className="twinkle" />
      <circle cx="10" cy="34" r="1.8" fill="#8b7cff" className="twinkle" style={{ animationDelay: '0.5s' }} />
    </svg>
  );
}
