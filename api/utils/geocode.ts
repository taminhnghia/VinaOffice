export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  if (!q || q.length > 100) {
    return Response.json({ ok: true, results: [] });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const upstream = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=vi&format=json`;
    const resp = await fetch(upstream, { signal: controller.signal });
    clearTimeout(timer);

    if (!resp.ok) {
      return Response.json({ ok: true, results: [] });
    }
    const data = (await resp.json()) as {
      results?: Array<{
        id?: number;
        name?: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }>;
    };
    const results = (data.results || []).map((item, idx) => ({
      id: String(item.id || `${item.latitude}_${item.longitude}_${idx}`),
      name: item.name || q,
      region: [item.admin1, item.country].filter(Boolean).join(', '),
      lat: item.latitude,
      lon: item.longitude,
      timezone: item.timezone || 'Asia/Ho_Chi_Minh',
    }));

    return Response.json(
      { ok: true, results },
      { headers: { 'Cache-Control': 's-maxage=600' } }
    );
  } catch {
    return Response.json({ ok: true, results: [] });
  }
}
