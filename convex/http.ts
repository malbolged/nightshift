import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';

const http = httpRouter();

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function idFromPath(url: string, prefix: string): string {
  return new URL(url).pathname.slice(prefix.length).split('/')[0] ?? '';
}

// Every generated startup site is served from the Convex deployment:
//   https://<deployment>.convex.site/s/<shiftId>
http.route({
  pathPrefix: '/s/',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const id = idFromPath(request.url, '/s/');
    let site: { siteId: Id<'_storage'> } | null = null;
    try {
      site = await ctx.runQuery(internal.shifts.siteFor, { shiftId: id as Id<'shifts'> });
    } catch {
      site = null;
    }
    const blob = site ? await ctx.storage.get(site.siteId) : null;
    if (!blob) return new Response('This startup is still being built. Check back after the night shift.', { status: 404 });
    return new Response(blob, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  }),
});

// Waitlist form target for generated sites.
http.route({
  pathPrefix: '/w/',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const id = idFromPath(request.url, '/w/');
    let email = '';
    const type = request.headers.get('content-type') ?? '';
    try {
      if (type.includes('application/json')) email = String((await request.json()).email ?? '');
      else email = String((await request.formData()).get('email') ?? '');
    } catch {
      email = '';
    }
    email = email.trim().toLowerCase();
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/.test(email)) {
      return new Response(JSON.stringify({ ok: false, error: 'Enter a valid email.' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    let ok = false;
    try {
      ok = await ctx.runMutation(internal.shifts.joinWaitlist, {
        shiftId: id as Id<'shifts'>,
        email,
        source: email.endsWith('@nightshift.test') ? 'tester' : 'visitor',
      });
    } catch {
      ok = false;
    }
    return new Response(JSON.stringify({ ok }), {
      status: ok ? 200 : 404,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }),
});

http.route({
  pathPrefix: '/w/',
  method: 'OPTIONS',
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

// Sentry tunnel: the browser posts envelopes here instead of *.ingest.sentry.io,
// so ad blockers don't drop them. Only our own project's envelopes are forwarded.
http.route({
  path: '/sentry-tunnel',
  method: 'POST',
  handler: httpAction(async (_ctx, request) => {
    const ours = process.env.SENTRY_DSN ? new URL(process.env.SENTRY_DSN) : null;
    if (!ours) return new Response('Sentry is not configured', { status: 503, headers: cors });
    const envelope = await request.text();
    if (envelope.length > 1_000_000) return new Response('Too large', { status: 413, headers: cors });
    let dsn: URL;
    try {
      dsn = new URL(JSON.parse(envelope.split('\n')[0]).dsn);
    } catch {
      return new Response('Bad envelope', { status: 400, headers: cors });
    }
    const projectId = dsn.pathname.replace(/^\//, '');
    if (dsn.hostname !== ours.hostname || projectId !== ours.pathname.replace(/^\//, '')) {
      return new Response('Unknown project', { status: 403, headers: cors });
    }
    const res = await fetch(`https://${ours.hostname}/api/${projectId}/envelope/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: envelope,
    });
    return new Response(null, { status: res.status, headers: cors });
  }),
});

http.route({
  path: '/sentry-tunnel',
  method: 'OPTIONS',
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

export default http;
