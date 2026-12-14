export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mst = (url.searchParams.get('mst') || '').replace(/[^0-9-]/g, '').trim();
  if (!/^\d{10}(-\d{3})?$/.test(mst)) {
    return Response.json({ ok: false, error: 'Mã số thuế không đúng định dạng (10 hoặc 13 chữ số).' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(mst)}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      return Response.json({ ok: false, error: 'Không tìm thấy dữ liệu doanh nghiệp cho mã số thuế này.' }, { status: 404 });
    }
    const json = (await resp.json()) as {
      code?: string;
      desc?: string;
      data?: {
        id?: string;
        name?: string;
        internationalName?: string;
        shortName?: string;
        address?: string;
      };
    };

    if (json?.code !== '00' || !json?.data) {
      return Response.json({ ok: false, error: json?.desc || 'Không tìm thấy doanh nghiệp.' }, { status: 404 });
    }

    return Response.json(
      {
        ok: true,
        taxCode: json.data.id || mst,
        name: json.data.name || '',
        internationalName: json.data.internationalName || '',
        shortName: json.data.shortName || '',
        address: json.data.address || '',
        status: 'Đang hoạt động',
        source: 'Cổng Dữ liệu Doanh nghiệp VN (VietQR)',
        checkedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 's-maxage=1800' } }
    );
  } catch {
    return Response.json({ ok: false, error: 'Không kết nối được cổng tra cứu MST. Vui lòng thử lại.' }, { status: 504 });
  }
}
