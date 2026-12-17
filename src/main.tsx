import { Sentry } from './instrument';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthKitProvider, useAuth } from '@workos-inc/authkit-react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithAuthKit } from './ConvexProviderWithAuthKit';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/silkscreen';
import '@fontsource/vt323';
import './index.css';
import { MotionConfig } from 'motion/react';
import { initMotionPref } from './lib/sky';
import App from './App.tsx';

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);
initMotionPref();

createRoot(document.getElementById('root')!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => (
        <div className="sticker sh-pink mx-auto mt-24 max-w-lg text-center">
          <p className="text-lg font-semibold">The night crew tripped over something.</p>
          <p className="mt-2 text-sm text-night/70">{String((error as Error)?.message ?? error)}</p>
          <button className="btn-primary mt-6" onClick={resetError}>
            Try again
          </button>
        </div>
      )}
    >
      <AuthKitProvider
        clientId={import.meta.env.VITE_WORKOS_CLIENT_ID}
        // No custom auth domain yet, so the WorkOS refresh cookie would be third-party and
        // blocked; keep the session in localStorage so a reload doesn't sign you out.
        devMode
        redirectUri={import.meta.env.VITE_WORKOS_REDIRECT_URI || `${window.location.origin}/callback`}
        // Drop the /callback path once sign-in completes; routes live in the hash.
        onRedirectCallback={() => window.history.replaceState(null, '', `/${window.location.hash}`)}
      >
        <ConvexProviderWithAuthKit client={convex} useAuth={useAuth}>
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </ConvexProviderWithAuthKit>
      </AuthKitProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
