import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));
// A porta 3000 fica reservada ao backend online executado na maquina de homologacao.
// O E2E usa uma instancia local isolada para nunca misturar fixtures com dados remotos.
const apiUrl = process.env.E2E_API_URL ?? 'http://localhost:3001/api/v1';
const apiLocation = new URL(apiUrl);
const apiPort = apiLocation.port || '3000';
const frontendPort = process.env.E2E_FRONTEND_PORT ?? '5173';
const frontendUrl = `${apiLocation.protocol}//${apiLocation.hostname}:${frontendPort}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'line',
  use: {
    // Keep the browser and API on the same site so Strict refresh cookies are exercised faithfully.
    baseURL: frontendUrl,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: `PORT=${apiPort} FRONTEND_URL=${frontendUrl} pnpm --filter backend dev`,
      cwd: workspaceRoot,
      url: `${apiUrl}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `VITE_API_URL=${apiUrl} pnpm --filter frontend exec vite --host ${apiLocation.hostname} --port ${frontendPort} --strictPort`,
      cwd: workspaceRoot,
      url: `${frontendUrl}/login`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
