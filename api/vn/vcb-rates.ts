const VCB_XML_URL = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10';

const FALLBACK_VCB_RATES = [
  { code: 'USD', name: 'US DOLLAR', buy: 25150, transfer: 25180, sell: 25520 },
  { code: 'EUR', name: 'EURO', buy: 26780, transfer: 27050, sell: 28240 },
  { code: 'JPY', name: 'YEN', buy: 161.2, transfer: 162.8, sell: 171.4 },
  { code: 'GBP', name: 'POUND STERLING', buy: 31450, transfer: 31770, sell: 32790 },
  { code: 'AUD', name: 'AUSTRALIAN DOLLAR', buy: 16120, transfer: 16280, sell: 16810 },
  { code: 'SGD', name: 'SINGAPORE DOLLAR', buy: 18590, transfer: 18780, sell: 19380 },
  { code: 'CNY', name: 'YUAN RENMINBI', buy: 3440, transfer: 3475, sell: 3590 },
  { code: 'KRW', name: 'SOUTH KOREAN WON', buy: 16.05, transfer: 17.83, sell: 19.35 },
  { code: 'THB', name: 'THAILAND BAHT', buy: 660, transfer: 733, sell: 760 },
  { code: 'CAD', name: 'CANADIAN DOLLAR', buy: 17750, transfer: 17930, sell: 18510 },
  { code: 'CHF', name: 'SWISS FRANC', buy: 28100, transfer: 28380, sell: 29290 },
  { code: 'HKD', name: 'HONGKONG DOLLAR', buy: 3170, transfer: 3205, sell: 3305 },
  { code: 'TWD', name: 'NEW TAIWAN DOLLAR', buy: 740, transfer: 785, sell: 830 },
];

function parseVcbNumber(raw?: string): number | null {
  if (!raw || raw.trim() === '-' || raw.trim() === '') return null;
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(): Promise<Response> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(VCB_XML_URL, {
      headers: {
        'User-Agent': 'VinaOfficeAI/1.0 (+https://www.vinaoffice.asia)',
        Accept: 'application/xml,text/xml,*/*',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      const xml = await resp.text();
      const dateMatch = xml.match(/<DateTime>([^<]+)<\/DateTime>/i);
      const updatedAt = dateMatch ? dateMatch[1].trim() : new Date().toLocaleString('vi-VN');
      const regex = /<Exrate\s+([^>]+?)\/>/gi;
      const rates: Array<{ code: string; name: string; buy: number | null; transfer: number | null; sell: number | null }> = [];
      let m: RegExpExecArray | null;
      while ((m = regex.exec(xml)) !== null) {
        const attrs = m[1];
        const getAttr = (k: string) => {
          const am = attrs.match(new RegExp(`${k}="([^"]*)"`, 'i'));
          return am ? am[1].trim() : '';
        };
        const code = getAttr('CurrencyCode').toUpperCase();
        if (!code) continue;
        rates.push({
          code,
          name: getAttr('CurrencyName') || code,
          buy: parseVcbNumber(getAttr('Buy')),
          transfer: parseVcbNumber(getAttr('Transfer')),
          sell: parseVcbNumber(getAttr('Sell')),
        });
      }
      if (rates.length > 0) {
        return Response.json(
          {
            ok: true,
            source: 'Vietcombank (VCB Official Realtime)',
            sourceType: 'vcb_official',
            updatedAt,
            rates,
          },
          { headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' } }
        );
      }
    }
  } catch {
    // Fallback below
  }

  return Response.json(
    {
      ok: true,
      source: 'Tỷ giá Tham chiếu Vietcombank',
      sourceType: 'market_fallback',
      updatedAt: new Date().toLocaleString('vi-VN'),
      rates: FALLBACK_VCB_RATES,
    },
    { headers: { 'Cache-Control': 's-maxage=120' } }
  );
}
