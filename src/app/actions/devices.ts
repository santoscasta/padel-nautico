'use server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { SESSION_COOKIE } from '@/lib/auth/cookies';
import { hashToken } from '@/lib/auth/sessions';
import { RuleError } from '@/lib/domain/commands';
import { DeviceSchema } from '@/lib/domain/device';
import { appUrl } from '@/lib/env';
import { sendTest } from '@/lib/service/push';
import { asMember, type Result } from './run';

type Input = Record<string, unknown>;
const TEXT_FAILED = 'No hemos podido activar los avisos. Inténtalo otra vez.';

async function save(input: Input, message?: string): Promise<Result> {
  return asMember(async ({ member }, { store }) => {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    await store.saveDevice(member.id, DeviceSchema.parse(input), token ? hashToken(token) : null);
    return { message };
  });
}
export async function saveDevice(input: Input): Promise<Result> {
  return save(input, 'Avisos activados.');
}
/** Al volver a entrar la misma persona en el mismo dispositivo. */
export async function keepDevice(input: Input): Promise<Result> {
  return save(input);
}

export async function removeDevice(endpoint: string): Promise<Result> {
  return asMember(async ({ member }, { store }) => {
    await store.removeDevice(z.string().max(1000).parse(endpoint), member.id);
    return { message: 'Avisos apagados.' };
  });
}

export async function testDevice(input: Input): Promise<Result> {
  return asMember(async ({ member }, deps) => {
    if (!(await sendTest(deps, member.id, DeviceSchema.parse(input), { subject: appUrl() }))) throw new RuleError(TEXT_FAILED);
    return { message: 'Aviso enviado.' };
  });
}
