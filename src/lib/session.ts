import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE } from '@/lib/auth/cookies';
import { identityOf } from '@/lib/auth/sessions';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { canSignIn, isDemo } from '@/lib/env';
import type { Role } from '@/lib/domain/roles';
import { roleOf } from '@/lib/service/deps';
import type { Identity } from '@/lib/service/members';
import { getDeps } from '@/lib/store';
import { getDb } from '@/lib/store/db';
import type { Member } from '@/lib/store/types';

export const DEMO_COOKIE = 'pala_demo';

async function demoIdentity(): Promise<Identity | null> {
  const id = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!id) return null;
  const { store } = await getDeps();
  const member = await store.getMember(id);
  if (!member && !DEMO_LOGINS.some((l) => l.id === id)) return null;
  const email = member?.email ?? 'nueva@example.com';
  return { id, email, googleEmail: email, name: 'Nora Prueba' };
}

export const getIdentity = cache(async (): Promise<Identity | null> => {
  if (isDemo()) return demoIdentity();
  if (!canSignIn()) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? identityOf(getDb(), token) : null;
});

export type Viewer = Readonly<{ identity: Identity; member: Member | null; role: Role }>;
export type ActiveViewer = Viewer & Readonly<{ member: Member }>;

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const identity = await getIdentity();
  if (!identity) return null;
  const deps = await getDeps();
  const member = await deps.store.getMember(identity.id);
  return { identity, member, role: roleOf(deps, member, identity.googleEmail) };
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
