import { Sentry } from './instrument';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthKitProvider, useAuth } from '@workos-inc/authkit-react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithAuthKit } from './ConvexProviderWithAuthKit';
import './index.css';
import App from './App.tsx';

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);

createRoot(document.getElementById('root')!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => (
        <div className="mx-auto mt-24 max-w-lg rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center">
          <p className="text-lg font-semibold">The night crew tripped over something.</p>
          <p className="mt-2 text-sm opacity-70">{String((error as Error)?.message ?? error)}</p>
          <button className="btn-primary mt-6" onClick={resetError}>
            Try again
          </button>
        </div>
      )}
    >
      <AuthKitProvider
        clientId={import.meta.env.VITE_WORKOS_CLIENT_ID}
        redirectUri={import.meta.env.VITE_WORKOS_REDIRECT_URI || `${window.location.origin}/callback`}
        // Drop the /callback path once sign-in completes; routes live in the hash.
        onRedirectCallback={() => window.history.replaceState(null, '', `/${window.location.hash}`)}
      >
        <ConvexProviderWithAuthKit client={convex} useAuth={useAuth}>
          <App />
        </ConvexProviderWithAuthKit>
      </AuthKitProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
