import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';

export type VnTemplateCategory = 'admin' | 'hr' | 'accounting' | 'business' | 'personal';

export interface VnOfficeTemplateItem {
  id: string;
  category: VnTemplateCategory;
  title: string;
  subtitle: string;
  codePrefix: string;
  docTypeLabel: string;
  buildBody: (f: VnTemplateFillFields) => string;
}

export interface VnTemplateFillFields {
  company: string;
  docNumber: string;
  city: string;
  dateStr: string;
  signerTitle: string;
  signerName: string;
  counterparty: string;
  subject: string;
  amount: string;
}

export const VN_TEMPLATE_CATEGORIES: { id: VnTemplateCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả (52 mẫu)' },
  { id: 'admin', label: 'Hành chính – Công văn (12)' },
  { id: 'hr', label: 'Nhân sự – Lao động (11)' },
  { id: 'accounting', label: 'Kế toán – Tài chính (11)' },
  { id: 'business', label: 'Kinh doanh – Hợp đồng (10)' },
  { id: 'personal', label: 'Đơn từ – Cá nhân (8)' },
];

function nd30Header(f: VnTemplateFillFields, codePrefix: string): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
  <tbody>
    <tr>
      <td style="border:none;width:44%;text-align:center;vertical-align:top;padding:2px 4px;">
        <strong>${f.company.toUpperCase()}</strong><br/>
        <span>Số: ${f.docNumber}/${codePrefix}</span>
      </td>
      <td style="border:none;width:56%;text-align:center;vertical-align:top;padding:2px 4px;">
        <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
        <strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/>
        <em>${f.city}, ${f.dateStr}</em>
      </td>
    </tr>
  </tbody>
</table>`;
}

function nd30SignBlock(f: VnTemplateFillFields, leftExtra = '- Như trên;<br/>- Ban Giám đốc (để b/c);<br/>- Lưu: VT, HCNS.'): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-top:20px;">
  <tbody>
    <tr>
      <td style="border:none;width:50%;vertical-align:top;padding:4px;">
        <strong><em>Nơi nhận:</em></strong><br/>${leftExtra}
      </td>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:4px;">
        <strong>${f.signerTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
        <strong>${f.signerName}</strong>
      </td>
    </tr>
  </tbody>
</table>`;
}

function dualSignBlock(leftTitle: string, leftName: string, rightTitle: string, rightName: string): string {
  return `
<table style="width:100%;border-collapse:collapse;margin-top:20px;">
  <tbody>
    <tr>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:6px;">
        <strong>${leftTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên)</em><br/><br/><br/>
        <strong>${leftName}</strong>
      </td>
      <td style="border:none;width:50%;text-align:center;vertical-align:top;padding:6px;">
        <strong>${rightTitle.toUpperCase()}</strong><br/>
        <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
        <strong>${rightName}</strong>
      </td>
    </tr>
  </tbody>
</table>`;
}

function makeStandardAdminDoc(
  titleHeading: string,
  subLine: string,
  paragraphs: string[],
  codePrefix: string
) {
  return (f: VnTemplateFillFields) => `
${nd30Header(f, codePrefix)}
<h2 style="text-align:center;margin:10px 0 4px;">${titleHeading}</h2>
<p style="text-align:center;"><em>${subLine.replace(/\{\{SUBJECT\}\}/g, f.subject).replace(/\{\{COUNTERPARTY\}\}/g, f.counterparty)}</em></p>
${paragraphs
  .map((p) =>
    `<p>${p
      .replace(/\{\{COMPANY\}\}/g, f.company)
      .replace(/\{\{COUNTERPARTY\}\}/g, f.counterparty)
      .replace(/\{\{SUBJECT\}\}/g, f.subject)
      .replace(/\{\{AMOUNT\}\}/g, f.amount)
      .replace(/\{\{AMOUNT_WORDS\}\}/g, numberToVietnameseWords(f.amount, 'vnd'))
      .replace(/\{\{DATE\}\}/g, f.dateStr)}</p>`
  )
  .join('')}
${nd30SignBlock(f)}`;
}

