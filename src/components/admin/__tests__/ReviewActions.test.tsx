import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { Verdict } from '@/lib/view/review';
import { Effect, ReviewActions } from '../ReviewActions';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/actions/matches', () => ({ adminDecide: vi.fn() }));

const first: Verdict = {
  label: 'Validar 6–2, 7–5 · Gana la pareja de Pablo y Raúl', score: '6–2, 7–5', versus: 'Pablo y Raúl contra Elena y Marta', still: null,
  levels: [{ id: 'p', name: 'Pablo Ejemplo', before: '3,80', after: '3,91' }],
};
const second: Verdict = { ...first, label: 'Validar 6–2, 5–7 · Empate', score: '6–2, 5–7', levels: [], still: 'Es un empate: no mueve el nivel de nadie.' };

it('cada botón dice qué marcador valida, y anular va aparte', () => {
  const html = renderToStaticMarkup(<ReviewActions id="x" blocked={false} first={first} second={second} />);
  expect(html).toContain(first.label);
  expect(html).toContain(second.label);
  expect(html).toContain('Anular resultado');
});

it('quien jugó el partido no decide', () => {
  const html = renderToStaticMarkup(<ReviewActions id="x" blocked first={first} second={second} />);
  expect(html).toContain('Tiene que decidir otro administrador');
  expect(html).not.toContain('<button');
});

it('antes de confirmar se ve el efecto en el nivel, o que no lo hay', () => {
  expect(renderToStaticMarkup(<Effect verdict={first} />)).toMatch(/Pablo Ejemplo.*3,80.*3,91/);
  expect(renderToStaticMarkup(<Effect verdict={second} />)).toContain('no mueve el nivel de nadie');
});
