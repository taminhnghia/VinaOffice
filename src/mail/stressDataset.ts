import type { MailAccount, MailMessage, MailOrganization, MailProviderType } from './types.ts';

/**
 * VinaMail 360 Pro (V4.8.0) — Opt-In Stress-Test Synthetic Dataset Generator
 *
 * NEVER loaded by default! Activated only by explicit user action or benchmark tests.
 * Generates:
 * - 50 email accounts
 * - 10 organizations
 * - 100,000 compact message metadata records (strictly .example domains, zero real delivery)
 */

export interface StressTestDataset {
  isDemoData: true;
  isStressTest: true;
  organizations: MailOrganization[];
  accounts: MailAccount[];
  messageMetadata: Array<Pick<MailMessage, 'id' | 'threadId' | 'accountId' | 'orgId' | 'folder' | 'subject' | 'from' | 'read' | 'starred' | 'receivedAtMs' | 'isDemo'>>;
  generatedInMs: number;
}

const PROVIDERS: MailProviderType[] = [
  'gmail', 'google_workspace', 'outlook', 'hotmail', 'microsoft_365', 'exchange_online', 'zoho', 'imap_smtp',
];

const COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#e11d48', '#0284c7', '#059669', '#4f46e5'];

export function buildVinaMailStressDataset(options: {
  orgCount?: number;
  accountCount?: number;
  messageCount?: number;
} = {}): StressTestDataset {
  const started = Date.now();
  const orgCount = options.orgCount ?? 10;
  const accountCount = options.accountCount ?? 50;
  const messageCount = options.messageCount ?? 100_000;

  const organizations: MailOrganization[] = Array.from({ length: orgCount }, (_, i) => ({
    id: `org_stress_${i + 1}`,
    name: `Stress Org ${i + 1}`,
    slug: `stress-org-${i + 1}`,
    brandColor: COLORS[i % COLORS.length],
    logoText: `O${i + 1}`,
    domain: `stress-org-${i + 1}.example`,
    isDemo: true,
    aiEnabled: false,
    externalRecipientWarning: true,
    retentionDays: 90,
    accountQuota: 100,
  }));

  const accounts: MailAccount[] = Array.from({ length: accountCount }, (_, i) => {
    const org = organizations[i % orgCount];
    const provider = PROVIDERS[i % PROVIDERS.length];
    const email = `acc${i + 1}@${org.domain}`;
    return {
      id: `acc_stress_${i + 1}`,
      ownerUid: 'demo_stress_owner',
      orgId: org.id,
      workspaceName: org.name,
      groupId: 'grp_stress',
      displayName: `Account ${i + 1} (${org.logoText})`,
      email,
      provider,
      authMethod: provider === 'imap_smtp' ? 'imap_smtp_tls' : 'oauth2_pkce',
      avatarText: `A${(i + 1) % 99}`,
      color: COLORS[i % COLORS.length],
      order: i,
      isDefaultSender: i === 0,
      status: i % 17 === 0 ? 'needs_reconnect' : 'connected',
      lastSyncAtMs: started - i * 60_000,
      syncIntervalMinutes: 5,
      syncPaused: false,
      notificationsEnabled: true,
      storageUsedMb: 100 + (i * 47) % 4000,
      storageLimitMb: 15_360,
      identities: [{ id: `id_st_${i + 1}`, accountId: `acc_stress_${i + 1}`, displayName: `Account ${i + 1}`, email, isDefault: true, providerVerified: true }],
      unreadCount: 0,
      isDemo: true,
    };
  });

  const folders: Array<MailMessage['folder']> = ['inbox', 'inbox', 'inbox', 'sent', 'archive', 'drafts'];
  const messageMetadata = new Array<StressTestDataset['messageMetadata'][number]>(messageCount);
  const unreadPerAccount = new Uint32Array(accountCount);

  for (let i = 0; i < messageCount; i += 1) {
    const accIdx = i % accountCount;
    const acc = accounts[accIdx];
    const folder = folders[i % folders.length];
    const read = folder !== 'inbox' || (i % 5 !== 0);
    if (!read) unreadPerAccount[accIdx] += 1;
    messageMetadata[i] = {
      id: `msg_st_${i}`,
      threadId: `thr_st_${Math.floor(i / 4)}`,
      accountId: acc.id,
      orgId: acc.orgId,
      folder,
      subject: `[STRESS #${i}] Báo cáo vận hành & trao đổi công việc ${accIdx + 1}`,
      from: { name: `Sender ${i % 200}`, email: `sender${i % 200}@partner.example` },
      read,
      starred: i % 29 === 0,
      receivedAtMs: started - i * 1000,
      isDemo: true,
    };
  }

  for (let i = 0; i < accountCount; i += 1) {
    accounts[i].unreadCount = unreadPerAccount[i];
  }

  return {
    isDemoData: true,
    isStressTest: true,
    organizations,
    accounts,
    messageMetadata,
    generatedInMs: Date.now() - started,
  };
}
