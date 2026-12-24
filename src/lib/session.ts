import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { canSignIn, isDemo } from '@/lib/env';
import { isAdminIdentity, type Identity } from '@/lib/service/members';
import { getDeps } from '@/lib/store';
import type { Member } from '@/lib/store/types';
import { createServerSupabase } from '@/lib/supabase/server';

export const DEMO_COOKIE = 'pala_demo';

function identityOf(user: User): Identity {
  const google = user.identities?.find((i) => i.provider === 'google')?.identity_data;
  const verified = google?.email && google.email_verified !== false ? String(google.email).toLowerCase() : null;
  const name = google?.full_name ?? google?.name;
  return { id: user.id, email: user.email?.toLowerCase() ?? null, googleEmail: verified, name: name ? String(name) : null };
}

async function demoIdentity(): Promise<Identity | null> {
  const id = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!id || !DEMO_LOGINS.some((l) => l.id === id)) return null;
  const { store } = await getDeps();
  const email = (await store.getMember(id))?.email ?? 'nueva@example.com';
  return { id, email, googleEmail: email, name: 'Nora Prueba' };
}

export const getIdentity = cache(async (): Promise<Identity | null> => {
  if (isDemo()) return demoIdentity();
  if (!canSignIn()) return null;
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? identityOf(user) : null;
});

export type Viewer = Readonly<{ identity: Identity; member: Member | null; isAdmin: boolean }>;
export type ActiveViewer = Viewer & Readonly<{ member: Member }>;

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const identity = await getIdentity();
  if (!identity) return null;
  const deps = await getDeps();
  const member = await deps.store.getMember(identity.id);
  const isAdmin = member?.status === 'aprobado' && isAdminIdentity(deps, identity);
  return { identity, member, isAdmin };
});

export const isActive = (v: Viewer | null): v is ActiveViewer => v?.member?.status === 'aprobado';

/** Para páginas con sesión: lleva a la entrada si no la hay. */
export async function requireViewer(path: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(path)}`);
  return viewer;
}

/** Para todo lo que hay bajo /app. Cada página la llama: el layout no protege por sí solo. */
export async function requireActive(path = '/app'): Promise<ActiveViewer> {
  const viewer = await requireViewer(path);
  if (!isActive(viewer)) redirect('/alta');
  return viewer;
}
