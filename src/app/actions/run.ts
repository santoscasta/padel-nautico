import 'server-only';
import { refresh } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { after } from 'next/server';
import { ZodError } from 'zod';
import { RuleError } from '@/lib/domain/commands';
import { can, type Permission } from '@/lib/domain/roles';
import { sendQueued } from '@/lib/outbox';
import { getRateLimiter } from '@/lib/security/rate-limit';
import { NotFoundError, type Deps } from '@/lib/service/deps';
import { FormError, type FieldErrors } from '@/lib/service/members';
import { getViewer, isActive, type ActiveViewer, type Viewer } from '@/lib/session';
import { getDeps } from '@/lib/store';
import type { AdminLogDraft } from '@/lib/store/types';

export type Result = Readonly<{ ok: true; message?: string; href?: string } | { ok: false; error: string; fields?: FieldErrors }>;
type Done = Readonly<{ message?: string; href?: string }> | void;
/** Lo que se anota en el historial. Quién lo ha hecho lo pone `asStaff`. Null si todo ha quedado igual. */
type StaffDone = Readonly<{ message: string; log: Omit<AdminLogDraft, 'adminId'> | null }>;

const TEXT_FAILED = 'No se ha guardado. Inténtalo otra vez.';
const no = (error: string, fields?: FieldErrors): Result => ({ ok: false, error, fields });

async function attempt(viewer: Viewer, work: (deps: Deps) => Promise<Done>): Promise<Result> {
  try {
    const limit = await getRateLimiter().check(viewer.identity.id);
    if (!limit.ok) return no('Has hecho muchos cambios seguidos. Espera un minuto.');
    const done = await work(await getDeps());
    after(sendQueued);
    refresh();
    return { ok: true, ...done };
  } catch (e: unknown) {
    unstable_rethrow(e);
    if (e instanceof FormError) return no(e.message, e.fields);
    if (e instanceof RuleError || e instanceof NotFoundError) {
      refresh();
      return no(e.message);
    }
    if (!(e instanceof ZodError)) console.error('[acción]', e);
    return no(TEXT_FAILED);
  }
}

const TEXT_SESSION = 'Tu sesión ha caducado. Vuelve a entrar.';

/** Acciones de quien tiene sesión, aprobado o no. */
export async function asViewer(work: (viewer: Viewer, deps: Deps) => Promise<Done>): Promise<Result> {
  const viewer = await getViewer();
  return viewer ? attempt(viewer, (deps) => work(viewer, deps)) : no(TEXT_SESSION);
}

export async function asMember(work: (viewer: ActiveViewer, deps: Deps) => Promise<Done>): Promise<Result> {
  const viewer = await getViewer();
  return isActive(viewer) ? attempt(viewer, (deps) => work(viewer, deps)) : no(TEXT_SESSION);
}

/** El cambio ya está hecho: si no se puede anotar, no se le dice a la persona que ha fallado. */
async function record({ store }: Deps, entry: AdminLogDraft): Promise<void> {
  try {
    await store.logAdmin(entry);
  } catch (e: unknown) {
    console.error('[historial]', entry.action, e);
  }
}

/** Acciones de Administración: comprueba en cada petición que el cargo da ese permiso y anota quién ha hecho qué. */
export async function asStaff(permission: Permission, work: (viewer: ActiveViewer, deps: Deps) => Promise<StaffDone>): Promise<Result> {
  const viewer = await getViewer();
  if (!isActive(viewer) || !can(viewer.role, permission)) return no('No encontramos esta página.');
  return attempt(viewer, async (deps) => {
    const { log, message } = await work(viewer, deps);
    if (log) await record(deps, { adminId: viewer.member.id, ...log });
    return { message };
  });
}
