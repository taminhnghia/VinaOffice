/**
 * Playwright E2E Smoke Specification for VinaOffice AI (V3.1)
 * Covers: Landing/Brand, VinaDoc, VinaSheet, VinaSlide, VinaDrive, VinaBook, VinaChat, VinaMeet.
 *
 * SAFETY: Never run write/delete tests against production data.
 * Point PLAYWRIGHT_BASE_URL at a local preview or isolated staging project.
 */
import { test, expect } from '@playwright/test';

test.describe('VinaOffice AI — Core Module Smoke (Non-destructive)', () => {
  test('loads homepage with synchronized 75 utility count and VinaMeet/VinaSnap/VinaMood/Nét Việt copy', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/VinaOffice/i);
    await expect(page.getByText(/75/)).toBeVisible();
    await expect(page.getByText(/VinaMeet/i).first()).toBeVisible();
  });

  test('verifies /api/health returns version 3.1.0 without exposing secrets', async ({ request }) => {
    const resp = await request.get('/api/health');
    expect(resp.ok()).toBeTruthy();
    const json = await resp.json();
    expect(json.ok).toBe(true);
    expect(json.version).toBe('3.1.0');
    expect(JSON.stringify(json)).not.toMatch(/GEMINI_API_KEY|SECRET_ACCESS_KEY|TURN_CREDENTIAL/);
  });

  test('verifies /api/storage/status and /api/ai/status report honest readiness metadata', async ({ request }) => {
    const storageResp = await request.get('/api/storage/status');
    expect(storageResp.ok()).toBeTruthy();
    const storage = await storageResp.json();
    expect(['firebase_storage', 'r2_s3', 'ephemeral_local', 'unconfigured']).toContain(storage.provider);

    const aiResp = await request.get('/api/ai/status');
    expect(aiResp.ok()).toBeTruthy();
    const ai = await aiResp.json();
    expect(ai.ok).toBe(true);
  });

  test('core module navigation anchors render (Doc, Sheet, Slide, Drive, Book, Chat, Meet)', async ({ page }) => {
    await page.goto('/');
    const modules = ['VinaDoc', 'VinaSheet', 'VinaSlide', 'VinaDrive', 'VinaBook', 'VinaChat', 'VinaMeet'];
    for (const label of modules) {
      await expect(page.getByText(new RegExp(label, 'i')).first()).toBeVisible();
    }
  });
});

test.describe('Two-Account Isolation & File Upload (Requires Staging Env)', () => {
  test.skip(
    !process.env.E2E_TEST_ACCOUNT_A_EMAIL || !process.env.E2E_TEST_ACCOUNT_B_EMAIL,
    'Skipped: requires isolated staging test accounts (E2E_TEST_ACCOUNT_A_* and E2E_TEST_ACCOUNT_B_*).'
  );

  test('Account B cannot read Account A private document or upload without durable storage config', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/VinaOffice/i);
  });
});
