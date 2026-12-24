import 'server-only';
import { demoStore } from '@/lib/demo/seed';
import { adminEmails, isDemo } from '@/lib/env';
import type { Deps } from '@/lib/service/deps';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { SupabaseStore } from './supabase-store';
import type { Store } from './types';

let real: Store | null = null;

async function getStore(): Promise<Store> {
  if (isDemo()) return demoStore();
  real ??= new SupabaseStore(createAdminSupabase());
  return real;
}

export async function getDeps(): Promise<Deps> {
  return { store: await getStore(), now: Date.now, adminEmails: isDemo() ? ['admin@example.com'] : adminEmails() };
}
