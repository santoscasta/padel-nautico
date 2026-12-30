'use server';
import { z } from 'zod';
import * as chat from '@/lib/service/chat';
import { asMember, type Result } from './run';

const Id = z.uuid();
/** El límite de verdad, con su explicación, lo pone el dominio. */
const Raw = z.string().max(5000);

export async function sendMessage(id: string, text: string): Promise<Result> {
  return asMember(({ member }, deps) => chat.sendMessage(deps, member.id, Id.parse(id), Raw.parse(text)));
}
export async function markChatRead(id: string): Promise<Result> {
  return asMember(({ member }, deps) => chat.markChatRead(deps, member.id, Id.parse(id)));
}
