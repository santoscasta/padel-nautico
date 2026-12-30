import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Member } from '@/lib/store/types';

vi.mock('@/components/profile/DeleteAccount', () => ({ DeleteAccount: ({ request }: { request?: boolean }) => <button>{request ? 'Borrar la solicitud' : 'Borrar mi cuenta'}</button> }));
const { Pending, Suspended } = await import('../States');

const member: Member = {
  id: 'a', status: 'pendiente', role: 'socio', firstName: 'Nora', lastName: 'Ejemplo', memberNumber: null, gender: 'nd', email: 'nora@example.com',
  elo: 1200, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: 'Motivo de ejemplo.', requestedAt: 0, decidedAt: null,
};

describe('solicitud pendiente', () => {
  it('dice dónde se ve la respuesta y promete correo solo si se puede enviar', () => {
    const [mail, none] = [true, false].map((byMail) => renderToStaticMarkup(<Pending member={member} byMail={byMail} />));
    for (const html of [mail, none]) expect(html).toContain('en esta misma pantalla');
    expect(mail).toContain('nora@example.com');
    expect(mail).toContain('por correo');
    expect(none).not.toContain('por correo');
  });
  it('enseña lo enviado y cómo corregirlo', () => {
    const html = renderToStaticMarkup(<Pending member={member} byMail={false} />);
    expect(html).toContain('Nora');
    expect(html).toContain('Sin indicar');
    expect(html).toContain('no se puede cambiar');
    expect(html).toContain('Borrar la solicitud');
  });
});

describe('acceso suspendido', () => {
  it('da el motivo, dice que no hay fecha de fin y enseña el contacto configurado', () => {
    const html = renderToStaticMarkup(<Suspended member={member} contact="ayuda@example.com" />);
    expect(html).toContain('Motivo de ejemplo.');
    expect(html).toContain('No hay fecha fijada');
    expect(html).toContain('ayuda@example.com');
    expect(html).not.toContain('provisional');
  });
  it('sin contacto lo dice, sin inventar uno, y borrar la cuenta va al final', () => {
    const html = renderToStaticMarkup(<Suspended member={member} contact={null} />);
    expect(html).toContain('Texto provisional');
    expect(html.indexOf('Borrar mi cuenta')).toBeGreaterThan(html.indexOf('Texto provisional'));
  });
});
