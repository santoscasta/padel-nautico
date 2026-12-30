import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Confirm } from '../Confirm';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const html = (props: { danger?: boolean; irreversible?: boolean; reasonHint?: string }) => renderToStaticMarkup(
  <Confirm open onClose={() => {}} title="¿Te das de baja?" yes="Darme de baja" no="Seguir en el partido" action={async () => ({ ok: true })} {...props} />,
);

it('si la acción es destructiva, el foco empieza en la salida', () => {
  expect(html({ danger: true })).toMatch(/<button[^>]*data-foco[^>]*>Seguir en el partido<\/button>/);
  expect(html({ danger: true })).not.toMatch(/<button[^>]*data-foco[^>]*>Darme de baja<\/button>/);
});

it('si no se puede deshacer, también empieza en la salida aunque no sea destructiva', () => {
  expect(html({ irreversible: true })).toMatch(/<button[^>]*data-foco[^>]*>Seguir en el partido<\/button>/);
});

it('si no es destructiva o pide un motivo, el foco sigue el orden normal', () => {
  expect(html({})).not.toContain('data-foco');
  expect(html({ danger: true, reasonHint: 'Lo leerá la persona.' })).not.toContain('data-foco');
});
