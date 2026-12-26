/**
 * VinaMail 360 — Deterministic Isolated Demo Dataset Generator
 *
 * Exact VO-UMP-MAIL-01 specification (all reserved .example domains — NEVER delivers real email):
 * - 15 simulated email accounts across 8 simulated providers
 * - 9 demo organizations (TIM Group, ROAR Coffee, NEXO ERP, VinaOffice, BizBox, NTrip, Nestra, Bakera, SOCIVI)
 * - 20 departments
 * - 30 users
 * - 2,000 realistic Vietnamese & English email messages
 * - 300 threaded conversations
 * - 150 contacts
 * - 100 calendar events
 * - 80 tasks
 * - 100 safe sample attachment references
 * - 20 automation rules
 * - 30 email templates
 * - 10 shared inboxes
 */

import type {
  MailAccount,
  MailAccountGroup,
  MailAttachment,
  MailCalendarEvent,
  MailContact,
  MailDepartment,
  MailInternalComment,
  MailMessage,
  MailNotification,
  MailOrganization,
  MailProviderType,
  MailRule,
  MailSharedInbox,
  MailSignature,
  MailTask,
  MailTemplate,
  MailUser,
} from './types.ts';

export interface VinaMailDemoDataset {
  isDemoData: true;
  generatedAtMs: number;
  organizations: MailOrganization[];
  departments: MailDepartment[];
  users: MailUser[];
  groups: MailAccountGroup[];
  accounts: MailAccount[];
  sharedInboxes: MailSharedInbox[];
  messages: MailMessage[];
  comments: MailInternalComment[];
  contacts: MailContact[];
  calendarEvents: MailCalendarEvent[];
  tasks: MailTask[];
  attachments: MailAttachment[];
  rules: MailRule[];
  templates: MailTemplate[];
  signatures: MailSignature[];
  notifications: MailNotification[];
}

const DEMO_BASE_MS = Date.UTC(2026, 11, 26, 8, 0, 0);

const ORG_SPECS: Array<{ name: string; slug: string; color: string; logo: string }> = [
  { name: 'TIM Group', slug: 'tim-group', color: '#2563eb', logo: 'TG' },
  { name: 'ROAR Coffee', slug: 'roar-coffee', color: '#b45309', logo: 'RC' },
  { name: 'NEXO ERP', slug: 'nexo-erp', color: '#4f46e5', logo: 'NX' },
  { name: 'VinaOffice', slug: 'vinaoffice', color: '#0d9488', logo: 'VO' },
  { name: 'BizBox', slug: 'bizbox', color: '#7c3aed', logo: 'BB' },
  { name: 'NTrip', slug: 'ntrip', color: '#0284c7', logo: 'NT' },
  { name: 'Nestra', slug: 'nestra', color: '#059669', logo: 'NS' },
  { name: 'Bakera', slug: 'bakera', color: '#dc2626', logo: 'BK' },
  { name: 'SOCIVI', slug: 'socivi', color: '#475569', logo: 'SC' },
];

const EIGHT_PROVIDERS: MailProviderType[] = [
  'gmail',
  'google_workspace',
  'outlook',
  'microsoft_365',
  'yahoo',
  'zoho',
  'icloud',
  'imap_smtp',
];

const ACCOUNT_COLORS = [
  '#2563eb', '#0d9488', '#7c3aed', '#d97706', '#dc2626',
  '#0284c7', '#059669', '#4f46e5', '#be185d', '#475569',
  '#0891b2', '#65a30d', '#ca8a04', '#9333ea', '#e11d48',
];

