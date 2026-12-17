import { v } from 'convex/values';
import { action, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { internal } from './_generated/api';
import { providerName } from './schema';
import { encryptSecret } from './lib/crypto';
import { currentUser, requireUser } from './lib/auth';

type Provider =
  | 'gemini'
  | 'anthropic'
  | 'openai'
  | 'openrouter'
  | 'assemblyai'
  | 'firecrawl'
  | 'daytona'
  | 'anchorbrowser';

// One cheap, read-only request per provider. A key is rejected only when the
// provider says it is unauthorized, so a provider outage can't block saving.
function probe(provider: Provider, key: string): { url: string; headers: Record<string, string> } {
  switch (provider) {
    case 'gemini':
      return { url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', headers: { 'x-goog-api-key': key } };
    case 'anthropic':
      return { url: 'https://api.anthropic.com/v1/models?limit=1', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } };
    case 'openai':
      return { url: 'https://api.openai.com/v1/models', headers: { Authorization: `Bearer ${key}` } };
    case 'openrouter':
      return { url: 'https://openrouter.ai/api/v1/key', headers: { Authorization: `Bearer ${key}` } };
    case 'assemblyai':
      return { url: 'https://api.assemblyai.com/v2/transcript?limit=1', headers: { Authorization: key } };
    case 'firecrawl':
      return { url: 'https://api.firecrawl.dev/v2/team/credit-usage', headers: { Authorization: `Bearer ${key}` } };
    case 'daytona':
      return { url: 'https://app.daytona.io/api/sandbox', headers: { Authorization: `Bearer ${key}` } };
    case 'anchorbrowser':
      return { url: 'https://api.anchorbrowser.io/v1/sessions/all/status', headers: { 'anchor-api-key': key } };
  }
}

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const owner = await currentUser(ctx);
    if (!owner) return null;
    const rows = await ctx.db
      .query('apiKeys')
      .withIndex('by_owner_provider', (q) => q.eq('owner', owner))
      .collect();
    const settings = await ctx.db
      .query('settings')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique();
    return {
      keys: rows.map((r) => ({ provider: r.provider, last4: r.last4, model: r.model ?? null })),
      llmProvider: settings?.llmProvider ?? null,
    };
  },
});

export const save = action({
  args: { provider: providerName, key: v.string(), model: v.optional(v.string()) },
  handler: async (ctx, { provider, key, model }): Promise<{ ok: boolean; message: string }> => {
    const owner = await requireUser(ctx);
    const trimmed = key.trim();
    if (trimmed.length < 12 || trimmed.length > 400) return { ok: false, message: 'That does not look like an API key.' };

    const { url, headers } = probe(provider, trimmed);
    try {
      const res = await fetch(url, { headers });
      // Gemini answers a bad key with 400 (API_KEY_INVALID), the others with 401/403.
      if (res.status === 401 || res.status === 403 || (provider === 'gemini' && res.status === 400)) {
        return { ok: false, message: `${provider} rejected this key (HTTP ${res.status}).` };
      }
    } catch {
      // Network hiccup: store the key anyway, the shift will report if it fails.
    }

    const { ciphertext, iv } = await encryptSecret(trimmed);
    await ctx.runMutation(internal.keys.upsert, {
      owner,
      provider,
      ciphertext,
      iv,
      last4: trimmed.slice(-4),
      model: model?.trim() || undefined,
    });
    return { ok: true, message: 'Saved. Only the last 4 characters are ever shown again.' };
  },
});

export const upsert = internalMutation({
  args: {
    owner: v.string(),
    provider: providerName,
    ciphertext: v.string(),
    iv: v.string(),
    last4: v.string(),
    model: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('apiKeys')
      .withIndex('by_owner_provider', (q) => q.eq('owner', args.owner).eq('provider', args.provider))
      .unique();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert('apiKeys', args);

    // The first LLM key a user adds becomes their default model provider.
    if (['gemini', 'anthropic', 'openai', 'openrouter'].includes(args.provider)) {
      const settings = await ctx.db
        .query('settings')
        .withIndex('by_owner', (q) => q.eq('owner', args.owner))
        .unique();
      const llmProvider = args.provider as 'gemini' | 'anthropic' | 'openai' | 'openrouter';
      if (!settings) await ctx.db.insert('settings', { owner: args.owner, llmProvider });
      else if (!settings.llmProvider) await ctx.db.patch(settings._id, { llmProvider });
    }
  },
});

export const remove = mutation({
  args: { provider: providerName },
  handler: async (ctx, { provider }) => {
    const owner = await requireUser(ctx);
    const existing = await ctx.db
      .query('apiKeys')
      .withIndex('by_owner_provider', (q) => q.eq('owner', owner).eq('provider', provider))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    const settings = await ctx.db
      .query('settings')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique();
    if (settings?.llmProvider === provider) await ctx.db.patch(settings._id, { llmProvider: undefined });
  },
});

export const setLlmProvider = mutation({
  args: {
    llmProvider: v.union(v.literal('gemini'), v.literal('anthropic'), v.literal('openai'), v.literal('openrouter')),
  },
  handler: async (ctx, { llmProvider }) => {
    const owner = await requireUser(ctx);
    const settings = await ctx.db
      .query('settings')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique();
    if (settings) await ctx.db.patch(settings._id, { llmProvider });
    else await ctx.db.insert('settings', { owner, llmProvider });
  },
});

// Server-only: encrypted rows for the pipeline to decrypt inside an action.
export const encryptedFor = internalQuery({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) => {
    const rows = await ctx.db
      .query('apiKeys')
      .withIndex('by_owner_provider', (q) => q.eq('owner', owner))
      .collect();
    const settings = await ctx.db
      .query('settings')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique();
    return {
      keys: rows.map((r) => ({ provider: r.provider, ciphertext: r.ciphertext, iv: r.iv, model: r.model ?? null })),
      llmProvider: settings?.llmProvider ?? null,
    };
  },
});
