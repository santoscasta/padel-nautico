import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { privacyInfo } from '../info';

const set = (owner: string, contact: string) => {
  vi.stubEnv('PRIVACY_OWNER', owner);
  vi.stubEnv('PRIVACY_CONTACT', contact);
};
beforeEach(() => { vi.stubEnv('PALA_DEMO', ''); vi.stubEnv('DATABASE_URL', ''); vi.stubEnv('VERCEL', ''); });
afterEach(() => vi.unstubAllEnvs());

it('con responsable y contacto, publica los dos y no avisa de nada', () => {
  set('Entidad de ejemplo', 'privacidad@example.com');
  expect(privacyInfo()).toEqual({ title: 'Responsable y contacto', owner: 'Entidad de ejemplo', contact: 'privacidad@example.com', notice: null });
});

it('solo con contacto no dice que haya responsable, y avisa de que falta', () => {
  set('', 'privacidad@example.com');
  expect(privacyInfo()).toMatchObject({ title: 'Contacto', owner: null });
  expect(privacyInfo().notice).toContain('Falta indicar quién es el responsable de los datos');
});

it.each(['', 'Entidad de ejemplo'])('sin contacto el texto es provisional (responsable: «%s»)', (owner) => {
  set(owner, ' ');
  expect(privacyInfo().contact).toBeNull();
  expect(privacyInfo().notice).toContain('Texto provisional');
});

it('la muestra se presenta como muestra, sin responsable ni contacto', () => {
  vi.stubEnv('PALA_DEMO', '1');
  set('Entidad de ejemplo', 'privacidad@example.com');
  expect(privacyInfo()).toMatchObject({ title: null, owner: null, contact: null });
  expect(privacyInfo().notice).toContain('Es una muestra con datos inventados');
});
