# Nightshift

**Pitch it tonight. Wake up to a startup.**

Leave a voice note about your idea. While you sleep, a crew of agents does five things:
- researches competitors
- builds a landing page
- checks the page in a sandbox
- sends a real browser to join the waitlist
- writes your morning briefing

Built for [Build Break](https://buildbreak.sh).

## The crew

| Step | What happens | Partner |
|---|---|---|
| Pitch | Voice note to text | AssemblyAI |
| Scout | Web search for competitors, then a brief | Firecrawl, Mastra |
| Builder | Single-file landing page, checked in a sandbox | Mastra, Daytona |
| Tester | A cloud browser joins the waitlist and takes a screenshot | Anchor Browser |
| Briefing | The morning memo | Mastra |

Around the crew:
- **Convex** runs everything: realtime war room, chained scheduled actions, file storage, and HTTP routes that serve each generated site and its waitlist.
- **WorkOS AuthKit** handles sign-in.
- **Sentry** watches the browser.

## The game

Every finished night mints an idea card. Rarity, from Common to Legendary, comes from what the crew proved: competitors found, sandbox checks passed and a real browser signup. Cards earn XP toward ten ranks, from Sleepwalker to Nocturnal Legend.

- **Moon chain:** any pitch on a night lights that night's moon. Seven nights in a row earns a Night Off pass (up to 2) that covers one missed night.
- **Tonight's Dare:** one idea prompt a night, the same for everyone, worth +30 XP.
- **Badges:** 12 to collect, such as Clean Build (8/8 checks) and Real Human (a stranger joins your waitlist, +25 XP each time).
- **Crew fuel:** the free crew's 3 shifts a day, shown as batteries that refill 24 hours after use.

Progress lives in the `profiles` table and is granted once, when a shift finishes (`convex/game.ts`). The scoring rules are plain TypeScript shared by the backend and the app (`convex/lib/game.ts`).

## Bring your own keys

The free crew uses shared keys on the Gemini API free tier, capped at 3 shifts per user per day. Each Gemini model has its own daily quota, so the crew moves down a list of Gemini models, then to OpenRouter's free models. Under **Keys**, each user can add their own LLM key (Gemini, Anthropic, OpenAI or OpenRouter) and their own partner keys.

- Keys are checked with one read-only call.
- Keys are encrypted with AES-GCM using `KEY_ENCRYPTION_SECRET`.
- Only the last 4 characters are ever sent back to the browser.

## Run it locally

```sh
npm install
npx convex dev          # first run: log in, create the deployment, set up AuthKit
npx vite                # in a second terminal
```

Convex environment variables (`npx convex env set NAME value`):

| Name | Purpose |
|---|---|
| `KEY_ENCRYPTION_SECRET` | 32 random bytes, base64. Encrypts user keys. |
| `GEMINI_API_KEY` | Free crew LLM |
| `OPENROUTER_API_KEY` | Free crew fallback once Gemini quota is gone (optional) |
| `ASSEMBLYAI_API_KEY`, `FIRECRAWL_API_KEY`, `DAYTONA_API_KEY`, `ANCHORBROWSER_API_KEY` | Free crew partner keys (optional, each step is skipped without one) |
| `WORKOS_CLIENT_ID`, `WORKOS_API_KEY` | Set by Convex when it provisions AuthKit |

Frontend `.env.local`: `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_WORKOS_CLIENT_ID`, `VITE_WORKOS_REDIRECT_URI`, `VITE_SENTRY_DSN`.

## Build log

See [`hackathon.md`](./hackathon.md).
