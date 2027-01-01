/**
 * VinaOffice AI V4.9.1 — Typed Client for TIM Ecosystem Connect Center & VinaSheet Data API V1
 * Reuses authFetchJson so Firebase ID tokens, timeouts, and error codes are handled consistently.
 */
import { authFetchJson } from './authApiClient';

export type ConnectHealthStatus =
  | 'CONNECTED'
  | 'CONTRACT_VERIFIED'
  | 'DEGRADED'
  | 'MISSING'
  | 'UNVERIFIED'
  | 'NOT_CONNECTED';

export interface ConnectAppDefinition {
  id: string;
  name: string;
  apiVersion: 'v1';
  purposeVi: string;
  purposeEn: string;
  envSecretKey: string;
  envBaseUrlKey: string;
  signatureHeader: string;
  timestampHeader: string;
  maxReplaySkewSec: number;
  supportedScopes: string[];
  supportedEvents: string[];
  primaryModules: string[];
}

export interface ConnectRegistryEntry {
  id: string;
  labelVi: string;
  labelEn: string;
  category: 'core_infra' | 'ai_services' | 'ecosystem_partner';
  status: ConnectHealthStatus;
  reusedExisting: boolean;
  requiredEnvKeys: string[];
  missingEnvKeys: string[];
  apiVersion: 'v1';
  detailVi: string;
  detailEn: string;
  requiresOwnerAction: boolean;
}

export interface ConnectCredentialSummary {
  credentialId: string;
  label: string;
  appId: string;
  workspaceId: string;
  orgId: string;
  allowedWorkbookIds?: string[];
  tokenPrefix: string;
  scopes: string[];
  createdByUid: string;
  createdAtMs: number;
  expiresAtMs: number;
  revokedAtMs: number | null;
}

export interface ConnectAuditEntry {
  auditId: string;
  timestampMs: number;
  action: string;
  actor: string;
  appId?: string;
  workspaceId?: string;
  outcome: 'allow' | 'deny' | 'error' | 'dry_run';
  reason: string;
}

export interface SheetPersistenceStatus {
  ok: boolean;
  mode: 'firestore_durable' | 'demo_isolated_memory' | 'test_isolated_memory' | 'unavailable';
  errorCode?: string;
  noteVi: string;
  noteEn: string;
}

export interface BackupRecoveryStep {
  id: string;
  target: string;
  procedureVi: string;
  procedureEn: string;
  rpoNote: string;
}

export interface ConnectRegistryResponse {
  ok: true;
  apiVersion: 'v1';
  apps: ConnectAppDefinition[];
  connections: ConnectRegistryEntry[];
  credentials: ConnectCredentialSummary[];
  allScopes: string[];
  sheetPersistence?: SheetPersistenceStatus;
  backupProcedures?: BackupRecoveryStep[];
  lastSuccessfulSyncAtMs?: number | null;
  recentErrorCount?: number;
  timestamp: string;
}

export interface ConnectTestResponse {
  ok: true;
  apiVersion: 'v1';
  connectionId: string;
  status: ConnectHealthStatus;
  latencyMs: number;
  missingEnvKeys: string[];
  checkedAt: string;
  noteVi: string;
  noteEn: string;
}

export interface ConnectAuditResponse {
  ok: true;
  apiVersion: 'v1';
  audits: ConnectAuditEntry[];
}

export interface ConnectIssueCredentialResponse {
  ok: true;
  apiVersion: 'v1';
  rawTokenOnce: string;
  credential: ConnectCredentialSummary;
}

export interface ConnectAutomationRunResponse {
  ok: true;
  apiVersion: 'v1';
  result: {
    executionId: string;
    workflowId: string;
    mode: 'dry_run' | 'execute';
    status: 'completed' | 'skipped_condition' | 'awaiting_approval' | 'blocked_external';
    attempts: number;
    summaryVi: string;
    executedAtMs: number;
  };
}

export interface SheetWorkbookSummary {
  workbookId: string;
  workspaceId: string;
  title: string;
  revision: number;
  sourceSystem: 'vinasheet' | 'google_sheets_parallel';
  updatedAtMs: number;
  worksheets: Array<{ sheetId: string; sheetName: string; headers: string[]; rowCount: number }>;
}

export interface SheetSyncPreviewResponse {
  ok: true;
  apiVersion: 'v1';
  plan: {
    workbookId: string;
    sheetName: string;
    keyColumn: string;
    sourceSystem: string;
    dryRun: true;
    policy: string;
    added: Array<Record<string, unknown>>;
    updated: Array<{ key: string; diffs: Array<{ column: string; vinasheetValue: unknown; sourceValue: unknown; resolution: string }> }>;
    removedInSource: Array<{ key: string }>;
    unchangedCount: number;
    conflictCount: number;
  };
}

export interface SociviSchemaResponse {
  ok: true;
  apiVersion: 'v1';
  sourceModeSupported: string[];
  autoPublishAllowed: false;
  workbookId: string;
  workbookRevision: number;
  schemaFields: Array<{ key: string; labelVi: string; labelEn: string; required: boolean }>;
  fanpagesCount: number;
  publishHistoryCount: number;
  status: string;
  noteVi: string;
  noteEn: string;
}

export async function fetchConnectRegistry() {
  return authFetchJson<ConnectRegistryResponse>('/api/connect/registry', { method: 'GET' });
}

export async function testConnectEntry(connectionId: string) {
  return authFetchJson<ConnectTestResponse>('/api/connect/test', {
    method: 'POST',
    body: JSON.stringify({ connectionId }),
  });
}

