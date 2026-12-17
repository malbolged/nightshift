# Nightshift

**Record a voice note about your idea before bed. While you sleep, a crew of AI agents researches it, builds it, tests it and gets it ready to launch. In the morning you get a video briefing and reply by text with "ship it" or "make it darker".**

Built for [Build Break](https://buildbreak.sh) (Dec 14, 2026 to Jan 15, 2027). Each of the 16 partners has its own job in the pipeline, and no two partners do the same work.

## The shift

| Step | What happens | Partner |
|---|---|---|
| 0. Clock in | Founder signs in and opens their workspace | **WorkOS** AuthKit |
| 1. Pitch | Founder records a voice note in the browser; it is turned into text | **AssemblyAI** |
| 2. Remember | The crew loads what it knows about the founder (taste, past ideas, things they rejected) and saves new facts | **Supermemory** |
| 3. Orchestrate | One workflow runs the crew: Scout → Builder → Tester → Herald | **Mastra** |
| 4. Scout: competitors | Crawls competitor sites and pricing pages into clean markdown | **Firecrawl** |
| 5. Scout: market | Keyword volume, SERP data and competitor ads; also makes a logo image | **Treg** |
| 6. Builder | Writes the landing page and waitlist code, then builds and tests it in a throwaway sandbox | **Daytona** |
| 7. Host the preview | Gives each startup a long-lived Linux machine that serves its live preview | **Instabox** |
| 8. Tester: web | A cloud browser opens the preview, joins the waitlist like a real user and takes screenshots (live view shown in the war room) | **Anchor Browser** |
| 9. Tester: mobile | Checks the preview on real iOS and Android simulators | **Revyl** |
| 10. Briefing video | A talking-presenter video pitching the startup | **Hedra** |
| 11. Herald | When the founder approves: makes a GitHub repo, drafts launch posts, sends the morning digest to Slack or Gmail | **Composio** |
| 12. Wake-up text | Morning brief over iMessage; texted replies become tomorrow night's orders | **Photon** |
| War room | Live dashboard of every agent step, log line and screenshot, updating as it happens. A cron starts the shift. | **Convex** |
| Watchtower | Errors and traces for Nightshift, plus Sentry wired into every generated startup | **Sentry** |
| Build process | Nightshift itself is built with agent sessions recorded as checkpoints | **Entire** (build tooling) |

Any partner whose key is missing is skipped. The war room shows that step as "off shift" instead of failing.

## Models and keys

- **Default LLM:** the Gemini API free tier, using `gemini-4-hydrogen`, then other Gemini models, then OpenRouter free models (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`). Each user gets a daily quota through the Convex rate limiter. The AssemblyAI LLM Gateway is not covered by AssemblyAI's free credits, so it is not used on the free plan.
- **Bring your own keys:** a Settings page lets each user add their own keys.
  - LLM providers: Gemini, Anthropic, OpenAI, OpenRouter, or the AssemblyAI LLM Gateway.
  - Partner keys: Firecrawl, Anchor Browser, Daytona, and so on.
  - Keys are encrypted with AES-GCM in Convex using `KEY_ENCRYPTION_SECRET`, and only the last 4 characters are ever sent back to the browser.
  - A user's own key takes priority over the app's key for their shifts.
- **Nightshift Runner (optional, later week):** `npx nightshift-runner` runs on the user's own machine.
  - It runs the Builder step through the user's own unmodified `claude -p` or `codex exec`, signed in with their own subscription.
  - The app never sees or stores those credentials. It only queues jobs and receives the results.
  - The hosted app never offers a claude.ai or ChatGPT sign-in.

## Releases

- **v1, Week 1 (due Sun Dec 20, 11:59 PM PT).** Week 1 prizes come from Sentry, Convex, WorkOS and AssemblyAI.
  - Includes Convex, WorkOS, AssemblyAI, Sentry, Mastra, Firecrawl, Daytona and Anchor Browser. Daytona and Anchor give every builder $100 in credits.
  - The flow: voice note → research → generated landing page → browser-tested → live war room.
- **v2, Week 2.** Adds Supermemory, Treg, Hedra (briefing video) and Instabox (hosting).
- **v3, Week 3.** Adds Composio (launch actions) and Photon (iMessage loop).
- **v4, Weeks 4-5.** Adds Revyl (mobile test step and CI), Entire, polish and the Grand Prize push.

## Submission checklist (each week)

1. Live URL.
2. Public GitHub repo.
3. Build log `hackathon.md`, kept up to date by `.claude/skills/buildbreak`.
4. Submit at https://buildbreak.sh after signing in. You can enter one app per week and edit it until the week closes.
