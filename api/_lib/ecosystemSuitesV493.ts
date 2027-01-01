/**
 * VinaOffice AI V4.9.2–V4.9.4 — VinaDrive, VinaDocs, TIM Tech Hub & Operational Excellence Contracts
 *
 * Pure Node 22/24 ESM compatible (zero extra deps).
 * Reuses existing Supabase private storage (`vinaoffice-files`), Firestore metadata, and
 * TIM Ecosystem Connect contracts without inventing fake LIVE statuses.
 */

import {
  createCrossAppReference,
  detectProjectDependencyCycle,
  summarizeProjectProgress,
  type ProjectTaskContract,
  type TimEcosystemAppId,
} from './timEcosystemConnect.ts';

// ---- 02. VinaDrive & VinaDocs Connect V1 Contracts ----
export interface DriveDocsTemplateItem {
  templateId: string;
  module: 'vinadocs' | 'vinadrive' | 'vinasheet';
  nameVi: string;
  nameEn: string;
  apiVersion: 'v1';
  category: 'operations' | 'finance' | 'social' | 'project';
}

export const DRIVE_DOCS_TEMPLATE_CATALOG: readonly DriveDocsTemplateItem[] = [
  {
    templateId: 'tpl_socivi_master_v1',
    module: 'vinasheet',
    nameVi: 'Master Data nội dung & lịch đăng SOCIVI',
    nameEn: 'SOCIVI Content Master Data & Schedule',
    apiVersion: 'v1',
    category: 'social',
  },
  {
    templateId: 'tpl_payment_request_v1',
    module: 'vinadocs',
    nameVi: 'Đề nghị thanh toán / tạm ứng nội bộ',
    nameEn: 'Internal Payment / Advance Request',
    apiVersion: 'v1',
    category: 'finance',
  },
  {
    templateId: 'tpl_project_brief_v1',
    module: 'vinadocs',
    nameVi: 'Hồ sơ khởi động dự án (TIM TECH HUB)',
    nameEn: 'Project Charter Brief (TIM TECH HUB)',
    apiVersion: 'v1',
    category: 'project',
  },
  {
    templateId: 'tpl_asset_pack_v1',
    module: 'vinadrive',
    nameVi: 'Thư mục tài nguyên truyền thông có ACL',
    nameEn: 'ACL-Protected Campaign Asset Folder',
    apiVersion: 'v1',
    category: 'operations',
  },
];

export interface DriveDocsCapabilitiesSummary {
  apiVersion: 'v1';
  storageProvider: 'supabase_private_bucket';
  bucketCapMb: 10;
  endpoints: readonly string[];
  capabilities: readonly string[];
  sharingPolicy: 'per_file_acl_only_no_blanket_workspace_access';
  templates: readonly DriveDocsTemplateItem[];
  auditRetentionDays: 365;
}

export function buildDriveDocsConnectSummary(env: NodeJS.ProcessEnv = process.env): {
  status: 'UNVERIFIED' | 'DEGRADED' | 'MISSING';
  missingEnvKeys: string[];
  summary: DriveDocsCapabilitiesSummary;
} {
  const required = ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY'];
  const missing = required.filter((k) => !String(env[k] || '').trim());
  const status: 'UNVERIFIED' | 'DEGRADED' | 'MISSING' =
    missing.length === 0 ? 'UNVERIFIED' : missing.length < required.length ? 'DEGRADED' : 'MISSING';

  return {
    status,
    missingEnvKeys: missing,
    summary: {
      apiVersion: 'v1',
      storageProvider: 'supabase_private_bucket',
      bucketCapMb: 10,
      endpoints: [
        '/api/storage/upload-init',
        '/api/storage/upload-complete',
        '/api/storage/download-url',
        '/api/storage/list',
        '/api/storage/acl',
        '/api/storage/delete',
        '/api/connect/drive-docs/v1',
      ],
      capabilities: [
        'files_and_folders_metadata',
        'document_metadata_and_revisions',
        'signed_upload_download_single_use_intent',
        'search_and_templates',
        'scoped_cross_app_references',
        'per_file_acl_sharing',
        'audit_logs',
      ],
      sharingPolicy: 'per_file_acl_only_no_blanket_workspace_access',
      templates: DRIVE_DOCS_TEMPLATE_CATALOG,
      auditRetentionDays: 365,
    },
  };
}

export function issueDriveOrDocReference(params: {
  kind: 'drive_file' | 'vinadoc';
  resourceId: string;
  workspaceId: string;
  allowedAppId: TimEcosystemAppId;
  accessLevel?: 'read' | 'comment';
  createdByUid: string;
  ttlHours?: number;
}) {
  return createCrossAppReference(params);
}

// ---- 04. TIM TECH HUB Integration V1 Contracts (Never Claims LIVE Without Remote Probe) ----
export interface TimHubProjectContract {
  projectId: string;
  name: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed';
  ownerUid: string;
  milestones: Array<{ milestoneId: string; title: string; dueDateIso: string; done: boolean }>;
  tasks: ProjectTaskContract[];
  docsRefIds: string[];
}

