import * as Sentry from '@sentry/react';

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const site = import.meta.env.VITE_CONVEX_SITE_URL as string | undefined;

if (dsn) {
  Sentry.init({
    dsn,
    // Route events through our Convex HTTP action so ad blockers don't drop them.
    tunnel: site ? `${site}/sentry-tunnel` : undefined,
    environment: import.meta.env.MODE,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
    ],
    tracesSampleRate: 1.0,
    // Convex talks over a WebSocket, and upload URLs reject extra headers, so only trace same-origin requests.
    tracePropagationTargets: ['localhost'],
  });
}

export { Sentry };