export async function fetchConnectAudit(limit = 30) {
  return authFetchJson<ConnectAuditResponse>(`/api/connect/audit?limit=${encodeURIComponent(String(limit))}`, {
    method: 'GET',
  });
}

export async function issueConnectCredential(payload: {
  label: string;
  appId: string;
  workspaceId: string;
  orgId: string;
  allowedWorkbookIds?: string[];
  scopes: string[];
  ttlDays?: number;
}) {
  return authFetchJson<ConnectIssueCredentialResponse>('/api/connect/credentials', {
    method: 'POST',
    body: JSON.stringify({ action: 'issue', ...payload }),
  });
}

export async function revokeConnectCredential(credentialId: string) {
  return authFetchJson<{ ok: true; revoked: boolean; credentialId: string }>('/api/connect/credentials', {
    method: 'POST',
    body: JSON.stringify({ action: 'revoke', credentialId }),
  });
}

export async function runConnectAutomationDryRun(payload: {
  workflowId: string;
  name: string;
  workspaceId: string;
  trigger: 'schedule' | 'webhook' | 'data_change' | 'manual';
  actionKind: 'internal_notification' | 'sheet_append_contract' | 'external_webhook';
  requiresApprovalGate: boolean;
  conditionField?: string;
  conditionEquals?: string;
  payload: Record<string, unknown>;
  dryRun?: boolean;
}) {
  return authFetchJson<ConnectAutomationRunResponse>('/api/connect/automation/run', {
    method: 'POST',
    body: JSON.stringify({ ...payload, dryRun: payload.dryRun ?? true }),
  });
}

export async function fetchSheetWorkbooksV1(workspaceId: string) {
  return authFetchJson<{ ok: true; apiVersion: 'v1'; workbooks: SheetWorkbookSummary[]; persistenceMode: string }>(
    `/api/sheets/v1/workbooks?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: 'GET' }
  );
}

export async function exportSheetCsvV1(payload: { workspaceId: string; workbookId: string; sheetName: string }) {
  return authFetchJson<{ ok: true; csv: string; revision: number; formulaInjectionProtected: boolean }>(
    '/api/sheets/v1/csv',
    { method: 'POST', body: JSON.stringify({ action: 'export', ...payload }) }
  );
}

export async function previewSheetTwoWaySyncV1(payload: {
  workspaceId: string;
  workbookId: string;
  sheetName: string;
  keyColumn: string;
  sourceSystem: 'google_sheets' | 'socivi' | 'external_api';
  policy: 'prefer_vinasheet' | 'prefer_source' | 'manual_review';
  incomingRows: Array<Record<string, unknown>>;
}) {
  return authFetchJson<SheetSyncPreviewResponse>('/api/sheets/v1/sync-preview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSociviSchemaV1(workspaceId = 'ws_socivi') {
  return authFetchJson<SociviSchemaResponse>(
    `/api/connect/socivi/schema?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: 'GET' }
  );
}

export interface DriveDocsConnectV1Response {
  ok: true;
  apiVersion: 'v1';
  workspaceId: string;
  status: 'UNVERIFIED' | 'DEGRADED' | 'MISSING';
  missingEnvKeys: string[];
  summary: {
    apiVersion: 'v1';
    storageProvider: string;
    bucketCapMb: number;
    endpoints: string[];
    capabilities: string[];
    sharingPolicy: string;
    templates: Array<{ templateId: string; module: string; nameVi: string; nameEn: string; category: string }>;
    auditRetentionDays: number;
  };
  recentAudits: ConnectAuditEntry[];
}

export interface TimHubConnectV1Response {
  ok: true;
  workspaceId: string;
  apiVersion: 'v1';
  appId: 'tim_tech_hub';
  status: 'CONTRACT_VERIFIED' | 'NOT_CONNECTED';
  missingEnvKeys: string[];
  supportedResources: string[];
  webhookHeaders: { signature: string; timestamp: string; maxReplaySkewSec: number };
  noteVi: string;
  noteEn: string;
  recentAudits: ConnectAuditEntry[];
}

export interface SociviControlledSyncResponse {
  ok: boolean;
  apiVersion: 'v1';
  dryRun: boolean;
  persistenceMode: string;
  autoPublishAllowed: false;
  workbookRevision?: number;
  revision?: number;
  batch: {
    ok: boolean;
    addedPostIds: string[];
    updatedPostIds: string[];
    skippedDuplicates: string[];
    blockedPublishedTransitions: Array<{ postId: string; currentStatus: string; nextStatus: string; reason: string }>;
    validationErrorCount: number;
  };
}

export async function fetchDriveDocsConnectV1(workspaceId = 'default') {
  return authFetchJson<DriveDocsConnectV1Response>(
    `/api/connect/drive-docs/v1?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: 'GET' }
  );
}

export async function fetchTimTechHubConnectV1(workspaceId = 'default') {
  return authFetchJson<TimHubConnectV1Response>(
    `/api/connect/tim-hub/v1?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: 'GET' }
  );
}

export async function runSociviControlledSyncV1(payload: {
  workspaceId?: string;
  workbookId?: string;
  sheetName?: string;
  dryRun?: boolean;
  expectedRevision?: number;
  idempotencyKey?: string;
  incomingRows: Array<Record<string, unknown>>;
}) {
  return authFetchJson<SociviControlledSyncResponse>('/api/connect/socivi/sync-apply', {
    method: 'POST',
    body: JSON.stringify({ ...payload, dryRun: payload.dryRun ?? true }),
  });
}

