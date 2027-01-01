import { defineConfig, devices } from '@playwright/test';

const PORT = 3211;

/** Recorridos completos sobre la muestra: datos inventados, en memoria, que nacen de cero en cada pasada. Hace falta compilar antes. */
export default defineConfig({
  testDir: 'e2e',
  // Comparten el mismo club de muestra: de uno en uno no se pisan.
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { ...devices['Pixel 7'], baseURL: `http://localhost:${PORT}`, locale: 'es-ES', timezoneId: 'Europe/Madrid', serviceWorkers: 'block', screenshot: 'only-on-failure', actionTimeout: 6_000 },
  webServer: { command: `npx next start --port ${PORT}`, env: { PALA_DEMO: '1' }, url: `http://localhost:${PORT}/login`, reuseExistingServer: false, timeout: 60_000 },
});
