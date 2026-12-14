export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return Response.json({ ok: false, error: 'Tọa độ lat/lon không hợp lệ.' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const upstream =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure' +
      '&hourly=temperature_2m,weather_code,precipitation_probability' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max' +
      '&timezone=auto&forecast_days=7';
    const resp = await fetch(upstream, { signal: controller.signal });
    clearTimeout(timer);

    if (!resp.ok) {
      return Response.json({ ok: false, error: 'Không thể lấy dữ liệu thời tiết lúc này.' }, { status: 502 });
    }
    const data = await resp.json();
    return Response.json(
      { ok: true, data },
      { headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' } }
    );
  } catch {
    return Response.json({ ok: false, error: 'Kết nối dịch vụ thời tiết bị gián đoạn.' }, { status: 504 });
  }
}