export function buildTimTechHubIntegrationSummary(env: NodeJS.ProcessEnv = process.env): {
  apiVersion: 'v1';
  appId: 'tim_tech_hub';
  status: 'CONTRACT_VERIFIED' | 'NOT_CONNECTED';
  missingEnvKeys: string[];
  supportedResources: readonly string[];
  webhookHeaders: { signature: string; timestamp: string; maxReplaySkewSec: number };
  contractChecks: {
    sampleProgress: ReturnType<typeof summarizeProjectProgress>;
    cycleDetected: boolean;
  };
  noteVi: string;
  noteEn: string;
} {
  const required = ['TIM_HUB_WEBHOOK_SECRET', 'TIM_HUB_API_URL'];
  const missing = required.filter((k) => !String(env[k] || '').trim());
  const sampleTasks: ProjectTaskContract[] = [
    { taskId: 't_contract_1', milestoneId: 'm1', ownerUid: 'contract', title: 'Registry contract', status: 'done', dependsOn: [] },
    { taskId: 't_contract_2', milestoneId: 'm1', ownerUid: 'contract', title: 'Milestone sync contract', status: 'in_progress', dependsOn: ['t_contract_1'] },
  ];
  return {
    apiVersion: 'v1',
    appId: 'tim_tech_hub',
    status: missing.length === 0 ? 'CONTRACT_VERIFIED' : 'NOT_CONNECTED',
    missingEnvKeys: missing,
    supportedResources: [
      'project_registry',
      'milestones',
      'tasks',
      'project_status',
      'progress_updates',
      'documentation_refs',
      'notifications',
      'resource_health',
      'integration_logs',
    ],
    webhookHeaders: {
      signature: 'x-timhub-signature',
      timestamp: 'x-timhub-timestamp',
      maxReplaySkewSec: 300,
    },
    contractChecks: {
      sampleProgress: summarizeProjectProgress(sampleTasks),
      cycleDetected: detectProjectDependencyCycle(sampleTasks) !== null,
    },
    noteVi:
      missing.length === 0
        ? 'Hợp đồng TIM TECH HUB v1 đã sẵn sàng và có biến môi trường. Chưa thực hiện kết nối live từ xa nên giữ CONTRACT_VERIFIED.'
        : 'Chưa cấu hình endpoint/secret của TIM TECH HUB nên trạng thái trung thực là NOT_CONNECTED.',
    noteEn:
      missing.length === 0
        ? 'TIM TECH HUB v1 contract ready with env keys present. No verified remote ping yet, keeping CONTRACT_VERIFIED.'
        : 'TIM TECH HUB endpoint/secret not configured yet; honestly reported as NOT_CONNECTED.',
  };
}

// ---- 06. Operational Excellence: Backup & Recovery Procedures Metadata ----
export interface BackupRecoveryStep {
  id: string;
  target: 'firestore_named_db' | 'supabase_storage' | 'vercel_serverless' | 'vinasheet_revisions';
  procedureVi: string;
  procedureEn: string;
  rpoNote: string;
}

export const BACKUP_RECOVERY_PROCEDURES: readonly BackupRecoveryStep[] = [
  {
    id: 'bk_firestore',
    target: 'firestore_named_db',
    procedureVi: 'Xuất định kỳ database định danh hiện tại bằng gcloud/Firebase export; giữ nguyên documents gốc trước mọi migration.',
    procedureEn: 'Export the existing named Firestore database periodically; preserve original documents prior to any migration.',
    rpoNote: 'Zero destructive migration; additive fields only.',
  },
  {
    id: 'bk_vinasheet_rev',
    target: 'vinasheet_revisions',
    procedureVi: 'Mỗi thao tác API ghi thêm bản ghi bất biến trong documents/{id}/revisions/rev_{n} và apiReceipts để khôi phục theo phiên bản.',
    procedureEn: 'Every API mutation appends immutable revisions under documents/{id}/revisions/rev_{n} plus apiReceipts for rollback.',
    rpoNote: 'Per-revision atomic rollback via parentRevision.',
  },
  {
    id: 'bk_supabase',
    target: 'supabase_storage',
    procedureVi: 'Bucket vinaoffice-files giữ chế độ private; kiểm tra rác mồ côi bằng /api/storage/cleanup-orphans (owner-admin).',
    procedureEn: 'Keep vinaoffice-files private; audit orphaned blobs via owner-admin /api/storage/cleanup-orphans.',
    rpoNote: 'Per-file ACL preserved in Firestore storageObjects.',
  },
  {
    id: 'bk_vercel',
    target: 'vercel_serverless',
    procedureVi: 'Giữ đúng 12/12 serverless functions; rollback nhanh bằng Vercel Instant Rollback hoặc revert rewrite trong vercel.json.',
    procedureEn: 'Maintain exact 12/12 serverless functions; rollback immediately via Vercel Instant Rollback or vercel.json rewrites.',
    rpoNote: 'Web deployment decoupled from Desktop release.',
  },
];
