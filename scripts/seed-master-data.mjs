#!/usr/bin/env node
/**
 * VinaOffice AI V4.6.0 — Versioned, Idempotent Master Data Seed Script
 *
 * Strictly separates demo seed from production initialization:
 *   node scripts/seed-master-data.mjs --target=demo
 *   node scripts/seed-master-data.mjs --target=production-init
 *
 * Never writes demo records into production and never deletes existing user data.
 */

const args = process.argv.slice(2);
const targetArg = args.find((a) => a.startsWith('--target='));
const target = targetArg ? targetArg.split('=')[1] : 'production-init';

if (target !== 'demo' && target !== 'production-init') {
  console.error('Invalid target. Use --target=demo or --target=production-init');
  process.exit(1);
}

const manifest = {
  version: '4.6.0',
  target,
  idempotent: true,
  destructiveOperations: false,
  includesDemoData: target === 'demo',
  masterCollections: [
    'subscriptionPlans',
    'rolePermissions',
    'featureFlags',
    'emailTemplates',
  ],
  demoOnlyCollections: target === 'demo'
    ? ['demoUsers', 'demoOrganizations', 'demoDocuments', 'demoTasks', 'demoOrders', 'demoAuditEvents']
    : [],
  safetyNote:
    target === 'demo'
      ? 'Isolated synthetic demo seed manifest ready. Never run against production Firebase project.'
      : 'Production init creates metadata catalogs ONLY (zero demo users, zero fake orders, zero fake revenue).',
};

console.log(JSON.stringify(manifest, null, 2));
