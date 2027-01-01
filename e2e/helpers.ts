import type { Browser, Page } from '@playwright/test';
import { demoId } from '../src/lib/demo/ids';

/** Abre la muestra como una de sus personas, en su propio navegador. */
export async function as(browser: Browser, person: number, path: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await context.addCookies([{ name: 'pala_demo', value: demoId(person), url: 'http://localhost:3211' }]);
  await page.goto(path);
  return page;
}

/** La primera de esas personas que tiene el aviso de una plaza guardada, ya dentro del partido. */
export async function withHeldSeat(browser: Browser, people: ReadonlyArray<number>): Promise<Page> {
  for (const person of people) {
    const page = await as(browser, person, '/app/avisos');
    await page.getByRole('heading', { level: 1 }).waitFor();
    const notice = page.getByText(/te guardamos una plaza/).first();
    if (await notice.isVisible()) {
      await notice.click();
      return page;
    }
    await page.context().close();
  }
  throw new Error('Nadie tiene el aviso de la plaza guardada.');
}