export const VN_OFFICE_TEMPLATES_52: VnOfficeTemplateItem[] = [
  // ==================== 1. HÀNH CHÍNH – CÔNG VĂN (12) ====================
  {
    id: 'adm_congvan',
    category: 'admin',
    title: 'Công văn đề nghị / trao đổi công việc',
    subtitle: 'Chuẩn Nghị định 30/2020/NĐ-CP',
    codePrefix: 'CV',
    docTypeLabel: 'CÔNG VĂN',
    buildBody: makeStandardAdminDoc(
      'CÔNG VĂN',
      'V/v: {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> {{COUNTERPARTY}}',
        'Lời đầu tiên, {{COMPANY}} xin gửi tới Quý Cơ quan/Đơn vị lời chào trân trọng và lời chúc hợp tác thành công.',
        'Căn cứ nhu cầu phối hợp triển khai công việc thực tế, {{COMPANY}} trân trọng đề nghị Quý Đơn vị xem xét, hỗ trợ nội dung: <strong>{{SUBJECT}}</strong>.',
        'Rất mong nhận được sự phản hồi sớm từ Quý Đơn vị để hai bên phối hợp thực hiện đúng tiến độ. Trân trọng cảm ơn!',
      ],
      'CV'
    ),
  },
  {
    id: 'adm_qd_bonhiem',
    category: 'admin',
    title: 'Quyết định bổ nhiệm nhân sự',
    subtitle: 'Bổ nhiệm Trưởng phòng / Quản lý',
    codePrefix: 'QĐ-BN',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc bổ nhiệm chức vụ quản lý đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '- Căn cứ Điều lệ tổ chức và hoạt động của {{COMPANY}};',
        '- Xét năng lực chuyên môn và nhu cầu phát triển của đơn vị,',
        '<strong>QUYẾT ĐỊNH:</strong>',
        '<strong>Điều 1.</strong> Bổ nhiệm Ông/Bà <strong>{{COUNTERPARTY}}</strong> giữ chức vụ: <strong>{{SUBJECT}}</strong> kể từ {{DATE}}.',
        '<strong>Điều 2.</strong> Ông/Bà {{COUNTERPARTY}} được hưởng mức lương, phụ cấp chức vụ theo quy chế hiện hành ({{AMOUNT}} — <em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        '<strong>Điều 3.</strong> Phòng Hành chính Nhân sự, Phòng Kế toán và Ông/Bà {{COUNTERPARTY}} chịu trách nhiệm thi hành Quyết định này.',
      ],
      'QĐ-BN'
    ),
  },
  {
    id: 'adm_qd_khenthuong',
    category: 'admin',
    title: 'Quyết định khen thưởng cá nhân / tập thể',
    subtitle: 'Thưởng thành tích xuất sắc',
    codePrefix: 'QĐ-KT',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc khen thưởng thành tích xuất sắc',
      [
        '- Căn cứ Quy chế thi đua khen thưởng của {{COMPANY}};',
        '- Theo đề nghị của Hội đồng Thi đua Khen thưởng,',
        '<strong>Điều 1.</strong> Tặng Giấy khen và tiền thưởng cho Ông/Bà (Tập thể): <strong>{{COUNTERPARTY}}</strong> vì thành tích xuất sắc trong: {{SUBJECT}}.',
        '<strong>Điều 2.</strong> Mức thưởng: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>), trích từ Quỹ khen thưởng của Công ty.',
        '<strong>Điều 3.</strong> Quyết định có hiệu lực kể từ ngày ký.',
      ],
      'QĐ-KT'
    ),
  },
  {
    id: 'adm_qd_kyluat',
    category: 'admin',
    title: 'Quyết định xử lý kỷ luật lao động',
    subtitle: 'Theo Bộ luật Lao động 2019',
    codePrefix: 'QĐ-KL',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH',
      'Về việc xử lý kỷ luật lao động đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '- Căn cứ Bộ luật Lao động năm 2019 và Nội quy lao động của {{COMPANY}};',
        '- Căn cứ Biên bản họp xử lý kỷ luật lao động lập {{DATE}},',
        '<strong>Điều 1.</strong> Áp dụng hình thức kỷ luật khiển trách/cảnh cáo đối với Ông/Bà <strong>{{COUNTERPARTY}}</strong> do vi phạm: {{SUBJECT}}.',
        '<strong>Điều 2.</strong> Ông/Bà {{COUNTERPARTY}} có trách nhiệm nghiêm túc kiểm điểm, khắc phục sai sót và tuân thủ nội quy Công ty.',
      ],
      'QĐ-KL'
    ),
  },
  {
    id: 'adm_thongbao',
    category: 'admin',
    title: 'Thông báo nghỉ lễ / thay đổi lịch làm việc',
    subtitle: 'Thông báo nội bộ & gửi khách hàng',
    codePrefix: 'TB',
    docTypeLabel: 'THÔNG BÁO',
    buildBody: makeStandardAdminDoc(
      'THÔNG BÁO',
      'V/v: {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Toàn thể CBNV và Quý Khách hàng, Đối tác ({{COUNTERPARTY}})',
        '{{COMPANY}} trân trọng thông báo kế hoạch thực hiện nội dung: <strong>{{SUBJECT}}</strong>.',
        '1. Thời gian áp dụng: Từ ngày .../.../2026 đến hết ngày .../.../2026.',
        '2. Đầu mối hỗ trợ khẩn cấp trong thời gian này: Phòng Hành chính – Hotline 1900.xxxx.',
        'Đề nghị các bộ phận chủ động sắp xếp công việc bàn giao đầy đủ. Trân trọng thông báo!',
      ],
      'TB'
    ),
  },
  {
    id: 'adm_bienban_hop',
    category: 'admin',
    title: 'Biên bản cuộc họp giao ban / Ban Giám đốc',
    subtitle: 'Có bảng phân công hành động & hạn hoàn thành',
    codePrefix: 'BBH',
    docTypeLabel: 'BIÊN BẢN HỌP',
    buildBody: (f) => `
${nd30Header(f, 'BBH')}
<h2 style="text-align:center;">BIÊN BẢN CUỘC HỌP</h2>
<p style="text-align:center;"><em>Chủ đề: ${f.subject}</em></p>
<p><strong>1. Thời gian & Địa điểm:</strong> Hồi 09h00, ${f.dateStr} tại Phòng họp ${f.company}.</p>
<p><strong>2. Thành phần tham dự:</strong> Chủ trì: ${f.signerName} (${f.signerTitle}); Thư ký & Đại diện bộ phận: ${f.counterparty}.</p>
<p><strong>3. Nội dung thảo luận & Kết luận:</strong></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:42%"/><col style="width:25%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Hạng mục công việc / Kết luận</th><th>Người phụ trách</th><th>Hạn hoàn thành</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Rà soát tiến độ ${f.subject}</td><td>${f.counterparty}</td><td>.../.../2026</td></tr>
    <tr><td>2</td><td>Tổng hợp báo cáo ngân sách (${f.amount})</td><td>Phòng Kế toán</td><td>.../.../2026</td></tr>
  </tbody>
</table>
<p>Cuộc họp kết thúc hồi 11h00 cùng ngày. Biên bản đã được thông qua trước các thành viên.</p>
${dualSignBlock('Thư ký cuộc họp', f.counterparty, 'Chủ trì cuộc họp', f.signerName)}`,
  },
  {
    id: 'adm_giay_gioithieu',
    category: 'admin',
    title: 'Giấy giới thiệu công tác',
    subtitle: 'Giới thiệu cán bộ liên hệ cơ quan nhà nước / đối tác',
    codePrefix: 'GGT',
    docTypeLabel: 'GIẤY GIỚI THIỆU',
    buildBody: makeStandardAdminDoc(
      'GIẤY GIỚI THIỆU',
      'Có giá trị đến hết ngày .../.../2026',
      [
        '<strong>Kính gửi:</strong> Quý Cơ quan / Đơn vị liên quan',
        '{{COMPANY}} trân trọng giới thiệu Ông/Bà: <strong>{{COUNTERPARTY}}</strong> — CCCD số: .........................',
        'Được cử đến liên hệ công tác về việc: <strong>{{SUBJECT}}</strong>.',
        'Kính đề nghị Quý Cơ quan tạo điều kiện giúp đỡ Ông/Bà hoàn thành nhiệm vụ được giao. Trân trọng cảm ơn!',
      ],
      'GGT'
    ),
  },
  {
    id: 'adm_giay_uyquyen',
    category: 'admin',
    title: 'Giấy ủy quyền ký kết / giao dịch',
    subtitle: 'Ủy quyền đại diện pháp lý & hành chính',
    codePrefix: 'GUQ',
    docTypeLabel: 'GIẤY ỦY QUYỀN',
    buildBody: (f) => `
${nd30Header(f, 'GUQ')}
<h2 style="text-align:center;">GIẤY ỦY QUYỀN</h2>
<p><strong>1. BÊN ỦY QUYỀN:</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>2. BÊN ĐƯỢC ỦY QUYỀN:</strong> Ông/Bà ${f.counterparty} — CCCD số: .........................</p>
<p><strong>3. PHẠM VI ỦY QUYỀN:</strong> Thay mặt Bên ủy quyền thực hiện giao dịch, ký kết hồ sơ liên quan đến: <strong>${f.subject}</strong> với hạn mức tối đa ${f.amount} (${numberToVietnameseWords(f.amount, 'vnd')}).</p>
<p><strong>4. THỜI HẠN ỦY QUYỀN:</strong> Kể từ ${f.dateStr} cho đến khi hoàn thành công việc được ủy quyền.</p>
${dualSignBlock('Bên được ủy quyền', f.counterparty, 'Bên ủy quyền', f.signerName)}`,
  },
  {
    id: 'adm_to_trinh',
    category: 'admin',
    title: 'Tờ trình phê duyệt chủ trương / kinh phí',
    subtitle: 'Trình Ban Giám đốc phê duyệt dự toán',
    codePrefix: 'TTr',
    docTypeLabel: 'TỜ TRÌNH',
    buildBody: makeStandardAdminDoc(
      'TỜ TRÌNH',
      'V/v: Phê duyệt {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Ban Giám đốc {{COMPANY}}',
        '1. <strong>Sự cần thiết:</strong> Nhằm nâng cao hiệu quả vận hành, bộ phận {{COUNTERPARTY}} kính trình Ban Giám đốc phương án triển khai: <strong>{{SUBJECT}}</strong>.',
        '2. <strong>Tổng kinh phí dự kiến:</strong> <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        '3. <strong>Kiến nghị:</strong> Kính mong Ban Giám đốc xem xét, phê duyệt để bộ phận kịp thời tổ chức thực hiện.',
      ],
      'TTr'
    ),
  },
  {
    id: 'adm_giay_moi',
    category: 'admin',
    title: 'Giấy mời họp / tham dự hội nghị',
    subtitle: 'Trang trọng gửi đối tác & khách mời',
    codePrefix: 'GM',
    docTypeLabel: 'GIẤY MỜI',
    buildBody: makeStandardAdminDoc(
      'GIẤY MỜI',
      'Tham dự: {{SUBJECT}}',
      [
        '<strong>Trân trọng kính mời:</strong> {{COUNTERPARTY}}',
        '{{COMPANY}} trân trọng kính mời Quý vị tới tham dự chương trình: <strong>{{SUBJECT}}</strong>.',
        '- <strong>Thời gian:</strong> 08h30, {{DATE}}.',
        '- <strong>Địa điểm:</strong> Hội trường tầng 5, Trụ sở {{COMPANY}}.',
        'Sự hiện diện của Quý vị là niềm vinh hạnh lớn của chúng tôi. Trân trọng kính mời!',
      ],
      'GM'
    ),
  },
  {
    id: 'adm_baocao_thang',
    category: 'admin',
    title: 'Báo cáo tổng kết công tác tháng / quý',
    subtitle: 'Có bảng KPI kết quả thực hiện & kế hoạch kỳ tới',
    codePrefix: 'BC',
    docTypeLabel: 'BÁO CÁO',
    buildBody: (f) => `
${nd30Header(f, 'BC')}
<h2 style="text-align:center;">BÁO CÁO KẾT QUẢ CÔNG TÁC</h2>
<p style="text-align:center;"><em>Nội dung: ${f.subject}</em></p>
<p><strong>I. KẾT QUẢ THỰC HIỆN CHÍNH:</strong></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Chỉ tiêu / Hạng mục</th><th>Đạt được</th><th>Ghi chú</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>100%</td><td>Đúng tiến độ</td></tr>
    <tr><td>2</td><td>Giá trị thực hiện / Ngân sách</td><td>${f.amount}</td><td>${numberToVietnameseWords(f.amount, 'vnd')}</td></tr>
  </tbody>
</table>
<p><strong>II. TỒN TẠI &amp; KIẾN NGHỊ KỲ TỚI:</strong> Tiếp tục tối ưu quy trình phối hợp cùng ${f.counterparty} và chuẩn hóa báo cáo định kỳ.</p>
${nd30SignBlock(f)}`,
  },
  {
    id: 'adm_kehoach_sukien',
    category: 'admin',
    title: 'Kế hoạch tổ chức sự kiện / hội thảo',
    subtitle: 'Mục tiêu, tiến độ & ngân sách chi tiết',
    codePrefix: 'KH',
    docTypeLabel: 'KẾ HOẠCH',
    buildBody: makeStandardAdminDoc(
      'KẾ HOẠCH TỔ CHỨC',
      'Chương trình: {{SUBJECT}}',
      [
        '<strong>1. Mục đích & Yêu cầu:</strong> Tổ chức thành công chương trình {{SUBJECT}}, đảm bảo trang trọng, tiết kiệm và lan tỏa thương hiệu {{COMPANY}}.',
        '<strong>2. Thời gian & Đơn vị phối hợp:</strong> Dự kiến triển khai {{DATE}}, phối hợp cùng {{COUNTERPARTY}}.',
        '<strong>3. Dự trù kinh phí:</strong> <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
      ],
      'KH'
    ),
  },

  // ==================== 2. NHÂN SỰ – LAO ĐỘNG (11) ====================
  {
    id: 'hr_hdld',
    category: 'hr',
    title: 'Hợp đồng lao động xác định thời hạn',
    subtitle: 'Chuẩn Bộ luật Lao động 2019 đầy đủ điều khoản',
    codePrefix: 'HĐLĐ',
    docTypeLabel: 'HỢP ĐỒNG LAO ĐỘNG',
    buildBody: (f) => `
${nd30Header(f, 'HĐLĐ')}
<h2 style="text-align:center;">HỢP ĐỒNG LAO ĐỘNG</h2>
<p><strong>BÊN A (Người sử dụng lao động):</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>BÊN B (Người lao động):</strong> Ông/Bà ${f.counterparty} — CCCD: .........................</p>
<p><strong>Điều 1. Công việc và địa điểm làm việc:</strong> Vị trí chuyên môn: <strong>${f.subject}</strong>; Thời hạn hợp đồng: 12 tháng kể từ ${f.dateStr}.</p>
<p><strong>Điều 2. Mức lương và phụ cấp:</strong> Lương cơ bản: <strong>${f.amount}/tháng</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>), thanh toán vào ngày 05 hàng tháng qua chuyển khoản.</p>
<p><strong>Điều 3. BHXH, BHYT, BHTN và Nghỉ phép:</strong> Đóng đầy đủ theo quy định pháp luật hiện hành; nghỉ phép năm 12 ngày hưởng nguyên lương.</p>
${dualSignBlock('Người lao động (Bên B)', f.counterparty, 'Người sử dụng lao động (Bên A)', f.signerName)}`,
  },
  {
    id: 'hr_hd_thuviec',
    category: 'hr',
    title: 'Hợp đồng thử việc (60 ngày)',
    subtitle: 'Mức lương 85% lương chính thức',
    codePrefix: 'HĐTV',
    docTypeLabel: 'HỢP ĐỒNG THỬ VIỆC',
    buildBody: (f) => `
${nd30Header(f, 'HĐTV')}
<h2 style="text-align:center;">HỢP ĐỒNG THỬ VIỆC</h2>
<p><strong>Bên A:</strong> ${f.company} — Đại diện: ${f.signerName}.</p>
<p><strong>Bên B:</strong> Ông/Bà ${f.counterparty}.</p>
<p><strong>Điều 1. Thời gian &amp; Vị trí thử việc:</strong> Thử việc 60 ngày kể từ ${f.dateStr} cho vị trí: <strong>${f.subject}</strong>.</p>
<p><strong>Điều 2. Lương thử việc:</strong> 85% mức lương chính thức — tương đương <strong>${f.amount}/tháng</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
${dualSignBlock('Người lao động', f.counterparty, 'Đại diện Công ty', f.signerName)}`,
  },
  {
    id: 'hr_phuluc_luong',
    category: 'hr',
    title: 'Phụ lục hợp đồng điều chỉnh lương',
    subtitle: 'Tăng lương định kỳ / thăng chức',
    codePrefix: 'PLHĐ',
    docTypeLabel: 'PHỤ LỤC HỢP ĐỒNG',
    buildBody: (f) => `
${nd30Header(f, 'PLHĐ')}
<h2 style="text-align:center;">PHỤ LỤC HỢP ĐỒNG LAO ĐỘNG</h2>
<p>Căn cứ HĐLĐ đã ký giữa ${f.company} và Ông/Bà ${f.counterparty}, hai bên thống nhất điều chỉnh:</p>
<p><strong>Điều 1.</strong> Điều chỉnh mức thu nhập cho vị trí ${f.subject} thành <strong>${f.amount}/tháng</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>) áp dụng từ ${f.dateStr}.</p>
<p><strong>Điều 2.</strong> Các điều khoản khác của Hợp đồng lao động gốc giữ nguyên hiệu lực.</p>
${dualSignBlock('Người lao động', f.counterparty, 'Đại diện Công ty', f.signerName)}`,
  },
  {
    id: 'hr_don_nghiphep',
    category: 'hr',
    title: 'Đơn xin nghỉ phép năm / việc riêng',
    subtitle: 'Gọn đẹp kèm phần bàn giao & phê duyệt',
    codePrefix: 'ĐNP',
    docTypeLabel: 'ĐƠN XIN NGHỈ PHÉP',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN NGHỈ PHÉP</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Hành chính Nhân sự ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong> — Bộ phận công tác: Phòng Nghiệp vụ.</p>
<p>Nay tôi viết đơn này kính đề nghị Ban Giám đốc cho phép tôi được nghỉ phép từ ngày .../.../2026 đến hết ngày .../.../2026 vì lý do: <strong>${f.subject}</strong>.</p>
<p>Trong thời gian nghỉ, công việc của tôi đã được bàn giao đầy đủ. Kính mong Ban Giám đốc xem xét chấp thuận!</p>
${dualSignBlock('Phê duyệt của Quản lý', f.signerName, 'Người làm đơn', f.counterparty)}`,
  },
  {
    id: 'hr_don_thoiviec',
    category: 'hr',
    title: 'Đơn xin thôi việc / chấm dứt HĐLĐ',
    subtitle: 'Báo trước đúng luật kèm cam kết bàn giao',
    codePrefix: 'ĐTV',
    docTypeLabel: 'ĐƠN XIN THÔI VIỆC',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN XIN THÔI VIỆC</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong>. Nay tôi làm đơn này đề nghị được chấm dứt Hợp đồng lao động kể từ ngày .../.../2026 vì lý do: ${f.subject}.</p>
<p>Tôi cam kết hoàn tất đầy đủ hồ sơ bàn giao công việc, tài sản trước ngày nghỉ. Xin chân thành cảm ơn Quý Công ty đã đồng hành và tạo điều kiện cho tôi trong thời gian qua.</p>
${dualSignBlock('Xác nhận của Công ty', f.signerName, 'Người làm đơn', f.counterparty)}`,
  },
  {
    id: 'hr_offer_letter',
    category: 'hr',
    title: 'Thư mời nhận việc (Offer Letter)',
    subtitle: 'Chuyên nghiệp, rõ lương thưởng & ngày nhận việc',
    codePrefix: 'OFL',
    docTypeLabel: 'THƯ MỜI NHẬN VIỆC',
    buildBody: makeStandardAdminDoc(
      'THƯ MỜI NHẬN VIỆC (OFFER LETTER)',
      'Chào mừng Ông/Bà {{COUNTERPARTY}} gia nhập {{COMPANY}}',
      [
        '<strong>Thân gửi Ông/Bà {{COUNTERPARTY}},</strong>',
        'Chúc mừng Anh/Chị đã xuất sắc vượt qua các vòng phỏng vấn và chính thức nhận được lời mời làm việc tại <strong>{{COMPANY}}</strong> ở vị trí: <strong>{{SUBJECT}}</strong>.',
        '- <strong>Thu nhập đề xuất:</strong> {{AMOUNT}}/tháng (<em>{{AMOUNT_WORDS}}</em>) + Thưởng KPI & tháng 13.',
        '- <strong>Ngày dự kiến nhận việc:</strong> {{DATE}}.',
        'Vui lòng xác nhận đồng ý Thư mời nhận việc này trong vòng 03 ngày làm việc. Rất mong sớm chào đón Anh/Chị!',
      ],
      'OFL'
    ),
  },
  {
    id: 'hr_danhgia_thuviec',
    category: 'hr',
    title: 'Phiếu đánh giá kết quả thử việc',
    subtitle: 'Bảng tiêu chí chấm điểm năng lực & thái độ',
    codePrefix: 'ĐGTV',
    docTypeLabel: 'PHIẾU ĐÁNH GIÁ',
    buildBody: (f) => `
${nd30Header(f, 'ĐGTV')}
<h2 style="text-align:center;">PHIẾU ĐÁNH GIÁ KẾT QUẢ THỬ VIỆC</h2>
<p><strong>Nhân sự:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Vị trí:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Ngày đánh giá:</strong> ${f.dateStr}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:45%"/><col style="width:18%"/><col style="width:37%"/></colgroup>
  <thead><tr><th>Tiêu chí đánh giá</th><th>Điểm (1-10)</th><th>Nhận xét của Quản lý</th></tr></thead>
  <tbody>
    <tr><td>Năng lực chuyên môn &amp; tiến độ công việc</td><td>9/10</td><td>Hoàn thành tốt mục tiêu</td></tr>
    <tr><td>Kỹ năng phối hợp &amp; kỷ luật làm việc</td><td>9/10</td><td>Chủ động, hòa nhập nhanh</td></tr>
    <tr><td>Đề xuất kết luận</td><td colspan="2"><strong>Đạt yêu cầu — Ký HĐLĐ chính thức (Mức lương ${f.amount})</strong></td></tr>
  </tbody>
</table>
${dualSignBlock('Nhân sự tự đánh giá', f.counterparty, 'Quản lý trực tiếp', f.signerName)}`,
  },
  {
    id: 'hr_bangiao_cv',
    category: 'hr',
    title: 'Biên bản bàn giao công việc & tài sản',
    subtitle: 'Checklist bàn giao tài liệu, thiết bị & tài khoản',
    codePrefix: 'BBBG',
    docTypeLabel: 'BIÊN BẢN BÀN GIAO',
    buildBody: (f) => `
${nd30Header(f, 'BBBG')}
<h2 style="text-align:center;">BIÊN BẢN BÀN GIAO CÔNG VIỆC</h2>
<p><strong>Bên giao:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Bên nhận:</strong> Đại diện ${f.company} (${f.signerName})</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Hạng mục hồ sơ / Tài sản</th><th>Tình trạng</th><th>Ghi chú</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Hồ sơ công việc: ${f.subject}</td><td>Đầy đủ</td><td>Đã chuyển file mềm</td></tr>
    <tr><td>2</td><td>Máy tính xách tay &amp; Thẻ nhân viên</td><td>Nguyên vẹn</td><td>Hoạt động bình thường</td></tr>
  </tbody>
</table>
${dualSignBlock('Bên giao', f.counterparty, 'Bên nhận & Xác nhận', f.signerName)}`,
  },
  {
    id: 'hr_jd',
    category: 'hr',
    title: 'Bảng mô tả công việc (Job Description)',
    subtitle: 'Trách nhiệm, KPI & yêu cầu ứng viên',
    codePrefix: 'JD',
    docTypeLabel: 'MÔ TẢ CÔNG VIỆC',
    buildBody: makeStandardAdminDoc(
      'BẢNG MÔ TẢ CÔNG VIỆC (JD)',
      'Vị trí: {{SUBJECT}} — {{COMPANY}}',
      [
        '<strong>1. Mục tiêu vị trí:</strong> Đảm bảo triển khai hiệu quả nhiệm vụ chuyên môn thuộc phạm vi {{SUBJECT}}.',
        '<strong>2. Nhiệm vụ chính:</strong> Lập kế hoạch, phối hợp cùng {{COUNTERPARTY}}, báo cáo định kỳ cho Ban Giám đốc.',
        '<strong>3. Quyền lợi & Thu nhập:</strong> Mức lương cạnh tranh từ <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>) + thưởng hiệu suất.',
      ],
      'JD'
    ),
  },
  {
    id: 'hr_nda',
    category: 'hr',
    title: 'Thỏa thuận bảo mật thông tin (NDA)',
    subtitle: 'Bảo vệ bí mật kinh doanh, dữ liệu khách hàng & mã nguồn',
    codePrefix: 'NDA',
    docTypeLabel: 'CAM KẾT BẢO MẬT',
    buildBody: (f) => `
${nd30Header(f, 'NDA')}
<h2 style="text-align:center;">THỎA THUẬN BẢO MẬT THÔNG TIN (NDA)</h2>
<p>Giữa <strong>${f.company}</strong> (Bên Tiết lộ) và <strong>${f.counterparty}</strong> (Bên Tiếp nhận) liên quan đến: <strong>${f.subject}</strong>.</p>
<p><strong>Điều 1.</strong> Mọi dữ liệu kỹ thuật, bảng giá, danh sách khách hàng, tài liệu nội bộ đều là Thông tin Mật.</p>
<p><strong>Điều 2.</strong> Bên Tiếp nhận cam kết không sao chép, tiết lộ cho bên thứ ba trong thời gian hợp tác và 03 năm sau khi kết thúc. Mức bồi thường tối thiểu khi vi phạm: <strong>${f.amount}</strong> (${numberToVietnameseWords(f.amount, 'vnd')}).</p>
${dualSignBlock('Bên Tiếp nhận', f.counterparty, 'Bên Tiết lộ', f.signerName)}`,
  },
  {
    id: 'hr_qd_chamdut',
    category: 'hr',
    title: 'Quyết định chấm dứt hợp đồng lao động',
    subtitle: 'Chốt sổ BHXH & thanh toán đầy đủ quyền lợi',
    codePrefix: 'QĐ-NV',
    docTypeLabel: 'QUYẾT ĐỊNH',
    buildBody: makeStandardAdminDoc(
      'QUYẾT ĐỊNH CHẤM DỨT HỢP ĐỒNG LAO ĐỘNG',
      'Đối với Ông/Bà {{COUNTERPARTY}}',
      [
        '<strong>Điều 1.</strong> Chấm dứt Hợp đồng lao động đối với Ông/Bà <strong>{{COUNTERPARTY}}</strong> kể từ {{DATE}} theo nguyện vọng cá nhân ({{SUBJECT}}).',
        '<strong>Điều 2.</strong> Phòng Kế toán có trách nhiệm thanh toán đầy đủ lương, phép năm còn lại (nếu có) và chốt sổ BHXH theo đúng luật định.',
      ],
      'QĐ-NV'
    ),
  },

  // ==================== 3. KẾ TOÁN – TÀI CHÍNH (11) ====================
  {
    id: 'acc_denghi_tt',
    category: 'accounting',
    title: 'Giấy đề nghị thanh toán (Mẫu 05-TT)',
    subtitle: 'Có tự động đọc tổng tiền thành chữ tiếng Việt',
    codePrefix: 'ĐNTT',
    docTypeLabel: 'ĐỀ NGHỊ THANH TOÁN',
    buildBody: (f) => `
${nd30Header(f, 'ĐNTT')}
<h2 style="text-align:center;">GIẤY ĐỀ NGHỊ THANH TOÁN</h2>
<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Kế toán ${f.company}</p>
<p><strong>Người đề nghị:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Nội dung thanh toán:</strong> ${f.subject}</p>
<p><strong>Số tiền đề nghị thanh toán:</strong> <strong>${f.amount}</strong></p>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p><strong>Kèm theo:</strong> Hóa đơn GTGT, hợp đồng / biên bản nghiệm thu bản gốc.</p>
${dualSignBlock('Người đề nghị thanh toán', f.counterparty, 'Kế toán trưởng & Giám đốc duyệt', f.signerName)}`,
  },
  {
    id: 'acc_tam_ung',
    category: 'accounting',
    title: 'Giấy đề nghị tạm ứng (Mẫu 03-TT)',
    subtitle: 'Chuẩn Thông tư 200 kèm cam kết hoàn ứng',
    codePrefix: 'ĐNTU',
    docTypeLabel: 'ĐỀ NGHỊ TẠM ỨNG',
    buildBody: (f) => `
${nd30Header(f, 'ĐNTU')}
<h2 style="text-align:center;">GIẤY ĐỀ NGHỊ TẠM ỨNG</h2>
<p><strong>Họ và tên người đề nghị:</strong> ${f.counterparty}</p>
<p><strong>Lý do tạm ứng:</strong> ${f.subject}</p>
<p><strong>Số tiền tạm ứng:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>)</p>
<p><strong>Thời hạn hoàn ứng:</strong> Trong vòng 07 ngày làm việc sau khi hoàn thành công việc.</p>
${dualSignBlock('Người đề nghị tạm ứng', f.counterparty, 'Giám đốc duyệt chi', f.signerName)}`,
  },
  {
    id: 'acc_phieu_thuchi',
    category: 'accounting',
    title: 'Phiếu Thu / Phiếu Chi tiền mặt',
    subtitle: 'Chuẩn kế toán Việt Nam đầy đủ chữ ký 4 bên',
    codePrefix: 'PC',
    docTypeLabel: 'PHIẾU CHI',
    buildBody: (f) => `
${nd30Header(f, 'PC')}
<h2 style="text-align:center;">PHIẾU CHI TIỀN MẶT</h2>
<p><strong>Họ tên người nhận tiền:</strong> ${f.counterparty}</p>
<p><strong>Lý do chi:</strong> ${f.subject}</p>
<p><strong>Số tiền:</strong> <strong>${f.amount}</strong> &nbsp;—&nbsp; <strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p>Đã nhận đủ số tiền (viết bằng chữ): <em>${numberToVietnameseWords(f.amount, 'vnd')}</em>.</p>
${dualSignBlock('Người nhận tiền & Thủ quỹ', f.counterparty, 'Giám đốc & Kế toán trưởng', f.signerName)}`,
  },
  {
    id: 'acc_congtacphi',
    category: 'accounting',
    title: 'Bảng kê thanh toán công tác phí',
    subtitle: 'Vé máy bay, khách sạn, lưu trú & phụ cấp',
    codePrefix: 'CTP',
    docTypeLabel: 'BẢNG KÊ CÔNG TÁC PHÍ',
    buildBody: (f) => `
${nd30Header(f, 'CTP')}
<h2 style="text-align:center;">BẢNG KÊ THANH TOÁN CÔNG TÁC PHÍ</h2>
<p><strong>Cán bộ công tác:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đợt công tác:</strong> ${f.subject}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:45%"/><col style="width:20%"/><col style="width:25%"/></colgroup>
  <thead><tr><th>STT</th><th>Khoản mục chi phí</th><th>Chứng từ</th><th>Thành tiền</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Chi phí đi lại (Vé tàu/xe/máy bay)</td><td>HĐ điện tử</td><td>3.200.000</td></tr>
    <tr><td>2</td><td>Chi phí lưu trú &amp; phụ cấp công tác</td><td>HĐ GTGT</td><td>2.800.000</td></tr>
    <tr><td colspan="3"><strong>TỔNG CỘNG ĐỀ NGHỊ THANH TOÁN</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${dualSignBlock('Người lập bảng', f.counterparty, 'Phê duyệt thanh toán', f.signerName)}`,
  },
  {
    id: 'acc_bang_luong',
    category: 'accounting',
    title: 'Bảng thanh toán tiền lương tháng',
    subtitle: 'Ngày công, phụ cấp, BHXH & thực lĩnh',
    codePrefix: 'BL',
    docTypeLabel: 'BẢNG LƯƠNG',
    buildBody: (f) => `
${nd30Header(f, 'BL')}
<h2 style="text-align:center;">BẢNG THANH TOÁN TIỀN LƯƠNG THÁNG</h2>
<p style="text-align:center;"><em>Đơn vị: ${f.company} — Kỳ lương: ${f.dateStr}</em></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:28%"/><col style="width:16%"/><col style="width:16%"/><col style="width:14%"/><col style="width:18%"/></colgroup>
  <thead><tr><th>STT</th><th>Họ và tên</th><th>Lương CB</th><th>Phụ cấp</th><th>BHXH</th><th>Thực lĩnh</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.counterparty}</td><td>20.000.000</td><td>3.000.000</td><td>2.100.000</td><td><strong>20.900.000</strong></td></tr>
    <tr><td colspan="5"><strong>TỔNG QUỸ LƯƠNG CHI TRẢ</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${dualSignBlock('Kế toán lập biểu', f.counterparty, 'Giám đốc phê duyệt', f.signerName)}`,
  },
  {
    id: 'acc_doichieu_congno',
    category: 'accounting',
    title: 'Biên bản đối chiếu công nợ',
    subtitle: 'Xác nhận số dư đầu kỳ, phát sinh & cuối kỳ',
    codePrefix: 'BBĐCCN',
    docTypeLabel: 'ĐỐI CHIẾU CÔNG NỢ',
    buildBody: (f) => `
${nd30Header(f, 'BBĐCCN')}
<h2 style="text-align:center;">BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ</h2>
<p>Hôm nay, ${f.dateStr}, đại diện <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> cùng đối chiếu công nợ nội dung: ${f.subject}.</p>
<p><strong>Tổng số dư công nợ xác nhận còn phải thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p>Hai bên xác nhận số liệu trên là hoàn toàn chính xác và thống nhất thanh toán đúng hạn.</p>
${dualSignBlock('Đại diện Bên đối chiếu', f.counterparty, 'Đại diện ' + f.company, f.signerName)}`,
  },
  {
    id: 'acc_nhac_no',
    category: 'accounting',
    title: 'Thư nhắc thanh toán công nợ lịch sự',
    subtitle: 'Chuyên nghiệp, rõ số hóa đơn & tài khoản nhận',
    codePrefix: 'TNTT',
    docTypeLabel: 'THƯ NHẮC THANH TOÁN',
    buildBody: makeStandardAdminDoc(
      'THƯ ĐỀ NGHỊ THANH TOÁN CÔNG NỢ',
      'V/v: Thanh toán khoản công nợ đến hạn — {{SUBJECT}}',
      [
        '<strong>Kính gửi:</strong> Quý Khách hàng {{COUNTERPARTY}}',
        'Theo sổ sách kế toán của {{COMPANY}} tính đến {{DATE}}, khoản công nợ liên quan đến <strong>{{SUBJECT}}</strong> với số tiền <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>) đã đến hạn thanh toán.',
        'Kính đề nghị Quý Khách hàng sắp xếp chuyển khoản trong vòng 05 ngày làm việc. Nếu Quý vị đã thanh toán, vui lòng bỏ qua thông báo này. Trân trọng cảm ơn!',
      ],
      'TNTT'
    ),
  },
  {
    id: 'acc_kiemke_taisan',
    category: 'accounting',
    title: 'Biên bản kiểm kê tài sản cố định',
    subtitle: 'Theo sổ sách, thực tế & chênh lệch',
    codePrefix: 'BBKK',
    docTypeLabel: 'BIÊN BẢN KIỂM KÊ',
    buildBody: (f) => `
${nd30Header(f, 'BBKK')}
<h2 style="text-align:center;">BIÊN BẢN KIỂM KÊ TÀI SẢN CỐ ĐỊNH</h2>
<p>Ban kiểm kê ${f.company} tiến hành kiểm kê thực tế tài sản bộ phận ${f.counterparty} vào ${f.dateStr}:</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:10%"/><col style="width:40%"/><col style="width:16%"/><col style="width:16%"/><col style="width:18%"/></colgroup>
  <thead><tr><th>STT</th><th>Tên tài sản / Thiết bị</th><th>Sổ sách</th><th>Thực tế</th><th>Giá trị</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>01</td><td>01</td><td>${f.amount}</td></tr>
  </tbody>
</table>
${dualSignBlock('Trưởng bộ phận quản lý', f.counterparty, 'Trưởng ban kiểm kê', f.signerName)}`,
  },
  {
    id: 'acc_thanhly_ts',
    category: 'accounting',
    title: 'Biên bản thanh lý tài sản / công cụ dụng cụ',
    subtitle: 'Hết khấu hao / hư hỏng không thể sửa chữa',
    codePrefix: 'BBTLTS',
    docTypeLabel: 'THANH LÝ TÀI SẢN',
    buildBody: makeStandardAdminDoc(
      'BIÊN BẢN THANH LÝ TÀI SẢN',
      'Tài sản: {{SUBJECT}}',
      [
        'Hội đồng thanh lý tài sản {{COMPANY}} cùng đại diện {{COUNTERPARTY}} xác nhận thanh lý hạng mục: <strong>{{SUBJECT}}</strong>.',
        'Giá trị thu hồi dự kiến: <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>). Tài sản đã được ghi giảm khỏi sổ theo dõi kế toán kể từ {{DATE}}.',
      ],
      'BBTLTS'
    ),
  },
  {
    id: 'acc_baocao_taichinh',
    category: 'accounting',
    title: 'Báo cáo doanh thu – chi phí – lợi nhuận tháng',
    subtitle: 'Tóm tắt P&L nhanh cho Ban Giám đốc',
    codePrefix: 'BCTC',
    docTypeLabel: 'BÁO CÁO TÀI CHÍNH',
    buildBody: (f) => `
${nd30Header(f, 'BCTC')}
<h2 style="text-align:center;">BÁO CÁO DOANH THU &amp; CHI PHÍ</h2>
<p style="text-align:center;"><em>Kỳ báo cáo: ${f.subject} — ${f.dateStr}</em></p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:55%"/><col style="width:25%"/><col style="width:20%"/></colgroup>
  <thead><tr><th>Chỉ tiêu tài chính</th><th>Thực hiện (VNĐ)</th><th>% Kế hoạch</th></tr></thead>
  <tbody>
    <tr><td>Tổng doanh thu thuần</td><td>${f.amount}</td><td>106%</td></tr>
    <tr><td>Tổng chi phí vận hành</td><td>65% doanh thu</td><td>98%</td></tr>
    <tr><td><strong>Lợi nhuận trước thuế ước tính</strong></td><td><strong>35% doanh thu</strong></td><td><strong>112%</strong></td></tr>
  </tbody>
</table>
${nd30SignBlock(f)}`,
  },
  {
    id: 'acc_dutoan_ngansach',
    category: 'accounting',
    title: 'Bảng dự toán ngân sách dự án',
    subtitle: 'Phân bổ hạng mục, dự phòng 10% & tổng mức đầu tư',
    codePrefix: 'DTNS',
    docTypeLabel: 'DỰ TOÁN NGÂN SÁCH',
    buildBody: makeStandardAdminDoc(
      'BẢNG DỰ TOÁN NGÂN SÁCH DỰ ÁN',
      'Dự án: {{SUBJECT}}',
      [
        'Đơn vị lập dự toán: {{COUNTERPARTY}} — Tổng hạn mức đề xuất: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>).',
        'Bao gồm: Chi phí triển khai trực tiếp (75%), Nhân sự & vận hành (15%), Dự phòng phát sinh (10%).',
      ],
      'DTNS'
    ),
  },

  // ==================== 4. KINH DOANH – HỢP ĐỒNG (10) ====================
  {
    id: 'biz_baogia',
    category: 'business',
    title: 'Bảng báo giá sản phẩm / dịch vụ',
    subtitle: 'Kèm hiệu lực báo giá & tổng tiền bằng chữ',
    codePrefix: 'BG',
    docTypeLabel: 'BẢNG BÁO GIÁ',
    buildBody: (f) => `
${nd30Header(f, 'BG')}
<h2 style="text-align:center;">BẢNG BÁO GIÁ</h2>
<p><strong>Kính gửi:</strong> ${f.counterparty}</p>
<p>${f.company} trân trọng gửi tới Quý Khách hàng báo giá cho hạng mục: <strong>${f.subject}</strong>:</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:8%"/><col style="width:42%"/><col style="width:12%"/><col style="width:18%"/><col style="width:20%"/></colgroup>
  <thead><tr><th>STT</th><th>Tên hàng hóa / Dịch vụ</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>${f.subject}</td><td>01</td><td>${f.amount}</td><td><strong>${f.amount}</strong></td></tr>
    <tr><td colspan="4"><strong>TỔNG GIÁ TRỊ THANH TOÁN (ĐÃ GỒM VAT)</strong></td><td><strong>${f.amount}</strong></td></tr>
  </tbody>
</table>
<p><strong>Bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
<p><em>Báo giá có hiệu lực trong vòng 15 ngày kể từ ${f.dateStr}.</em></p>
${nd30SignBlock(f)}`,
  },
  {
    id: 'biz_hd_muaban',
    category: 'business',
    title: 'Hợp đồng mua bán hàng hóa',
    subtitle: 'Chuẩn Luật Thương mại 2005',
    codePrefix: 'HĐMB',
    docTypeLabel: 'HỢP ĐỒNG MUA BÁN',
    buildBody: (f) => `
${nd30Header(f, 'HĐMB')}
<h2 style="text-align:center;">HỢP ĐỒNG MUA BÁN HÀNG HÓA</h2>
<p><strong>BÊN BÁN (Bên A):</strong> ${f.company} — Đại diện: ${f.signerName} (${f.signerTitle}).</p>
<p><strong>BÊN MUA (Bên B):</strong> ${f.counterparty}.</p>
<p><strong>Điều 1. Đối tượng hợp đồng:</strong> Bên A bán cho Bên B lô hàng: <strong>${f.subject}</strong> đảm bảo đúng tiêu chuẩn chất lượng, xuất xứ rõ ràng.</p>
<p><strong>Điều 2. Tổng giá trị &amp; Thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Thanh toán 50% khi ký hợp đồng, 50% khi bàn giao nghiệm thu.</p>
<p><strong>Điều 3. Bảo hành &amp; Phạt vi phạm:</strong> Bảo hành 12 tháng; phạt chậm giao/chậm thanh toán 0,05%/ngày, tối đa 8% phần nghĩa vụ vi phạm.</p>
${dualSignBlock('Đại diện Bên Mua (Bên B)', f.counterparty, 'Đại diện Bên Bán (Bên A)', f.signerName)}`,
  },
  {
    id: 'biz_hd_dichvu',
    category: 'business',
    title: 'Hợp đồng cung cấp dịch vụ',
    subtitle: 'SLA, nghiệm thu & bảo mật thông tin',
    codePrefix: 'HĐDV',
    docTypeLabel: 'HỢP ĐỒNG DỊCH VỤ',
    buildBody: (f) => `
${nd30Header(f, 'HĐDV')}
<h2 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h2>
<p>Giữa <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> về việc triển khai dịch vụ: <strong>${f.subject}</strong>.</p>
<p><strong>Phí dịch vụ trọn gói:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p>Hai bên cam kết tuân thủ tiến độ, tiêu chuẩn chất lượng SLA và nghĩa vụ bảo mật dữ liệu tuyệt đối.</p>
${dualSignBlock('Đại diện Khách hàng', f.counterparty, 'Đại diện Nhà cung cấp', f.signerName)}`,
  },
  {
    id: 'biz_hd_thue_vp',
    category: 'business',
    title: 'Hợp đồng thuê văn phòng / mặt bằng',
    subtitle: 'Tiền đặt cọc, thanh toán & bàn giao mặt bằng',
    codePrefix: 'HĐTVP',
    docTypeLabel: 'HỢP ĐỒNG THUÊ',
    buildBody: (f) => `
${nd30Header(f, 'HĐTVP')}
<h2 style="text-align:center;">HỢP ĐỒNG THUÊ VĂN PHÒNG</h2>
<p><strong>Bên cho thuê:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Bên thuê:</strong> ${f.company} (${f.signerName}).</p>
<p><strong>Địa điểm thuê:</strong> ${f.subject}. <strong>Giá thuê hàng tháng:</strong> <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>). Tiền cọc bằng 02 tháng tiền thuê.</p>
${dualSignBlock('Bên cho thuê', f.counterparty, 'Bên thuê', f.signerName)}`,
  },
  {
    id: 'biz_bb_nghiemthu',
    category: 'business',
    title: 'Biên bản nghiệm thu & bàn giao',
    subtitle: 'Căn cứ xuất hóa đơn GTGT và thanh toán',
    codePrefix: 'BBNT',
    docTypeLabel: 'BIÊN BẢN NGHIỆM THU',
    buildBody: (f) => `
${nd30Header(f, 'BBNT')}
<h2 style="text-align:center;">BIÊN BẢN NGHIỆM THU VÀ BÀN GIAO</h2>
<p>Hôm nay, ${f.dateStr}, đại diện <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> thống nhất nghiệm thu hoàn thành 100% hạng mục: <strong>${f.subject}</strong>.</p>
<p><strong>Giá trị nghiệm thu làm căn cứ thanh toán:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
${dualSignBlock('Đại diện Bên B', f.counterparty, 'Đại diện Bên A', f.signerName)}`,
  },
  {
    id: 'biz_bb_thanhly',
    category: 'business',
    title: 'Biên bản thanh lý hợp đồng',
    subtitle: 'Xác nhận hoàn tất mọi nghĩa vụ hai bên',
    codePrefix: 'BBTL',
    docTypeLabel: 'THANH LÝ HỢP ĐỒNG',
    buildBody: (f) => `
${nd30Header(f, 'BBTL')}
<h2 style="text-align:center;">BIÊN BẢN THANH LÝ HỢP ĐỒNG</h2>
<p>Hai bên <strong>${f.company}</strong> và <strong>${f.counterparty}</strong> xác nhận đã hoàn thành đầy đủ nghĩa vụ bàn giao và thanh toán tổng giá trị <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>) đối với nội dung: ${f.subject}. Hợp đồng chính thức chấm dứt kể từ ${f.dateStr}.</p>
${dualSignBlock('Đại diện Bên B', f.counterparty, 'Đại diện Bên A', f.signerName)}`,
  },
  {
    id: 'biz_thu_chaohang',
    category: 'business',
    title: 'Thư chào hàng & giới thiệu giải pháp',
    subtitle: 'Thuyết phục B2B kèm ưu đãi khách hàng mới',
    codePrefix: 'TCH',
    docTypeLabel: 'THƯ CHÀO HÀNG',
    buildBody: makeStandardAdminDoc(
      'THƯ CHÀO HÀNG & ĐỀ XUẤT HỢP TÁC',
      'Kính gửi Quý Đối tác {{COUNTERPARTY}}',
      [
        '{{COMPANY}} trân trọng giới thiệu đến Quý Đối tác giải pháp chuyên biệt: <strong>{{SUBJECT}}</strong> với chi phí tối ưu chỉ từ <strong>{{AMOUNT}}</strong>.',
        'Chúng tôi cam kết chất lượng chuẩn mực, hỗ trợ kỹ thuật 24/7 và chính sách chiết khấu hấp dẫn cho đơn hàng ký kết trong tháng này.',
      ],
      'TCH'
    ),
  },
  {
    id: 'biz_proposal',
    category: 'business',
    title: 'Hồ sơ đề xuất dự án (Project Proposal)',
    subtitle: 'Bối cảnh, giải pháp, lộ trình & đầu tư',
    codePrefix: 'PRJ',
    docTypeLabel: 'ĐỀ XUẤT DỰ ÁN',
    buildBody: makeStandardAdminDoc(
      'HỒ SƠ ĐỀ XUẤT DỰ ÁN (PROPOSAL)',
      'Dự án: {{SUBJECT}} — Khách hàng: {{COUNTERPARTY}}',
      [
        '<strong>1. Tóm tắt điều hành:</strong> {{COMPANY}} đề xuất giải pháp tổng thể giúp {{COUNTERPARTY}} triển khai nhanh {{SUBJECT}} trong 6 tuần.',
        '<strong>2. Lộ trình 3 giai đoạn:</strong> Khảo sát & Thiết kế (Tuần 1-2) → Triển khai & Kiểm thử (Tuần 3-5) → Bàn giao & Đào tạo (Tuần 6).',
        '<strong>3. Tổng mức đầu tư đề xuất:</strong> <strong>{{AMOUNT}}</strong> (<em>{{AMOUNT_WORDS}}</em>).',
      ],
      'PRJ'
    ),
  },
  {
    id: 'biz_mou',
    category: 'business',
    title: 'Biên bản ghi nhớ hợp tác chiến lược (MOU)',
    subtitle: 'Khung hợp tác song phương giữa hai doanh nghiệp',
    codePrefix: 'MOU',
    docTypeLabel: 'BIÊN BẢN GHI NHỚ',
    buildBody: (f) => `
${nd30Header(f, 'MOU')}
<h2 style="text-align:center;">BIÊN BẢN GHI NHỚ HỢP TÁC (MOU)</h2>
<p><strong>${f.company}</strong> và <strong>${f.counterparty}</strong> thống nhất thiết lập quan hệ đối tác chiến lược trong lĩnh vực: <strong>${f.subject}</strong> kể từ ${f.dateStr}.</p>
<p>Hai bên ưu tiên chia sẻ nguồn lực, phối hợp phát triển sản phẩm chung và ký kết hợp đồng chi tiết cho từng dự án cụ thể.</p>
${dualSignBlock('Đại diện Đối tác', f.counterparty, 'Đại diện ' + f.company, f.signerName)}`,
  },
  {
    id: 'biz_po',
    category: 'business',
    title: 'Phiếu đặt hàng (Purchase Order - PO)',
    subtitle: 'Chuẩn mua hàng doanh nghiệp',
    codePrefix: 'PO',
    docTypeLabel: 'PHIẾU ĐẶT HÀNG',
    buildBody: (f) => `
${nd30Header(f, 'PO')}
<h2 style="text-align:center;">PHIẾU ĐẶT HÀNG (PURCHASE ORDER)</h2>
<p><strong>Nhà cung cấp:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị đặt hàng:</strong> ${f.company}</p>
<p><strong>Nội dung đặt hàng:</strong> ${f.subject} — <strong>Tổng giá trị đơn hàng:</strong> <strong>${f.amount}</strong> (<em>${numberToVietnameseWords(f.amount, 'vnd')}</em>).</p>
<p><strong>Thời hạn giao hàng:</strong> Trong vòng 05 ngày làm việc kể từ ngày xác nhận PO.</p>
${nd30SignBlock(f)}`,
  },

  // ==================== 5. ĐƠN TỪ – CÁ NHÂN – HỌC THUẬT (8) ====================
  {
    id: 'per_xacnhan_ct',
    category: 'personal',
    title: 'Giấy xác nhận công tác & thu nhập',
    subtitle: 'Dùng làm hồ sơ ngân hàng / visa',
    codePrefix: 'GXN',
    docTypeLabel: 'GIẤY XÁC NHẬN',
    buildBody: makeStandardAdminDoc(
      'GIẤY XÁC NHẬN CÔNG TÁC & THU NHẬP',
      'Xác nhận cho Ông/Bà {{COUNTERPARTY}}',
      [
        '<strong>{{COMPANY}}</strong> xác nhận Ông/Bà <strong>{{COUNTERPARTY}}</strong> hiện đang công tác chính thức tại Công ty với chức danh: {{SUBJECT}}.',
        'Mức thu nhập bình quân hàng tháng: <strong>{{AMOUNT}}</strong> (<em>Bằng chữ: {{AMOUNT_WORDS}}</em>). Giấy này cấp theo đề nghị của cá nhân để hoàn thiện hồ sơ hành chính.',
      ],
      'GXN'
    ),
  },
  {
    id: 'per_cv',
    category: 'personal',
    title: 'Hồ sơ năng lực cá nhân (CV Chuyên nghiệp)',
    subtitle: 'Bố cục hiện đại, rõ mục tiêu & kinh nghiệm',
    codePrefix: 'CV',
    docTypeLabel: 'CURRICULUM VITAE',
    buildBody: (f) => `
<h1 style="margin-bottom:4px;">${f.counterparty.toUpperCase()}</h1>
<p><strong>Vị trí ứng tuyển:</strong> ${f.subject} &nbsp;|&nbsp; <strong>Thành phố:</strong> ${f.city}</p>
<hr/>
<h3>1. MỤC TIÊU NGHỀ NGHIỆP</h3>
<p>Ứng dụng kinh nghiệm chuyên môn và tư duy giải quyết vấn đề để đóng góp trực tiếp vào mục tiêu tăng trưởng của ${f.company}.</p>
<h3>2. KINH NGHIỆM LÀM VIỆC</h3>
<p><strong>Chuyên viên cao cấp (2023 – Nay):</strong> Phụ trách triển khai ${f.subject}, tối ưu hiệu suất công việc tăng 35%.</p>
<h3>3. HỌC VẤN &amp; KỸ NĂNG</h3>
<p>Cử nhân Kinh tế / Công nghệ Thông tin — Thành thạo Microsoft Office 365, quản trị dự án &amp; tiếng Anh giao tiếp.</p>`,
  },
  {
    id: 'per_cover_letter',
    category: 'personal',
    title: 'Thư xin việc (Cover Letter)',
    subtitle: 'Ấn tượng gửi nhà tuyển dụng',
    codePrefix: 'CL',
    docTypeLabel: 'THƯ ỨNG TUYỂN',
    buildBody: (f) => `
<p><strong>Kính gửi:</strong> Bộ phận Tuyển dụng — ${f.company}</p>
<h2 style="text-align:center;">THƯ ỨNG TUYỂN VỊ TRÍ ${f.subject.toUpperCase()}</h2>
<p>Tôi tên là <strong>${f.counterparty}</strong>. Qua thông tin tuyển dụng của Quý Công ty, tôi rất ấn tượng với tầm nhìn phát triển và xin ứng tuyển vào vị trí <strong>${f.subject}</strong>.</p>
<p>Với kinh nghiệm thực tiễn cùng tinh thần trách nhiệm cao, tôi tin mình có thể nhanh chóng hòa nhập và tạo giá trị thực chất cho đội ngũ. Rất mong có cơ hội trao đổi trực tiếp tại buổi phỏng vấn. Trân trọng cảm ơn!</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'per_don_kiennghi',
    category: 'personal',
    title: 'Đơn kiến nghị / đề xuất cải tiến',
    subtitle: 'Trình bày vấn đề & giải pháp rõ ràng',
    codePrefix: 'ĐKN',
    docTypeLabel: 'ĐƠN KIẾN NGHỊ',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">ĐƠN KIẾN NGHỊ &amp; ĐỀ XUẤT</h2>
<p><strong>Kính gửi:</strong> ${f.company}</p>
<p>Tôi tên là: <strong>${f.counterparty}</strong>. Nay tôi làm đơn này kính đề nghị Quý Cơ quan xem xét, giải quyết nội dung: <strong>${f.subject}</strong>.</p>
<p>Rất mong nhận được sự quan tâm và phản hồi sớm. Xin chân thành cảm ơn!</p>
<p style="text-align:right;"><em>${f.city}, ${f.dateStr}</em><br/><strong>${f.counterparty}</strong></p>`,
  },
  {
    id: 'per_thoathuan_ds',
    category: 'personal',
    title: 'Biên bản thỏa thuận dân sự / vay mượn',
    subtitle: 'Đầy đủ số tiền bằng chữ, thời hạn & cam kết',
    codePrefix: 'BBTT',
    docTypeLabel: 'THỎA THUẬN DÂN SỰ',
    buildBody: (f) => `
<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
<h2 style="text-align:center;">BIÊN BẢN THỎA THUẬN</h2>
<p>Hôm nay, ${f.dateStr}, tại ${f.city}, giữa <strong>${f.signerName}</strong> (Bên A) và <strong>${f.counterparty}</strong> (Bên B) tự nguyện lập thỏa thuận về việc: <strong>${f.subject}</strong>.</p>
<p><strong>Giá trị thỏa thuận:</strong> <strong>${f.amount}</strong> (<em>Bằng chữ: ${numberToVietnameseWords(f.amount, 'vnd')}</em>). Hai bên hoàn toàn minh mẫn và cam kết thực hiện đúng nội dung đã ký.</p>
${dualSignBlock('Bên B', f.counterparty, 'Bên A', f.signerName)}`,
  },
  {
    id: 'per_decuong_lv',
    category: 'personal',
    title: 'Đề cương luận văn / báo cáo thực tập',
    subtitle: 'Cấu trúc chuẩn 3 chương học thuật',
    codePrefix: 'LV',
    docTypeLabel: 'ĐỀ CƯƠNG LUẬN VĂN',
    buildBody: (f) => `
<h1 style="text-align:center;">ĐỀ CƯƠNG CHI TIẾT LUẬN VĂN TỐT NGHIỆP</h1>
<p style="text-align:center;"><strong>Đề tài:</strong> ${f.subject}</p>
<p style="text-align:center;"><strong>Sinh viên thực hiện:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị nghiên cứu:</strong> ${f.company}</p>
<h2>CHƯƠNG 1. CƠ SỞ LÝ LUẬN VÀ TỔNG QUAN NGHIÊN CỨU</h2>
<p>1.1. Khái niệm và vai trò của vấn đề nghiên cứu.<br/>1.2. Tổng quan tình hình nghiên cứu trong và ngoài nước.</p>
<h2>CHƯƠNG 2. THỰC TRẠNG TẠI ${f.company.toUpperCase()}</h2>
<p>2.1. Giới thiệu tổng quan đơn vị.<br/>2.2. Phân tích số liệu thực trạng và các điểm nghẽn.</p>
<h2>CHƯƠNG 3. GIẢI PHÁP VÀ KIẾN NGHỊ HOÀN THIỆN</h2>
<p>3.1. Nhóm giải pháp trọng tâm.<br/>3.2. Lộ trình triển khai và kiến nghị.</p>`,
  },
  {
    id: 'per_nhatky_tt',
    category: 'personal',
    title: 'Nhật ký thực tập doanh nghiệp theo tuần',
    subtitle: 'Bảng theo dõi công việc & xác nhận hướng dẫn',
    codePrefix: 'NKTT',
    docTypeLabel: 'NHẬT KÝ THỰC TẬP',
    buildBody: (f) => `
<h2 style="text-align:center;">NHẬT KÝ THỰC TẬP DOANH NGHIỆP</h2>
<p><strong>Sinh viên:</strong> ${f.counterparty} &nbsp;|&nbsp; <strong>Đơn vị tiếp nhận:</strong> ${f.company} &nbsp;|&nbsp; <strong>Chủ đề:</strong> ${f.subject}</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:16%"/><col style="width:44%"/><col style="width:40%"/></colgroup>
  <thead><tr><th>Tuần</th><th>Công việc thực hiện</th><th>Kết quả &amp; Bài học kinh nghiệm</th></tr></thead>
  <tbody>
    <tr><td>Tuần 1</td><td>Làm quen quy trình &amp; tài liệu nội bộ</td><td>Hiểu rõ cơ cấu vận hành đơn vị</td></tr>
    <tr><td>Tuần 2</td><td>Tham gia hỗ trợ ${f.subject}</td><td>Hoàn thành báo cáo phân tích đầu tiên</td></tr>
  </tbody>
</table>
${dualSignBlock('Sinh viên thực tập', f.counterparty, 'Cán bộ hướng dẫn', f.signerName)}`,
  },
  {
    id: 'per_xacnhan_luong',
    category: 'personal',
    title: 'Đơn xin xác nhận bảng lương 3 tháng gần nhất',
    subtitle: 'Kèm bảng kê thu nhập rõ ràng',
    codePrefix: 'XNBL',
    docTypeLabel: 'XÁC NHẬN BẢNG LƯƠNG',
    buildBody: (f) => `
${nd30Header(f, 'XNBL')}
<h2 style="text-align:center;">BẢNG XÁC NHẬN THU NHẬP 03 THÁNG</h2>
<p>Xác nhận thu nhập thực lĩnh của Ông/Bà <strong>${f.counterparty}</strong> (Bộ phận: ${f.subject}):</p>
<table style="width:100%;table-layout:fixed;">
  <colgroup><col style="width:30%"/><col style="width:35%"/><col style="width:35%"/></colgroup>
  <thead><tr><th>Tháng</th><th>Hình thức chi trả</th><th>Thu nhập thực lĩnh</th></tr></thead>
  <tbody>
    <tr><td>Tháng gần nhất 1</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
    <tr><td>Tháng gần nhất 2</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
    <tr><td>Tháng gần nhất 3</td><td>Chuyển khoản ngân hàng</td><td>${f.amount}</td></tr>
  </tbody>
</table>
<p><strong>Thu nhập trung bình bằng chữ:</strong> <em>${numberToVietnameseWords(f.amount, 'vnd')}</em></p>
${nd30SignBlock(f)}`,
  },
];
