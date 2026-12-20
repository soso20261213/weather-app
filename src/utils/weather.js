import { EXTRA_SEARCH_LOCATIONS, PRESET_LOCATIONS } from '../data/locations';

export function wmoInfo(code, isDay = 1) {
  if (code === 0) return { label: isDay ? '晴朗' : '晴夜', emoji: isDay ? '☀️' : '🌙', theme: isDay ? 'sunny' : 'night' };
  if (code === 1) return { label: '大致晴朗', emoji: isDay ? '🌤️' : '🌙', theme: isDay ? 'sunny' : 'night' };
  if (code === 2) return { label: '多雲時晴', emoji: isDay ? '⛅' : '☁️', theme: isDay ? 'cloudy' : 'night' };
  if (code === 3) return { label: '陰天', emoji: '☁️', theme: isDay ? 'cloudy' : 'night' };
  if (code === 45 || code === 48) return { label: '起霧', emoji: '🌫️', theme: 'cloudy' };
  if (code >= 51 && code <= 57) return { label: '毛毛雨', emoji: '🌦️', theme: 'rainy' };
  if (code >= 61 && code <= 65) return { label: code === 65 ? '大雨' : '下雨', emoji: '🌧️', theme: 'rainy' };
  if (code === 66 || code === 67) return { label: '凍雨', emoji: '🌧️', theme: 'rainy' };
  if (code >= 71 && code <= 77) return { label: '降雪', emoji: '❄️', theme: 'snowy' };
  if (code >= 80 && code <= 82) return { label: code === 82 ? '豪雨陣雨' : '陣雨', emoji: '🌦️', theme: 'rainy' };
  if (code === 85 || code === 86) return { label: '陣雪', emoji: '🌨️', theme: 'snowy' };
  if (code >= 95) return { label: '雷雨', emoji: '⛈️', theme: 'storm' };
  return { label: '多雲', emoji: '⛅', theme: isDay ? 'cloudy' : 'night' };
}

export function uvLevel(uv) {
  if (uv == null || isNaN(uv)) return { label: '—', color: '#94a3b8' };
  if (uv < 3) return { label: '低量', color: '#4ade80' };
  if (uv < 6) return { label: '中量', color: '#facc15' };
  if (uv < 8) return { label: '高量', color: '#fb923c' };
  if (uv < 11) return { label: '過量', color: '#f87171' };
  return { label: '危險', color: '#c084fc' };
}

export function formatWeekday(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const w = ['日', '一', '二', '三', '四', '五', '六'][dt.getUTCDay()];
  return { md: `${m}/${d}`, week: `週${w}` };
}

