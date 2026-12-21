export type WorkspaceScope = 'personal' | 'company' | 'department' | 'project';

export interface WorkspaceScopeMeta {
  id: WorkspaceScope;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  defaultVisibility: 'private' | 'company' | 'department' | 'project';
}

export const WORKSPACE_SCOPES: WorkspaceScopeMeta[] = [
  {
    id: 'personal',
    labelVi: 'Cá nhân',
    labelEn: 'Personal',
    descriptionVi: 'Tài liệu riêng tư, bản nháp, ghi chú và kho lưu trữ cá nhân',
    descriptionEn: 'Private documents, drafts, notes, and personal archive',
    defaultVisibility: 'private',
  },
  {
    id: 'company',
    labelVi: 'Công ty',
    labelEn: 'Company',
    descriptionVi: 'Quy chế, biểu mẫu chuẩn, thông báo VinaBook và hồ sơ toàn công ty',
    descriptionEn: 'Policies, standard templates, VinaBook news, and company-wide docs',
    defaultVisibility: 'company',
  },
  {
    id: 'department',
    labelVi: 'Phòng ban',
    labelEn: 'Department',
    descriptionVi: 'Dữ liệu, quy trình trình duyệt và trao đổi nội bộ theo phòng ban',
    descriptionEn: 'Department spreadsheets, approval workflows, and team channels',
    defaultVisibility: 'department',
  },
  {
    id: 'project',
    labelVi: 'Dự án',
    labelEn: 'Project',
    descriptionVi: 'Liên kết tài liệu, cuộc họp VinaMeet, đầu việc VinaTask và chat dự án',
    descriptionEn: 'Cross-linked docs, VinaMeet meetings, VinaTask items, and project chat',
    defaultVisibility: 'project',
  },
];

export type LinkedEntityKind = 'doc' | 'meeting' | 'task' | 'chat' | 'approval';

export interface CrossLinkedEntity {
  kind: LinkedEntityKind;
  id: string;
  title: string;
  scope: WorkspaceScope;
  updatedAt?: number;
}

export interface WorkspaceFilterState {
  scope: WorkspaceScope | 'all';
  favoritesOnly: boolean;
  recentOnly: boolean;
  query: string;
}

export function resolveWorkspaceScopeForDoc(doc: {
  shareMode?: string;
  folder?: string;
  department?: string;
  projectId?: string;
}): WorkspaceScope {
  if (doc.projectId || /dự án|project/i.test(doc.folder || '')) return 'project';
  if (doc.department || /phòng|hcns|kế toán|kinh doanh|it|dept/i.test(doc.folder || '')) return 'department';
  if (doc.shareMode === 'team' || doc.shareMode === 'public' || doc.shareMode === 'link') return 'company';
  return 'personal';
}
