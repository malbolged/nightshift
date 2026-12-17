import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server';

export async function requireUser(ctx: QueryCtx | MutationCtx | ActionCtx): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error('Sign in first');
  return identity.subject;
}

export async function currentUser(ctx: QueryCtx | MutationCtx | ActionCtx): Promise<string | null> {
  const identity = await ctx.auth.getUserIdentity();
  return identity?.subject ?? null;
}
