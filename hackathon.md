# Hackathon log

- **Project:** Nightshift
- **Event:** Build Break
- **What it does:** An overnight AI crew that turns a voice note about a startup idea into competitor research, a tested landing page with a live waitlist, and a morning briefing.
- **Live app:** https://nightshift-kappa.vercel.app
- **Repo:** https://github.com/malbolged/nightshift
- **Frontend:** Vercel
- **Convex deployment:** https://capable-stork-402.convex.cloud
- **Components:** none
- **Partner stack:** convex, workos, firecrawl, daytona, mastra, assemblyai, sentry, anchorbrowser
- **Convex features:** schema, indexes, queries, mutations, actions, HTTP actions, scheduled functions, file storage, realtime queries
- **Auth:** WorkOS
- **AI models:** gemini-4-hydrogen with gemini-3.6-flash, gemini-3.5-flash, gemini-3.8-flash and gemini-3.5-flash-lite as fallbacks, then OpenRouter free models (openrouter/free, nemotron-3-ultra) (default crew); user-supplied Anthropic, OpenAI or OpenRouter models via bring-your-own keys
- **Started:** 2026-12-16T20:50:52Z
- **Last updated:** 2026-12-17T07:29:12Z

## Partner evidence

- **Convex:** realtime war room, shift pipeline as chained scheduled actions, generated sites and waitlist served from HTTP actions, audio and pages in file storage (`convex/schema.ts`, `convex/shifts.ts`, `convex/pipeline.ts`, `convex/http.ts`)
- **WorkOS:** AuthKit sign-in, with Convex validating WorkOS JWTs; each deploy sets the AuthKit redirect, homepage and CORS origin (`convex/auth.config.ts`, `convex.json`, `src/main.tsx`)
- **Firecrawl:** Scout searches the web for competitors and reads their pages as markdown (`convex/crew.ts`)
- **Daytona:** Builder checks every generated page in a throwaway sandbox (`convex/crew.ts`)
- **Mastra:** Scout, Builder and Herald are Mastra agents on a pluggable model (`convex/crew.ts`)
- **AssemblyAI:** transcribes the founder's voice pitch (`convex/crew.ts`, `src/components/Dashboard.tsx`)
- **Sentry:** browser error capture and React error handlers, sent through a Convex HTTP tunnel so ad blockers don't drop events (`src/instrument.ts`, `src/main.tsx`, `convex/http.ts`)
- **Anchor Browser:** Tester opens a cloud browser, joins the waitlist and takes a screenshot; wired in, but the free plan currently answers "Insufficient credits balance" until credits are added (`convex/crew.ts`, `convex/pipeline.ts`)

## Log

### 2026-12-16 - working tree
Scaffolded a Convex + React + WorkOS AuthKit app and set up partner accounts. No Git history yet, so dates come from file modification times.

### 2026-12-16 - working tree
Built the night shift pipeline: voice or typed pitch, then Scout (Firecrawl search and a Mastra brief), Builder (Mastra writes a single-file landing page, Daytona checks it in a sandbox), Tester (Anchor Browser joins the waitlist) and Herald (morning briefing). Each step is its own Node action chained with `ctx.scheduler` and logs rows that the war room streams live (`convex/pipeline.ts`, `convex/crew.ts`, `convex/shifts.ts`).

### 2026-12-16 - working tree
Added bring-your-own keys: Gemini, Anthropic, OpenAI or OpenRouter for the crew, plus AssemblyAI, Firecrawl, Daytona and Anchor Browser keys. Keys are validated with one read-only call, encrypted with AES-GCM before storage, and only the last 4 characters reach the browser. Free shared keys are capped at 3 shifts a day per user (`convex/keys.ts`, `convex/lib/crypto.ts`, `src/components/Settings.tsx`).

### 2026-12-16 - working tree
Generated sites are served from `/s/<shift>` on the Convex HTTP domain with a waitlist endpoint at `/w/<shift>`. First full shift ran end to end on the dev deployment: 5 competitor pages read, page passed 8/8 sandbox checks, morning briefing written. Added the war room, landing page, and Sentry in the browser (`convex/http.ts`, `src/components/WarRoom.tsx`, `src/instrument.ts`).

