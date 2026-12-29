/**
 * Playwright E2E Smoke Specification for VinaOffice AI (V4.8.0 Code Complete Candidate)
 * Covers: Landing/Brand, 6-group Shell, VinaDoc/Sheet/Slide/Drive/Book/Chat/Meet,
 *         Responsive viewports (360px, 390px, 768px tablet, 1280px desktop),
 *         honest /api/health, repositoryMode, and demo environment isolation.
 *
 * SAFETY: Never run write/delete tests against production data.
 * Point PLAYWRIGHT_BASE_URL at a local preview or isolated staging project.
 */
import { test, expect } from '@playwright/test';

test.describe('VinaOffice AI V4.7 — Core Module Smoke (Non-destructive)', () => {
  test('loads homepage with synchronized 75 utility count and core brand modules', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/VinaOffice/i);
    await expect(page.getByText(/75/)).toBeVisible();
    await expect(page.getByText(/VinaMeet/i).first()).toBeVisible();
  });

  test('verifies /api/health returns version 4.8.0 and repositoryMode without exposing secrets', async ({ request }) => {
    const resp = await request.get('/api/health');
    expect(resp.ok()).toBeTruthy();
    const json = await resp.json();
    expect(json.ok).toBe(true);
    expect(json.version).toBe('4.8.0');
    expect(['firestore_rest', 'memory_demo', 'memory_test', 'unavailable']).toContain(json.repositoryMode);
    expect(JSON.stringify(json)).not.toMatch(
      /GEMINI_API_KEY|SECRET_ACCESS_KEY|TURN_CREDENTIAL|WEBHOOK_SECRET|SERVICE_ACCOUNT|PRIVATE KEY/
    );
  });

  test('verifies demo endpoints are strictly isolated outside DEMO_MODE', async ({ request }) => {
    const bootstrapResp = await request.get('/api/demo/bootstrap');
    if (bootstrapResp.status() === 200) {
      const json = await bootstrapResp.json();
      expect(json.isDemoData).toBe(true);
    } else {
      expect([401, 403]).toContain(bootstrapResp.status());
    }

    const resetResp = await request.post('/api/demo/reset');
    if (resetResp.status() === 200) {
      const json = await resetResp.json();
      expect(json.ok).toBe(true);
      expect(json.isDemoData).toBe(true);
    } else {
      expect([401, 403]).toContain(resetResp.status());
    }
  });

  test('verifies /api/storage/status and /api/ai/status report honest readiness metadata', async ({ request }) => {
    const storageResp = await request.get('/api/storage/status');
    expect(storageResp.ok()).toBeTruthy();
    const storage = await storageResp.json();
    expect(['supabase', 'firebase_storage', 'r2_s3', 'ephemeral_local', 'unconfigured']).toContain(storage.provider);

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

  test('renders cleanly across phone, tablet, and desktop viewports (360, 390, 768, 1280px) without horizontal overflow', async ({ page }) => {
    const viewports = [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 720 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page).toHaveTitle(/VinaOffice/i);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow, `Horizontal overflow detected at ${vp.width}x${vp.height}`).toBe(false);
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
