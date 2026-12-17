import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const stepName = v.union(
  v.literal('pitch'),
  v.literal('scout'),
  v.literal('builder'),
  v.literal('tester'),
  v.literal('briefing'),
);

export const providerName = v.union(
  // LLM providers
  v.literal('gemini'),
  v.literal('anthropic'),
  v.literal('openai'),
  v.literal('openrouter'),
  // Partner services
  v.literal('assemblyai'),
  v.literal('firecrawl'),
  v.literal('daytona'),
  v.literal('anchorbrowser'),
);

export default defineSchema({
  // One overnight run for one idea.
  shifts: defineTable({
    owner: v.string(), // WorkOS subject
    title: v.string(),
    status: v.union(v.literal('queued'), v.literal('running'), v.literal('done'), v.literal('failed')),
    currentStep: v.optional(stepName),
    pitchText: v.optional(v.string()),
    audioId: v.optional(v.id('_storage')),
    transcript: v.optional(v.string()),
    // Scout output, stored as JSON text so the shape can evolve.
    brief: v.optional(v.string()),
    // Builder output
    siteId: v.optional(v.id('_storage')),
    siteChecks: v.optional(v.string()),
    // Tester output
    testReport: v.optional(v.string()),
    testPassed: v.optional(v.boolean()),
    screenshotId: v.optional(v.id('_storage')),
    liveViewUrl: v.optional(v.string()),
    // Which keys powered this shift (never the keys themselves).
    llmLabel: v.optional(v.string()),
    usedAppKeys: v.boolean(),
    isDemo: v.optional(v.boolean()),
    error: v.optional(v.string()),
    finishedAt: v.optional(v.number()),
  })
    .index('by_owner', ['owner'])
    .index('by_demo', ['isDemo']),

  // The live log for the war room. One row per line.
  events: defineTable({
    shiftId: v.id('shifts'),
    step: stepName,
    kind: v.union(v.literal('start'), v.literal('info'), v.literal('done'), v.literal('skip'), v.literal('error')),
    message: v.string(),
    partner: v.optional(v.string()),
  }).index('by_shift', ['shiftId']),

  // People who joined a generated startup's waitlist.
  waitlist: defineTable({
    shiftId: v.id('shifts'),
    email: v.string(),
    source: v.union(v.literal('tester'), v.literal('visitor')),
  }).index('by_shift', ['shiftId']),

  // Bring-your-own keys, encrypted with AES-GCM. Only `last4` ever leaves the server.
  apiKeys: defineTable({
    owner: v.string(),
    provider: providerName,
    ciphertext: v.string(),
    iv: v.string(),
    last4: v.string(),
    model: v.optional(v.string()),
  }).index('by_owner_provider', ['owner', 'provider']),

  // Per-user preferences.
  settings: defineTable({
    owner: v.string(),
    llmProvider: v.optional(v.union(v.literal('gemini'), v.literal('anthropic'), v.literal('openai'), v.literal('openrouter'))),
  }).index('by_owner', ['owner']),
});