const SCENARIO_TEMPLATES = [
  {
    cat: 'sales',
    subjVi: 'Yêu cầu báo giá gói triển khai doanh nghiệp Q1/2027',
    bodyVi: 'Xin chào đội ngũ Kinh doanh,\n\nChúng tôi muốn tìm hiểu gói triển khai cho 65 nhân sự trong quý 1/2027. Vui lòng gửi báo giá chi tiết kèm lộ trình đào tạo.\n\nTrân trọng,',
    label: 'Kinh doanh',
  },
  {
    cat: 'support',
    subjVi: 'Hỗ trợ kỹ thuật: Đồng bộ dữ liệu kho hàng chi nhánh Đà Nẵng',
    bodyVi: 'Chào bộ phận CSKH,\n\nTài khoản vận hành chi nhánh Đà Nẵng gặp độ trễ đồng bộ lúc 09:15. Nhờ anh/chị kiểm tra giúp log hệ thống.\n\nCảm ơn nhiều,',
    label: 'Hỗ trợ',
  },
  {
    cat: 'po',
    subjVi: 'Đơn đặt hàng #PO-2026-884 — Xác nhận giao hàng đợt 2',
    bodyVi: 'Kính gửi nhà cung cấp,\n\nĐính kèm đơn đặt hàng đợt 2. Đề nghị xác nhận tiến độ giao trước ngày thứ Sáu để bộ phận kho sắp xếp nhân lực.',
    label: 'Mua hàng',
  },
  {
    cat: 'quote',
    subjVi: 'Báo giá chính thức thiết bị & dịch vụ bảo trì năm 2027',
    bodyVi: 'Gửi quý công ty bản báo giá đã cập nhật chiết khấu 8% theo thỏa thuận hợp tác chiến lược. Hiệu lực báo giá trong 15 ngày làm việc.',
    label: 'Báo giá',
  },
  {
    cat: 'meeting',
    subjVi: 'Thư mời họp: Rà soát OKR quý IV & kế hoạch mở rộng hệ sinh thái',
    bodyVi: 'Kính mời anh/chị tham dự cuộc họp trực tuyến lúc 09:30 thứ Ba tuần tới qua VinaMeet. Vui lòng chuẩn bị số liệu KPI mới nhất.',
    label: 'Lịch họp',
  },
  {
    cat: 'hr',
    subjVi: 'Hồ sơ ứng tuyển vị trí Product Manager — Phỏng vấn vòng 2',
    bodyVi: 'Chào phòng Nhân sự,\n\nTôi xác nhận tham gia buổi phỏng vấn vòng 2 theo lịch hẹn. Tôi đã đính kèm portfolio dự án gần nhất.',
    label: 'Tuyển dụng',
  },
  {
    cat: 'project',
    subjVi: 'Cập nhật tiến độ Sprint 18: Hoàn thiện module báo cáo đa chi nhánh',
    bodyVi: 'Team cập nhật nhanh: 92% task đã chuyển sang trạng thái kiểm thử. Cần chốt tiêu chí nghiệm thu bảo mật trước 17:00 hôm nay.',
    label: 'Dự án',
  },
  {
    cat: 'internal',
    subjVi: 'Thông báo nội bộ: Lịch trực kỹ thuật dịp nghỉ lễ',
    bodyVi: 'Gửi toàn thể cán bộ nhân viên lịch trực kỹ thuật và đầu mối liên hệ khẩn cấp trong kỳ nghỉ lễ sắp tới.',
    label: 'Nội bộ',
  },
  {
    cat: 'invoice',
    subjVi: 'Thông báo phát hành hóa đơn điện tử VAT kỳ tháng 12/2026',
    bodyVi: 'Hệ thống đã phát hành hóa đơn điện tử GTGT cho hợp đồng dịch vụ kỳ tháng 12/2026. Vui lòng kiểm tra mã số thuế và lưu trữ chứng từ.',
    label: 'Hóa đơn',
  },
  {
    cat: 'supplier',
    subjVi: 'Supplier Update: Q1 raw material lead time & logistics schedule',
    bodyVi: 'Dear Procurement Team,\n\nPlease find our updated Q1 shipping lead times and revised container schedule attached for your planning.',
    label: 'Nhà cung cấp',
  },
  {
    cat: 'newsletter',
    subjVi: 'Bản tin tuần: Xu hướng số hóa văn phòng Việt Nam 2027',
    bodyVi: 'Tổng hợp 5 xu hướng tự động hóa quy trình, bảo mật email đa tài khoản và cộng tác không giấy tờ dành cho SME Việt.',
    label: 'Bản tin',
  },
  {
    cat: 'spam',
    subjVi: '[MÔ PHỎNG SPAM] Urgent action required: Verify password immediately',
    bodyVi: 'This is a simulated phishing/spam indicator test using http://198.51.100.10/verify?bit.ly=demo. Do NOT click real links.',
    label: 'Cảnh báo',
  },
];

