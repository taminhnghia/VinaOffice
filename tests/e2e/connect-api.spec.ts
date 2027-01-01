/**
 * Playwright E2E — V4.9.1 Connect Center, VinaSheet Data API V1 & SOCIVI Safety Gates
 *
 * Non-destructive contract checks runnable against any staging/local preview URL.
 * Never creates or modifies live customer data.
 */
import { test, expect } from '@playwright/test';

test.describe('V4.9.1 VinaSheet Data API V1 & SOCIVI Security Gates (Non-destructive)', () => {
  test('blocks unauthenticated access to /api/connect/* and /api/sheets/v1/* endpoints', async ({ request }) => {
    const getChecks = [
      '/api/connect/registry',
      '/api/connect/audit',
      '/api/sheets/v1/workbooks?workspaceId=ws_socivi',
      '/api/connect/socivi/schema?workspaceId=ws_socivi',
    ];
    for (const url of getChecks) {
      const resp = await request.get(url);
      expect(resp.status(), `Expected 401 for unauthenticated GET ${url}`).toBe(401);
    }

    const postChecks = [
      { url: '/api/sheets/v1/query', body: { workspaceId: 'ws_socivi', workbookId: 'wb_socivi_master_v1' } },
      { url: '/api/sheets/v1/mutate', body: { workspaceId: 'ws_socivi', workbookId: 'wb_socivi_master_v1', expectedRevision: 1, operations: [] } },
      { url: '/api/sheets/v1/csv', body: { workspaceId: 'ws_socivi', workbookId: 'wb_socivi_master_v1', sheetName: 'Content_Master' } },
      { url: '/api/sheets/v1/sync-preview', body: { workspaceId: 'ws_socivi', workbookId: 'wb_socivi_master_v1', sheetName: 'Content_Master', keyColumn: 'postId' } },
      { url: '/api/connect/credentials', body: { action: 'issue' } },
    ];
    for (const item of postChecks) {
      const resp = await request.post(item.url, { data: item.body });
      expect(resp.status(), `Expected 401 for unauthenticated POST ${item.url}`).toBe(401);
    }
  });

  test('blocks unauthenticated SOCIVI sync-preview requests including autoPublish=true (401)', async ({ request }) => {
    const resp = await request.post('/api/connect/socivi/sync-preview', {
      data: { workspaceId: 'ws_socivi', autoPublish: true },
    });
    expect(resp.status()).toBe(401);
  });

  test('never leaks secrets in public health endpoint', async ({ request }) => {
    const resp = await request.get('/api/health');
    expect(resp.ok()).toBeTruthy();
    const text = await resp.text();
    expect(text).not.toMatch(/secretHash|SUPABASE_SECRET_KEY|WEBHOOK_SECRET|SERVICE_ACCOUNT|PRIVATE KEY/);
  });
});
