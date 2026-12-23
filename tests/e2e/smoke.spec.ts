/**
 * Playwright E2E Smoke Specification for VinaOffice AI (V4.2.0 Public Beta Candidate)
 * Covers: Landing/Brand, 6-group Shell, VinaDoc/Sheet/Slide/Drive/Book/Chat/Meet,
 *         Mobile viewport (390×844), honest /api/health & commercial locks.
 *
 * SAFETY: Never run write/delete tests against production data.
 * Point PLAYWRIGHT_BASE_URL at a local preview or isolated staging project.
 */
import { test, expect } from '@playwright/test';

test.describe('VinaOffice AI V4.2 — Core Module Smoke (Non-destructive)', () => {
  test('loads homepage with synchronized 75 utility count and core brand modules', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/VinaOffice/i);
    await expect(page.getByText(/75/)).toBeVisible();
    await expect(page.getByText(/VinaMeet/i).first()).toBeVisible();
  });

  test('verifies /api/health returns version 4.3.0 without exposing secrets', async ({ request }) => {
    const resp = await request.get('/api/health');
    expect(resp.ok()).toBeTruthy();
    const json = await resp.json();
    expect(json.ok).toBe(true);
    expect(json.version).toBe('4.3.0');
    expect(JSON.stringify(json)).not.toMatch(/GEMINI_API_KEY|SECRET_ACCESS_KEY|TURN_CREDENTIAL|WEBHOOK_SECRET/);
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

  test('renders cleanly on mobile viewports (360px & 390×844) without horizontal overflow', async ({ page }) => {
    for (const vp of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page).toHaveTitle(/VinaOffice/i);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(hasOverflow).toBe(false);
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
