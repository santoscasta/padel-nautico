import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { Availability } from '@/lib/domain/availability';

vi.mock('@/app/actions/social', () => ({ saveAvailability: vi.fn() }));
vi.mock('@/components/ui/useAct', () => ({ useAct: () => ({ run: vi.fn(), pending: false, error: null }) }));
const { AvailabilityForm } = await import('../AvailabilityForm');
const html = (initial: Availability) => renderToStaticMarkup(<AvailabilityForm initial={initial} />);

it('resume lo marcado y habla de propuestas, no del permiso del dispositivo', () => {
  const page = html({ on: true, slots: ['1-noche'] });
  expect(page).toContain('Te propondremos partidos');
  expect(page).toContain('Martes por la noche.');
  expect(page).not.toContain('Avisos');
  expect(html({ on: false, slots: ['1-noche'] })).toContain('No te proponemos partidos');
});

it('sin cambios, el botón no se queda fijo', () => {
  expect(html({ on: true, slots: [] })).toContain('Guardar disponibilidad');
  expect(html({ on: true, slots: [] })).not.toContain('guardar-fijo');
});