const FIRST_NAMES = ['Minh', 'Lan', 'Hùng', 'Trang', 'Nam', 'Hà', 'Tuấn', 'Ngọc', 'Quang', 'Thảo', 'Khoa', 'Yến'];
const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];

function fullNameAt(i: number): string {
  return `${LAST_NAMES[i % LAST_NAMES.length]} ${FIRST_NAMES[(i * 3 + Math.floor(i / 4)) % FIRST_NAMES.length]}`;
}

export function buildVinaMailDemoDataset(): VinaMailDemoDataset {
  const ownerUid = 'demo_user_owner';

  const organizations: MailOrganization[] = ORG_SPECS.map((o, i) => ({
    id: `org_demo_${i + 1}`,
    name: o.name,
    slug: o.slug,
    brandColor: o.color,
    logoText: o.logo,
    domain: `${o.slug}.example`,
    isDemo: true,
    aiEnabled: true,
    externalRecipientWarning: true,
    retentionDays: 365,
    accountQuota: 50,
  }));

  const deptNames = ['Điều hành', 'Kinh doanh', 'CSKH', 'Kế toán', 'Nhân sự', 'Kỹ thuật', 'Marketing', 'Mua hàng', 'Vận hành', 'Pháp chế'];
  const departments: MailDepartment[] = Array.from({ length: 20 }, (_, i) => {
    const org = organizations[i % organizations.length];
    const dn = deptNames[i % deptNames.length];
    return {
      id: `dept_demo_${i + 1}`,
      orgId: org.id,
      name: `${dn} (${org.logoText})`,
      code: `${org.logoText}-D${i + 1}`,
    };
  });

  const roleCycle = ['org_owner', 'org_admin', 'department_manager', 'mailbox_admin', 'team_member', 'auditor'] as const;
  const users: MailUser[] = Array.from({ length: 30 }, (_, i) => {
    const org = organizations[i % organizations.length];
    const dept = departments[i % departments.length];
    return {
      id: `user_demo_${i + 1}`,
      name: fullNameAt(i),
      email: `member${i + 1}@${org.domain}`,
      orgId: org.id,
      departmentId: dept.id,
      role: i === 0 ? 'platform_admin' : roleCycle[i % roleCycle.length],
      avatarColor: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length],
      title: i === 0 ? 'Giám đốc Điều hành' : `Chuyên viên ${deptNames[i % deptNames.length]}`,
    };
  });

  const groups: MailAccountGroup[] = [
    { id: 'grp_personal', ownerUid, name: 'Cá nhân', kind: 'personal', color: '#0d9488', order: 0 },
    { id: 'grp_business', ownerUid, name: 'Kinh doanh', kind: 'business', color: '#2563eb', order: 1 },
    { id: 'grp_dept', ownerUid, name: 'Phòng ban', kind: 'department', color: '#7c3aed', order: 2 },
    { id: 'grp_brands', ownerUid, name: 'Thương hiệu (9 Brand)', kind: 'brand', color: '#b45309', order: 3 },
    { id: 'grp_projects', ownerUid, name: 'Dự án trọng điểm', kind: 'project', color: '#0284c7', order: 4 },
    { id: 'grp_customers', ownerUid, name: 'Khách hàng VIP', kind: 'customer', color: '#dc2626', order: 5 },
  ];

  const accountSpecs: Array<{ label: string; local: string; orgIdx: number; groupIdx: number; provIdx: number; status?: MailAccount['status'] }> = [
    { label: 'Nghĩa Cá nhân (Gmail)', local: 'nghia.personal', orgIdx: 0, groupIdx: 0, provIdx: 0 },
    { label: 'TIM Group CEO (Workspace)', local: 'ceo', orgIdx: 0, groupIdx: 1, provIdx: 1 },
    { label: 'ROAR Coffee Brand', local: 'brand', orgIdx: 1, groupIdx: 3, provIdx: 1 },
    { label: 'NEXO ERP Sales', local: 'sales', orgIdx: 2, groupIdx: 1, provIdx: 3 },
    { label: 'VinaOffice Support', local: 'support', orgIdx: 3, groupIdx: 2, provIdx: 3 },
    { label: 'BizBox Ops (Outlook)', local: 'ops', orgIdx: 4, groupIdx: 1, provIdx: 2 },
    { label: 'NTrip Booking (Zoho)', local: 'booking', orgIdx: 5, groupIdx: 3, provIdx: 5 },
    { label: 'Nestra CSKH', local: 'cskh', orgIdx: 6, groupIdx: 5, provIdx: 5 },
    { label: 'Bakera Orders', local: 'orders', orgIdx: 7, groupIdx: 3, provIdx: 7 },
    { label: 'SOCIVI Finance', local: 'accounting', orgIdx: 8, groupIdx: 2, provIdx: 3 },
    { label: 'TIM HR Recruitment', local: 'hr', orgIdx: 0, groupIdx: 2, provIdx: 2 },
    { label: 'ROAR Supply (IMAP)', local: 'supply', orgIdx: 1, groupIdx: 4, provIdx: 7, status: 'needs_reconnect' },
    { label: 'VinaOffice Marketing', local: 'marketing', orgIdx: 3, groupIdx: 3, provIdx: 4 },
    { label: 'NEXO Partner (iCloud)', local: 'partner', orgIdx: 2, groupIdx: 5, provIdx: 6 },
    { label: 'TIM Info General', local: 'info', orgIdx: 0, groupIdx: 2, provIdx: 0 },
  ];

  const accounts: MailAccount[] = accountSpecs.map((spec, i) => {
    const org = organizations[spec.orgIdx];
    const provider = EIGHT_PROVIDERS[spec.provIdx];
    const email = `${spec.local}@${org.domain}`;
    return {
      id: `acc_demo_${i + 1}`,
      ownerUid,
      orgId: org.id,
      departmentId: departments[i % departments.length].id,
      workspaceName: org.name,
      groupId: groups[spec.groupIdx].id,
      displayName: spec.label,
      email,
      provider,
      authMethod: provider === 'imap_smtp' ? 'imap_smtp_tls' : provider === 'yahoo' || provider === 'icloud' ? 'app_password' : 'oauth2_pkce',
      avatarText: org.logoText,
      color: ACCOUNT_COLORS[i],
      order: i,
      isDefaultSender: i === 1,
      signatureId: `sig_demo_${(i % 6) + 1}`,
      replyTo: email,
      status: spec.status || 'connected',
      lastSyncAtMs: DEMO_BASE_MS - i * 180_000,
      syncIntervalMinutes: 5,
      syncCursor: `demo_cursor_${i + 1}_100`,
      syncPaused: false,
      notificationsEnabled: true,
      storageUsedMb: 120 + i * 95,
      storageLimitMb: 15_360,
      imapHost: provider === 'imap_smtp' ? `imap.${org.domain}` : undefined,
      imapPort: provider === 'imap_smtp' ? 993 : undefined,
      smtpHost: provider === 'imap_smtp' ? `smtp.${org.domain}` : undefined,
      smtpPort: provider === 'imap_smtp' ? 465 : undefined,
      identities: [
        {
          id: `id_${i + 1}_main`,
          accountId: `acc_demo_${i + 1}`,
          displayName: spec.label,
          email,
          isDefault: true,
          providerVerified: true,
        },
      ],
      unreadCount: 0,
      isDemo: true,
    };
  });

  const sharedInboxSpecs = [
    'sales', 'support', 'info', 'orders', 'accounting',
    'hr', 'marketing', 'partners', 'logistics', 'vip-care',
  ];
  const sharedInboxes: MailSharedInbox[] = sharedInboxSpecs.map((handle, i) => {
    const org = organizations[i % organizations.length];
    return {
      id: `shared_demo_${i + 1}`,
      orgId: org.id,
      name: `${handle.toUpperCase()} — ${org.name}`,
      email: `${handle}@${org.domain}`,
      departmentId: departments[i % departments.length].id,
      memberUserIds: [users[0].id, users[(i + 1) % 30].id, users[(i + 2) % 30].id],
      slaResponseMinutes: 60 + (i % 4) * 30,
      color: ACCOUNT_COLORS[(i + 2) % ACCOUNT_COLORS.length],
      openCount: 0,
      pendingCount: 0,
      resolvedCount: 0,
    };
  });

  const attachments: MailAttachment[] = [];
  const messages: MailMessage[] = [];
  const unreadByAccount = new Map<string, number>();

  // Generate 2,000 messages across 300 threaded conversations
  for (let i = 0; i < 2000; i += 1) {
    const threadIndex = i % 300;
    const threadId = `thr_demo_${threadIndex + 1}`;
    const acc = accounts[(threadIndex + (i < 15 ? i : 0)) % accounts.length];
    const scenario = SCENARIO_TEMPLATES[(threadIndex + (i % 3)) % SCENARIO_TEMPLATES.length];
    const isOutbound = i % 7 === 0;
    const isSpam = scenario.cat === 'spam' && i % 2 === 0;
    const folder: MailMessage['folder'] = isSpam
      ? 'spam'
      : i % 43 === 0
      ? 'drafts'
      : i % 37 === 0
      ? 'scheduled'
      : i % 31 === 0
      ? 'snoozed'
      : i % 19 === 0
      ? 'archive'
      : i % 29 === 0
      ? 'trash'
      : isOutbound
      ? 'sent'
      : 'inbox';

    const read = folder === 'sent' || folder === 'archive' || i >= 120 || i % 3 === 0;
    const receivedAtMs = DEMO_BASE_MS - i * 420_000;
    const senderIdx = (i + threadIndex) % 30;
    const senderName = isOutbound ? acc.displayName : fullNameAt(senderIdx);
    const senderEmail = isOutbound ? acc.email : `contact${senderIdx + 1}@partner${(senderIdx % 6) + 1}.example`;

    const msgAttachments: MailAttachment[] = [];
    if (attachments.length < 100 && i % 16 === 0) {
      const extCycle = [
        { ext: 'pdf', mime: 'application/pdf', name: 'Hop-dong-chao-gia' },
        { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: 'Bang-bao-gia-chi-tiet' },
        { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'Bien-ban-hop' },
        { ext: 'png', mime: 'image/png', name: 'Anh-hoa-don-mau' },
        { ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', name: 'Slide-gioi-thieu' },
      ];
      const pick = extCycle[attachments.length % extCycle.length];
      const att: MailAttachment = {
        id: `att_demo_${attachments.length + 1}`,
        messageId: `msg_demo_${i + 1}`,
        accountId: acc.id,
        orgId: acc.orgId,
        filename: `${pick.name}-${attachments.length + 1}.${pick.ext}`,
        mimeType: pick.mime,
        sizeBytes: 120_000 + (attachments.length % 10) * 185_000,
        safePreview: true,
        malwareStatus: 'clean_demo',
        projectTag: `PRJ-${(threadIndex % 8) + 1}`,
        createdAtMs: receivedAtMs,
        senderEmail,
      };
      attachments.push(att);
      msgAttachments.push(att);
    }

    const sharedInbox = i % 11 === 0 ? sharedInboxes[threadIndex % sharedInboxes.length] : undefined;
    const sharedStatus = sharedInbox
      ? (['open', 'pending', 'in_progress', 'resolved'] as const)[i % 4]
      : undefined;

    if (!read && folder === 'inbox') {
      unreadByAccount.set(acc.id, (unreadByAccount.get(acc.id) || 0) + 1);
    }
    if (sharedInbox) {
      if (sharedStatus === 'open' || sharedStatus === 'in_progress') sharedInbox.openCount += 1;
      else if (sharedStatus === 'pending') sharedInbox.pendingCount += 1;
      else if (sharedStatus === 'resolved') sharedInbox.resolvedCount += 1;
    }

    const bodyText = `${scenario.bodyVi}\n\n[Mã hội thoại: ${threadId} • Môi trường DEMO cô lập]`;
    const bodyHtml = `<p>${scenario.bodyVi.replace(/\n/g, '<br/>')}</p>${
      i % 9 === 0 ? '<img src="https://tracking.example/pixel.gif" alt="demo-pixel" />' : ''
    }<p style="color:#64748b;font-size:12px;">[DEMO • ${threadId}]</p>`;

    messages.push({
      id: `msg_demo_${i + 1}`,
      providerMessageId: `prov_${acc.provider}_${i + 1}`,
      threadId,
      accountId: acc.id,
      orgId: acc.orgId,
      ownerUid,
      folder,
      labels: [scenario.label, ...(i % 15 === 0 ? ['VIP'] : [])],
      from: { name: senderName, email: senderEmail },
      to: [{ name: isOutbound ? fullNameAt(senderIdx) : acc.displayName, email: isOutbound ? `client${senderIdx}@customer.example` : acc.email }],
      cc: i % 12 === 0 ? [{ name: fullNameAt((senderIdx + 2) % 30), email: `cc${senderIdx}@partner.example` }] : [],
      bcc: [],
      replyTo: isSpam ? 'phishing@other-domain.example' : senderEmail,
      subject: `${threadIndex >= 0 && i >= 300 ? 'Re: ' : ''}${scenario.subjVi} (#${threadIndex + 1})`,
      snippet: scenario.bodyVi.replace(/\n+/g, ' ').slice(0, 110),
      bodyHtml,
      bodyText,
      hasRemoteImages: i % 9 === 0,
      read,
      starred: i % 13 === 0,
      flagged: i % 17 === 0,
      important: i % 7 === 0 || scenario.cat === 'po' || scenario.cat === 'invoice',
      sentAtMs: receivedAtMs,
      receivedAtMs,
      scheduledAtMs: folder === 'scheduled' ? DEMO_BASE_MS + (i % 5 + 1) * 3_600_000 : undefined,
      snoozedUntilMs: folder === 'snoozed' ? DEMO_BASE_MS + 14_400_000 : undefined,
      projectTag: `PRJ-${(threadIndex % 8) + 1}`,
      sharedInboxId: sharedInbox?.id,
      assignedToUserId: sharedInbox ? users[(i % 10) + 1].id : undefined,
      assignedDeptId: sharedInbox?.departmentId,
      sharedStatus,
      slaDueAtMs: sharedInbox ? receivedAtMs + sharedInbox.slaResponseMinutes * 60_000 : undefined,
      phishingScore: isSpam ? 80 : 0,
      phishingReasons: isSpam ? ['REPLY_TO_DOMAIN_MISMATCH', 'URGENCY_OR_CREDENTIAL_PRESSURE', 'SUSPICIOUS_SHORT_OR_IP_LINK'] : [],
      attachments: msgAttachments,
      isDemo: true,
      direction: isOutbound ? 'outbound' : 'inbound',
    });
  }

  for (const acc of accounts) {
    acc.unreadCount = unreadByAccount.get(acc.id) || 0;
  }

  const comments: MailInternalComment[] = [
    {
      id: 'cmt_demo_1',
      threadId: 'thr_demo_1',
      authorUserId: users[1].id,
      authorName: users[1].name,
      text: '@member3 Nhờ xác nhận lại mức chiết khấu 8% trước khi gửi khách nhé.',
      mentions: ['member3'],
      createdAtMs: DEMO_BASE_MS - 300_000,
    },
  ];

  const contacts: MailContact[] = Array.from({ length: 150 }, (_, i) => {
    const org = organizations[i % organizations.length];
    return {
      id: `cnt_demo_${i + 1}`,
      orgId: org.id,
      ownerUid,
      scope: (['personal', 'business', 'organization', 'shared'] as const)[i % 4],
      name: `${fullNameAt(i)}${i >= 145 ? '' : ''}`,
      emails: [i >= 147 ? `contact1@partner1.example` : `contact${i + 1}@customer${(i % 10) + 1}.example`],
      phones: [`090${String(1000000 + i * 317).slice(0, 7)}`],
      company: i % 2 === 0 ? `Công ty TNHH ${org.name} Partner ${i % 12 + 1}` : `Tập đoàn ABC ${i % 8 + 1}`,
      jobTitle: ['Trưởng phòng', 'Giám đốc', 'Kế toán trưởng', 'Chuyên viên mua hàng', 'PM'][i % 5],
      group: ['Khách hàng VIP', 'Nhà cung cấp', 'Nội bộ', 'Đối tác'][i % 4],
      tags: i % 5 === 0 ? ['VIP', '2027'] : ['Liên hệ'],
      favorite: i % 9 === 0,
      notes: 'Hồ sơ liên hệ mô phỏng trong Demo Sandbox.',
    };
  });

  const calendarEvents: MailCalendarEvent[] = Array.from({ length: 100 }, (_, i) => {
    const org = organizations[i % organizations.length];
    const startAtMs = DEMO_BASE_MS + (i - 10) * 14_400_000;
    return {
      id: `ev_demo_${i + 1}`,
      orgId: org.id,
      ownerUid,
      calendarName: i % 3 === 0 ? 'Cá nhân' : `Lịch ${org.name}`,
      kind: (['personal', 'business', 'team'] as const)[i % 3],
      title: `Họp ${['OKR quý', 'Báo giá khách hàng', 'Đồng bộ dự án', 'Phỏng vấn ứng viên', 'Rà soát hóa đơn'][i % 5]} #${i + 1}`,
      description: 'Sự kiện đồng bộ mô phỏng từ VinaMail 360.',
      location: i % 2 === 0 ? 'Phòng VinaMeet Trực tuyến' : 'Văn phòng Q.1, TP.HCM',
      startAtMs,
      endAtMs: startAtMs + 3_600_000,
      timezone: 'Asia/Ho_Chi_Minh',
      recurrence: i % 10 === 0 ? 'weekly' : 'none',
      attendees: [users[i % 30].email, users[(i + 3) % 30].email],
      myResponse: (['accepted', 'pending', 'tentative', 'declined'] as const)[i % 4],
      reminderMinutes: 15,
      sourceMessageId: i < 25 ? `msg_demo_${i + 1}` : undefined,
    };
  });

  const tasks: MailTask[] = Array.from({ length: 80 }, (_, i) => {
    const org = organizations[i % organizations.length];
    return {
      id: `tsk_demo_${i + 1}`,
      orgId: org.id,
      ownerUid,
      accountId: accounts[i % accounts.length].id,
      sourceMessageId: `msg_demo_${i + 1}`,
      title: `[Email] ${['Phản hồi báo giá', 'Xác nhận PO', 'Kiểm tra VAT', 'Lên lịch họp', 'Gửi hợp đồng'][i % 5]} #${i + 1}`,
      description: 'Đầu việc tạo từ email trong chế độ Demo cô lập.',
      assigneeUserId: users[i % 15].id,
      priority: (['low', 'medium', 'high', 'urgent'] as const)[i % 4],
      status: (['todo', 'in_progress', 'done'] as const)[i % 3],
      dueAtMs: DEMO_BASE_MS + (i - 12) * 86_400_000 * 0.5,
      attachmentsCount: i % 3 === 0 ? 1 : 0,
      comments: i % 4 === 0 ? ['Đã tiếp nhận xử lý'] : [],
    };
  });

  const rules: MailRule[] = Array.from({ length: 20 }, (_, i) => ({
    id: `rule_demo_${i + 1}`,
    ownerUid,
    orgId: organizations[i % organizations.length].id,
    name: `Quy tắc #${i + 1}: ${['Gắn nhãn hóa đơn VAT', 'Ưu tiên khách VIP', 'Phân loại đơn PO', 'Gom thư bản tin', 'Cảnh báo tệp đính kèm'][i % 5]}`,
    enabled: i < 16,
    priority: i + 1,
    trigger: (['subject_match', 'sender_match', 'has_attachment', 'keyword_match', 'domain_match'] as const)[i % 5],
    conditionValue: ['hóa đơn', 'vip', 'pdf', 'báo giá', '.example'][i % 5],
    action: (['apply_label', 'mark_important', 'create_task', 'notify_user', 'archive'] as const)[i % 5],
    actionValue: ['Hóa đơn', 'high', 'Theo dõi ngay', 'Inbox alert', 'archive'][i % 5],
    autoReplyAuthorized: false,
    runCount: (i + 1) * 4,
  }));

  const tplCats = ['sales', 'customer_service', 'order_confirmation', 'meeting_invitation', 'quotation', 'follow_up', 'recruitment', 'internal', 'custom'] as const;
  const templates: MailTemplate[] = Array.from({ length: 30 }, (_, i) => ({
    id: `tpl_demo_${i + 1}`,
    ownerUid,
    orgId: organizations[i % organizations.length].id,
    name: `Mẫu #${i + 1} — ${['Chào hàng B2B', 'Xác nhận yêu cầu CSKH', 'Xác nhận đơn hàng', 'Mời họp VinaMeet', 'Gửi báo giá', 'Theo dõi sau họp', 'Mời phỏng vấn', 'Thông báo nội bộ', 'Mẫu tùy chỉnh'][i % 9]}`,
    category: tplCats[i % tplCats.length],
    subject: `[{{company}}] Trao đổi về {{topic}}`,
    bodyText: `Kính gửi {{recipientName}},\n\nCảm ơn anh/chị đã quan tâm tới dịch vụ của {{company}}. Chúng tôi gửi thông tin chi tiết về {{topic}}.\n\nTrân trọng,\n{{senderName}}`,
    variables: ['recipientName', 'company', 'topic', 'senderName'],
  }));

  const sigTypes = ['personal', 'business', 'department', 'campaign', 'reply', 'forward'] as const;
  const signatures: MailSignature[] = sigTypes.map((type, i) => ({
    id: `sig_demo_${i + 1}`,
    ownerUid,
    orgId: organizations[i % organizations.length].id,
    accountId: accounts[i].id,
    name: `Chữ ký ${type.toUpperCase()} (${organizations[i % organizations.length].name})`,
    type,
    fullName: 'Tạ Minh Nghĩa',
    position: 'Giám đốc Điều hành',
    company: organizations[i % organizations.length].name,
    phone: '0900 000 000 (Demo)',
    website: `https://${organizations[i % organizations.length].domain}`,
    logoText: organizations[i % organizations.length].logoText,
    socialLinks: 'LinkedIn / Facebook (Demo)',
    disclaimer: 'Email này chứa thông tin mô phỏng DEMO — không có giá trị pháp lý bên ngoài.',
    isDefault: i === 1,
  }));

  const notifications: MailNotification[] = [
    {
      id: 'notif_demo_1',
      orgId: organizations[0].id,
      accountId: accounts[11].id,
      kind: 'connection_failure',
      title: 'Cần kết nối lại ROAR Supply (IMAP)',
      preview: 'Phiên mô phỏng hết hạn — chọn Reconnect trong Quản lý tài khoản.',
      read: false,
      createdAtMs: DEMO_BASE_MS - 120_000,
    },
    {
      id: 'notif_demo_2',
      orgId: organizations[2].id,
      accountId: accounts[3].id,
      kind: 'assigned',
      title: 'Bạn được giao xử lý hội thoại Sales #1',
      preview: 'Yêu cầu báo giá gói triển khai doanh nghiệp Q1/2027',
      read: false,
      createdAtMs: DEMO_BASE_MS - 600_000,
      messageId: 'msg_demo_1',
    },
    {
      id: 'notif_demo_3',
      orgId: organizations[0].id,
      kind: 'mention',
      title: 'Bạn được nhắc tên (@member3)',
      preview: 'Nhờ xác nhận lại mức chiết khấu 8% trước khi gửi khách nhé.',
      read: false,
      createdAtMs: DEMO_BASE_MS - 300_000,
      messageId: 'msg_demo_1',
    },
  ];

  return {
    isDemoData: true,
    generatedAtMs: DEMO_BASE_MS,
    organizations,
    departments,
    users,
    groups,
    accounts,
    sharedInboxes,
    messages,
    comments,
    contacts,
    calendarEvents,
    tasks,
    attachments,
    rules,
    templates,
    signatures,
    notifications,
  };
}