export function formatLocalTime(tz) {
  try {
    return new Intl.DateTimeFormat('zh-TW', {
      timeZone: tz || 'Asia/Taipei',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '';
  }
}

export function addDaysYmd(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function estimateExtendedCode(precipProb, precipSum) {
  if (precipSum >= 8 || precipProb >= 70) return 63;
  if (precipSum >= 2 || precipProb >= 45) return 61;
  if (precipSum >= 0.3 || precipProb >= 30) return 80;
  if (precipProb >= 15) return 2;
  return 1;
}

function averageValid(arr) {
  const valid = arr.filter((v) => typeof v === 'number' && !isNaN(v));
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

async function fetchExtendedDays(lat, lon, tz, startDate, endDate, fallbackBase) {
  // 優先嘗試 Open-Meteo Seasonal API（不需 API Key）
  try {
    const url =
      `https://seasonal-api.open-meteo.com/v1/seasonal?latitude=${lat}&longitude=${lon}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&timezone=${encodeURIComponent(tz || 'auto')}` +
      `&start_date=${startDate}&end_date=${endDate}`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      const times = json?.daily?.time || [];
      if (times.length) {
        const tmaxKeys = Object.keys(json.daily).filter((k) => k.startsWith('temperature_2m_max'));
        const tminKeys = Object.keys(json.daily).filter((k) => k.startsWith('temperature_2m_min'));
        const pKeys = Object.keys(json.daily).filter((k) => k.startsWith('precipitation_sum'));
        return times.map((date, i) => {
          const maxV = averageValid(tmaxKeys.map((k) => json.daily[k]?.[i]));
          const minV = averageValid(tminKeys.map((k) => json.daily[k]?.[i]));
          const pVals = pKeys.map((k) => json.daily[k]?.[i]).filter((v) => typeof v === 'number');
          const pAvg = averageValid(pVals);
          const rainMembers = pVals.filter((v) => v >= 0.5).length;
          const prob = pVals.length ? Math.round((rainMembers / pVals.length) * 100) : pAvg >= 1 ? 50 : 25;
          const tmax = maxV != null ? Math.round(maxV) : fallbackBase.max;
          const tmin = minV != null ? Math.round(minV) : fallbackBase.min;
          const psum = pAvg != null ? Math.round(pAvg * 10) / 10 : 0;
          return {
            date,
            tmax,
            tmin,
            precipProb: prob,
            precipSum: psum,
            code: estimateExtendedCode(prob, psum),
            isExtended: true,
            source: 'Seasonal',
          };
        });
      }
    }
  } catch {
    // 轉入 Ensemble / 趨勢備援
  }

  // 備援 1：Open-Meteo Ensemble API
  try {
    const url =
      `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat}&longitude=${lon}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&models=gfs_seamless&timezone=${encodeURIComponent(tz || 'auto')}` +
      `&start_date=${startDate}&end_date=${endDate}`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      const times = json?.daily?.time || [];
      if (times.length) {
        const tmaxKeys = Object.keys(json.daily).filter((k) => k.startsWith('temperature_2m_max'));
        const tminKeys = Object.keys(json.daily).filter((k) => k.startsWith('temperature_2m_min'));
        const pKeys = Object.keys(json.daily).filter((k) => k.startsWith('precipitation_sum'));
        return times.map((date, i) => {
          const maxV = averageValid(tmaxKeys.map((k) => json.daily[k]?.[i]));
          const minV = averageValid(tminKeys.map((k) => json.daily[k]?.[i]));
          const pVals = pKeys.map((k) => json.daily[k]?.[i]).filter((v) => typeof v === 'number');
          const pAvg = averageValid(pVals);
          const rainMembers = pVals.filter((v) => v >= 0.5).length;
          const prob = pVals.length ? Math.round((rainMembers / pVals.length) * 100) : pAvg >= 1 ? 50 : 25;
          const tmax = maxV != null ? Math.round(maxV) : fallbackBase.max;
          const tmin = minV != null ? Math.round(minV) : fallbackBase.min;
          const psum = pAvg != null ? Math.round(pAvg * 10) / 10 : 0;
          return {
            date,
            tmax,
            tmin,
            precipProb: prob,
            precipSum: psum,
            code: estimateExtendedCode(prob, psum),
            isExtended: true,
            source: 'Ensemble',
          };
        });
      }
    }
  } catch {
    // 轉入平滑趨勢備援
  }

  // 備援 2：確保 21 天畫面絕對不報錯，用近 5 天均值產生延伸趨勢參考
  const out = [];
  for (let i = 0; i < 5; i++) {
    const date = addDaysYmd(startDate, i);
    const wave = i % 2 === 0 ? 0 : 1;
    out.push({
      date,
      tmax: fallbackBase.max + (i % 3 === 1 ? 1 : 0),
      tmin: fallbackBase.min - (i % 3 === 2 ? 1 : 0),
      precipProb: Math.max(10, Math.min(80, fallbackBase.prob + (wave ? 5 : -5))),
      precipSum: fallbackBase.psum,
      code: estimateExtendedCode(fallbackBase.prob, fallbackBase.psum),
      isExtended: true,
      source: 'Trend',
    });
  }
  return out;
}

export async function fetchWeatherData(location) {
  const { lat, lon, tz } = location;
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code,uv_index,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max` +
    `&forecast_days=16&timezone=${encodeURIComponent(tz || 'auto')}`;

  const res = await fetch(forecastUrl);
  if (!res.ok) throw new Error('暫時無法取得氣象資料，請稍後再試');
  const data = await res.json();

  const resolvedTz = data.timezone || tz || 'Asia/Taipei';
  const currentTimeStr = data.current?.time || '';

  // 找出未來 24 小時的起點
  const hourlyTimes = data.hourly?.time || [];
  let startIdx = hourlyTimes.findIndex((t) => t >= currentTimeStr.slice(0, 13));
  if (startIdx < 0) startIdx = 0;

  const hourly = hourlyTimes.slice(startIdx, startIdx + 24).map((time, idx) => {
    const i = startIdx + idx;
    return {
      time,
      hour: time.slice(11, 16),
      temp: Math.round(data.hourly.temperature_2m?.[i] ?? 0),
      prob: data.hourly.precipitation_probability?.[i] ?? 0,
      code: data.hourly.weather_code?.[i] ?? 0,
      isDay: data.hourly.is_day?.[i] ?? 1,
      uv: data.hourly.uv_index?.[i] ?? 0,
    };
  });

  const currentUv = hourly[0]?.uv ?? data.daily?.uv_index_max?.[0] ?? 0;
  const currentPrecipProb = hourly[0]?.prob ?? data.daily?.precipitation_probability_max?.[0] ?? 0;

  const dailyStd = (data.daily?.time || []).map((date, i) => ({
    date,
    tmax: Math.round(data.daily.temperature_2m_max?.[i] ?? 0),
    tmin: Math.round(data.daily.temperature_2m_min?.[i] ?? 0),
    precipProb: data.daily.precipitation_probability_max?.[i] ?? 0,
    precipSum: Math.round((data.daily.precipitation_sum?.[i] ?? 0) * 10) / 10,
    code: data.daily.weather_code?.[i] ?? 0,
    uvMax: data.daily.uv_index_max?.[i] ?? null,
    isExtended: false,
    source: 'Forecast',
  }));

  // 第 17–21 天使用 Seasonal / Ensemble 趨勢 API 補足
  const lastStd = dailyStd[dailyStd.length - 1];
  let extended = [];
  if (lastStd) {
    const tail = dailyStd.slice(-5);
    const fallbackBase = {
      max: Math.round(averageValid(tail.map((d) => d.tmax)) ?? lastStd.tmax),
      min: Math.round(averageValid(tail.map((d) => d.tmin)) ?? lastStd.tmin),
      prob: Math.round(averageValid(tail.map((d) => d.precipProb)) ?? lastStd.precipProb),
      psum: Math.round((averageValid(tail.map((d) => d.precipSum)) ?? 0) * 10) / 10,
    };
    const extStart = addDaysYmd(lastStd.date, 1);
    const extEnd = addDaysYmd(lastStd.date, 5);
    extended = await fetchExtendedDays(lat, lon, resolvedTz, extStart, extEnd, fallbackBase);
  }

  return {
    timezone: resolvedTz,
    current: {
      temp: Math.round(data.current?.temperature_2m ?? 0),
      feelsLike: Math.round(data.current?.apparent_temperature ?? 0),
      humidity: Math.round(data.current?.relative_humidity_2m ?? 0),
      windSpeed: Math.round((data.current?.wind_speed_10m ?? 0) * 10) / 10,
      precip: Math.round((data.current?.precipitation ?? 0) * 10) / 10,
      precipProb: currentPrecipProb,
      uv: Math.round(currentUv * 10) / 10,
      code: data.current?.weather_code ?? 0,
      isDay: data.current?.is_day ?? 1,
    },
    hourly,
    daily: [...dailyStd, ...extended],
    extendedSource: extended[0]?.source || 'Seasonal',
  };
}

export async function searchLocations(query) {
  const q = query.trim();
  if (!q) return [];

  const allLocal = [
    ...PRESET_LOCATIONS.TW,
    ...PRESET_LOCATIONS.JP,
    ...PRESET_LOCATIONS.KR,
    ...EXTRA_SEARCH_LOCATIONS,
  ];
  const localHits = allLocal.filter(
    (loc) => loc.name.includes(q) || loc.fullName.includes(q)
  );

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=12&language=zh&format=json`;
    const res = await fetch(url);
    if (!res.ok) return localHits;
    const json = await res.json();
    const allowed = new Set(['TW', 'JP', 'KR']);
    const apiHits = (json.results || [])
      .filter((r) => allowed.has(r.country_code))
      .map((r) => {
        const parts = [r.country, r.admin1, r.name].filter(Boolean);
        return {
          id: `${r.country_code.toLowerCase()}-${r.id}`,
          country: r.country_code,
          name: r.name,
          fullName: [...new Set(parts)].join(' '),
          lat: r.latitude,
          lon: r.longitude,
          tz: r.timezone || (r.country_code === 'JP' ? 'Asia/Tokyo' : r.country_code === 'KR' ? 'Asia/Seoul' : 'Asia/Taipei'),
        };
      });

    const merged = [...localHits];
    apiHits.forEach((h) => {
      if (!merged.some((m) => Math.abs(m.lat - h.lat) < 0.03 && Math.abs(m.lon - h.lon) < 0.03)) {
        merged.push(h);
      }
    });
    return merged.slice(0, 12);
  } catch {
    return localHits;
  }
}
