/**
 * VinaOffice AI V4.6.0 — Independent NEXO Ecosystem Adapter Contracts
 *
 * Preserves VinaOffice independence: defines typed signed-webhook & identity
 * contracts for NEXO ERP, SOCIVI, BIZBOX, and TIM TECH HUB without duplicating
 * those external platforms. All integrations remain strictly LOCKED until
 * explicitly approved & configured by the owner.
 */

export type EcosystemPartnerId = 'nexo_erp' | 'socivi' | 'bizbox' | 'tim_tech_hub';

export interface EcosystemPartnerContract {
  id: EcosystemPartnerId;
  name: string;
  purposeVi: string;
  envSecretKey: string;
  envBaseUrlKey: string;
  supportedEvents: readonly string[];
  signatureHeader: string;
  timestampHeader: string;
  maxReplaySkewSec: number;
  defaultState: 'LIVE_LOCKED' | 'NOT_CONFIGURED';
}

export const NEXO_ECOSYSTEM_CONTRACTS: readonly EcosystemPartnerContract[] = [
  {
    id: 'nexo_erp',
    name: 'NEXO ERP',
    purposeVi: 'Đồng bộ phòng ban, nhân sự, đề nghị thanh toán và hóa đơn qua webhook ký HMAC.',
    envSecretKey: 'NEXO_ERP_WEBHOOK_SECRET',
    envBaseUrlKey: 'NEXO_ERP_API_URL',
    supportedEvents: ['org.synced', 'member.role_changed', 'invoice.issued', 'voucher.approved'],
    signatureHeader: 'x-nexo-signature',
    timestampHeader: 'x-nexo-timestamp',
    maxReplaySkewSec: 300,
    defaultState: 'NOT_CONFIGURED',
  },
  {
    id: 'socivi',
    name: 'SOCIVI',
    purposeVi: 'Kết nối chia sẻ nội dung đã duyệt từ VinaDoc/VinaSlide sang lịch truyền thông SOCIVI (không nhân bản nền tảng MXH).',
    envSecretKey: 'SOCIVI_WEBHOOK_SECRET',
    envBaseUrlKey: 'SOCIVI_API_URL',
    supportedEvents: ['content.approved', 'campaign.linked'],
    signatureHeader: 'x-socivi-signature',
    timestampHeader: 'x-socivi-timestamp',
    maxReplaySkewSec: 300,
    defaultState: 'NOT_CONFIGURED',
  },
  {
    id: 'bizbox',
    name: 'BIZBOX',
    purposeVi: 'Liên kết mẫu biểu/ứng dụng nghiệp vụ và cấp phép theo tổ chức qua SSO/webhook.',
    envSecretKey: 'BIZBOX_WEBHOOK_SECRET',
    envBaseUrlKey: 'BIZBOX_API_URL',
    supportedEvents: ['workspace.provisioned', 'template_pack.assigned'],
    signatureHeader: 'x-bizbox-signature',
    timestampHeader: 'x-bizbox-timestamp',
    maxReplaySkewSec: 300,
    defaultState: 'NOT_CONFIGURED',
  },
  {
    id: 'tim_tech_hub',
    name: 'TIM TECH HUB',
    purposeVi: 'Đồng bộ danh tính quản trị liên hệ sinh thái, trạng thái phát hành và trung tâm hỗ trợ kỹ thuật.',
    envSecretKey: 'TIM_HUB_WEBHOOK_SECRET',
    envBaseUrlKey: 'TIM_HUB_API_URL',
    supportedEvents: ['identity.linked', 'release.notified', 'support.ticket_updated'],
    signatureHeader: 'x-timhub-signature',
    timestampHeader: 'x-timhub-timestamp',
    maxReplaySkewSec: 300,
    defaultState: 'NOT_CONFIGURED',
  },
];

export function getEcosystemPartnerStatuses(env: NodeJS.ProcessEnv = process.env) {
  return NEXO_ECOSYSTEM_CONTRACTS.map((contract) => {
    const hasSecret = Boolean(String(env[contract.envSecretKey] || '').trim());
    const hasUrl = Boolean(String(env[contract.envBaseUrlKey] || '').trim());
    return {
      id: contract.id,
      name: contract.name,
      purposeVi: contract.purposeVi,
      configured: hasSecret && hasUrl,
      state: hasSecret && hasUrl ? ('LIVE_LOCKED' as const) : ('NOT_CONFIGURED' as const),
      requiredEnvKeys: [contract.envSecretKey, contract.envBaseUrlKey],
      supportedEvents: contract.supportedEvents,
    };
  });
}