### 2026-12-16 - working tree
Verified the remaining paths. A voice note now goes through AssemblyAI into a full shift. Bring-your-own keys are checked: a junk Gemini key is rejected, a real one runs the crew labeled "your key", and only the last 4 characters come back. The daily cap now applies whenever any shared partner key is used. Sentry events were blocked by the browser, so they now go through a `/sentry-tunnel` HTTP action, and the first error arrived in Sentry (`convex/http.ts`, `convex/shifts.ts`, `convex/keys.ts`, `src/instrument.ts`).

### 2026-12-17 - 8e91d40
First commit, published as the public repo `malbolged/nightshift`. It holds the v1 described above: the five-step crew, bring-your-own keys, the generated site and waitlist routes, the war room and the Sentry tunnel. Not deployed to production yet.

### 2026-12-17 - f70f60b
Deployed to production. Vercel runs `npx convex deploy` before the Vite build, so each deploy pushes the Convex functions and sets the WorkOS redirect, homepage and CORS origin for the live URL. The production deployment has its own WorkOS environment, partner keys and encryption secret. If no redirect URI is set, sign-in falls back to the page's own origin. A fresh demo shift (NudgeNote) ran end to end on production and passed 8/8 sandbox checks (`vercel.json`, `convex.json`, `src/main.tsx`).

### 2026-12-17 - 978547e
The Gemini free tier allows 20 requests a day per model, and a busy shift on production used them up. The crew now skips a model that is out of daily quota and moves to the next one, gives busy models two short retries, and caps each call so a step finishes inside the 10-minute action limit. A watchdog marks a step failed if its action dies anyway. A Gemini text-to-speech voice memo (PlotTwist) then ran end to end on production: AssemblyAI transcribed it, the crew fell back to gemini-3.6-flash, and the page passed 8/8 sandbox checks (`convex/crew.ts`, `convex/pipeline.ts`, `convex/shifts.ts`).

### 2026-12-17 - 536aeb2
Added a second fallback for the free crew. When every Gemini model is out of daily quota, Mastra calls OpenRouter's free models: `openrouter/free` first, then Nemotron Ultra and GLM. The war room label shows which provider ran. Users with their own key are unaffected (`convex/crew.ts`, `convex/pipeline.ts`).

### 2026-12-17 - working tree
Tested sign-in on the live site. WorkOS AuthKit redirected back to `/callback`, Convex accepted the token, and the signed-in dashboard, Keys page and a new typed shift all worked under a real WorkOS user. That shift (PupRoute) finished on gemini-3.6-flash and its page passed 8/8 sandbox checks. After sign-in the address bar kept the `/callback` path, so AuthKit's redirect callback now resets it to the app root (`src/main.tsx`).

### 2026-12-17 - working tree
Redesigned the app as a game. Five original crew mascots (a night radio, an owl, a raccoon, a bat and a rooster) work the war room; the sky moves from midnight to sunrise as steps finish, and a finished shift flips over into a collectible idea card with a rarity from Common to Legendary. A new `profiles` table holds XP, ranks, a nightly streak with Night Off passes, 12 badges and Tonight's Dare. Awards happen once, when a shift finishes, so they survive deleting a shift. Also fixed sign-in not surviving a reload on production by keeping the AuthKit session in localStorage until there's a custom auth domain, and made the model fallback bench a model for an hour when it is out of quota and for 10 minutes when it hangs (per key, in memory), after a timed-out call used up a Scout step's budget. Streak dates from the browser are accepted only within a day of the server date, and waitlist XP is capped at 10 visitors per shift. A test shift then ran end to end and minted a Rare card worth 120 XP (`convex/crew.ts`, `convex/game.ts`, `convex/lib/game.ts`, `convex/schema.ts`, `src/components/WarRoom.tsx`, `src/components/Dashboard.tsx`, `src/components/IdeaCard.tsx`, `src/main.tsx`).
