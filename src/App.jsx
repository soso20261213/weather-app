import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Star,
  Droplets,
  Wind,
  Sun,
  CloudRain,
  MapPin,
  Radar,
  CloudSun,
  X,
  RefreshCw,
} from 'lucide-react';
import { COUNTRIES, DEFAULT_LOCATION, PRESET_LOCATIONS } from './data/locations';
import {
  fetchWeatherData,
  formatLocalTime,
  formatWeekday,
  searchLocations,
  uvLevel,
  wmoInfo,
} from './utils/weather';
import RadarMap from './components/RadarMap';

const FAV_KEY = 'tw-jp-kr-weather-favs-v1';

function loadFavs() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getInitialParams() {
  try {
    const p = new URLSearchParams(window.location.search);
    const c = (p.get('country') || '').toUpperCase();
    const validC = c === 'JP' || c === 'KR' || c === 'TW' ? c : 'TW';
    const v = p.get('view') === 'radar' ? 'radar' : 'weather';
    const locId = p.get('loc') || '';
    const preset = (PRESET_LOCATIONS[validC] || []).find((x) => x.id === locId);
    if (preset) return { country: validC, location: preset, view: v };
    const lat = parseFloat(p.get('lat'));
    const lon = parseFloat(p.get('lon'));
    const name = p.get('name');
    if (!isNaN(lat) && !isNaN(lon) && name) {
      return {
        country: validC,
        location: {
          id: locId || `${validC.toLowerCase()}-${lat.toFixed(2)}-${lon.toFixed(2)}`,
          country: validC,
          name,
          fullName: p.get('fullName') || name,
          lat,
          lon,
          tz: p.get('tz') || (validC === 'JP' ? 'Asia/Tokyo' : validC === 'KR' ? 'Asia/Seoul' : 'Asia/Taipei'),
        },
        view: v,
      };
    }
    return { country: validC, location: PRESET_LOCATIONS[validC]?.[0] || DEFAULT_LOCATION, view: v };
  } catch {
    return { country: 'TW', location: DEFAULT_LOCATION, view: 'weather' };
  }
}

export default function App() {
  const init = useMemo(() => getInitialParams(), []);
  const [country, setCountry] = useState(init.country);
  const [location, setLocation] = useState(init.location);
  const [view, setView] = useState(init.view); // 'weather' | 'radar'
  const [forecastDays, setForecastDays] = useState(7); // 7 | 14 | 21
  const [favs, setFavs] = useState(loadFavs);

  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const [localTime, setLocalTime] = useState('');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // 保存最愛
  useEffect(() => {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favs));
    } catch {
      // ignore storage errors
    }
  }, [favs]);

  // 抓取即時與 21 天預報
  const loadWeather = async (loc) => {
    setLoading(true);
    setErrMsg('');
    try {
      const data = await fetchWeatherData(loc);
      setWeather(data);
      setLocalTime(formatLocalTime(data.timezone || loc.tz));
    } catch (err) {
      setErrMsg(err.message || '資料載入失敗，請稍後再試');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather(location);
  }, [location]);

  // 更新當地時間
  useEffect(() => {
    const tz = weather?.timezone || location.tz;
    setLocalTime(formatLocalTime(tz));
    const timer = setInterval(() => setLocalTime(formatLocalTime(tz)), 30000);
    return () => clearInterval(timer);
  }, [weather?.timezone, location.tz]);

  // 搜尋 debounce
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const hits = await searchLocations(q);
      setResults(hits);
      setSearching(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectCountry = (cid) => {
    setCountry(cid);
    const first = PRESET_LOCATIONS[cid]?.[0];
    if (first) setLocation(first);
  };

  const handleSelectLocation = (loc) => {
    setCountry(loc.country || 'TW');
    setLocation(loc);
    setQuery('');
    setResults([]);
  };

  const isFav = useMemo(
    () => favs.some((f) => f.id === location.id),
    [favs, location.id]
  );

  const toggleFav = () => {
    setFavs((prev) => {
      if (prev.some((f) => f.id === location.id)) {
        return prev.filter((f) => f.id !== location.id);
      }
      return [location, ...prev].slice(0, 12);
    });
  };

  const curMeta = weather
    ? wmoInfo(weather.current.code, weather.current.isDay)
    : { label: '—', emoji: '⛅', theme: 'rainy' };
  const uvMeta = uvLevel(weather?.current?.uv);

  const visibleDaily = useMemo(() => {
    if (!weather?.daily) return [];
    return weather.daily.slice(0, forecastDays);
  }, [weather?.daily, forecastDays]);

  const tempRange = useMemo(() => {
    if (!visibleDaily.length) return { min: 0, max: 30 };
    const min = Math.min(...visibleDaily.map((d) => d.tmin));
    const max = Math.max(...visibleDaily.map((d) => d.tmax));
    return { min, max: max === min ? min + 1 : max };
  }, [visibleDaily]);

  return (
    <div className={`app-bg theme-${curMeta.theme}`}>
      <div className="container">
        {/* 頂部導覽與搜尋 */}
        <header className="glass topbar">
          <div className="brand-row">
            <div className="brand">
              <CloudSun size={24} />
              <span>台日韓即時天氣</span>
            </div>
            <button
              type="button"
              className="fav-btn"
              onClick={() => loadWeather(location)}
              aria-label="重新整理天氣"
              style={{ padding: '6px 10px' }}
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              更新
            </button>
          </div>

          {/* 國家分頁 */}
          <div className="country-tabs" role="tablist" aria-label="國家切換">
            {COUNTRIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={country === c.id}
                className={`country-btn ${country === c.id ? 'active' : ''}`}
                onClick={() => handleSelectCountry(c.id)}
              >
                {c.flag} {c.name}
              </button>
            ))}
          </div>

          {/* 搜尋鄉鎮市區 */}
          <div className="search-wrap">
            <div className="search-box">
              <Search size={17} opacity={0.8} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋台日韓鄉鎮市區（例：礁溪、京都、弘大）"
                aria-label="搜尋地點"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#fff',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                  }}
                  aria-label="清除搜尋"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            {query.trim() && (
              <div className="search-dropdown">
                {searching ? (
                  <div className="search-item">搜尋中…</div>
                ) : results.length ? (
                  results.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="search-item"
                      onClick={() => handleSelectLocation(r)}
                    >
                      <span>{r.fullName}</span>
                      <span style={{ opacity: 0.7, fontSize: '0.8rem' }}>{r.country}</span>
                    </button>
                  ))
                ) : (
                  <div className="search-item">找不到相符的台日韓地點</div>
                )}
              </div>
            )}
          </div>

          {/* 快速切換列（台灣預設只放：冬山、羅東、宜蘭） */}
          <div className="pill-row" aria-label="快速切換城市">
            {PRESET_LOCATIONS[country].map((loc) => (
              <button
                key={loc.id}
                type="button"
                className={`loc-pill ${location.id === loc.id ? 'active' : ''}`}
                onClick={() => handleSelectLocation(loc)}
              >
                <MapPin size={13} />
                {loc.name}
              </button>
            ))}
          </div>

          {/* 我的最愛 */}
          {favs.length > 0 && (
            <>
              <div className="section-label">我的最愛</div>
              <div className="pill-row" aria-label="我的最愛地點">
                {favs.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`loc-pill fav-pill ${location.id === f.id ? 'active' : ''}`}
                    onClick={() => handleSelectLocation(f)}
                  >
                    <Star size={12} fill="currentColor" />
                    {f.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </header>

        {/* 功能切換：天氣預報 / 雷達與雨區圖 */}
        <div className="view-tabs" role="tablist">
          <button
            type="button"
            className={`view-tab ${view === 'weather' ? 'active' : ''}`}
            onClick={() => setView('weather')}
          >
            <CloudSun size={18} />
            即時天氣與預報
          </button>
          <button
            type="button"
            className={`view-tab ${view === 'radar' ? 'active' : ''}`}
            onClick={() => setView('radar')}
          >
            <Radar size={18} />
            雷達與雨區圖
          </button>
        </div>

        {view === 'radar' ? (
          <RadarMap location={location} countryId={country} />
        ) : (
          <>
            {/* 即時天氣卡片 */}
            <section className="glass hero-card">
              <div className="hero-top">
                <div>
                  <h1 className="loc-title">
                    <MapPin size={22} />
                    {location.fullName || location.name}
                  </h1>
                  <p className="loc-sub">當地時間：{localTime || '讀取中…'}</p>
                </div>
                <button
                  type="button"
                  className={`fav-btn ${isFav ? 'is-fav' : ''}`}
                  onClick={toggleFav}
                >
                  <Star size={14} fill={isFav ? 'currentColor' : 'none'} />
                  {isFav ? '已收藏' : '收藏'}
                </button>
              </div>

              {loading && !weather ? (
                <div className="status-box">正在讀取即時氣象資料…</div>
              ) : errMsg ? (
                <div className="status-box">{errMsg}</div>
              ) : (
                weather && (
                  <>
                    <div className="hero-temp-row">
                      <div className="temp-big">{weather.current.temp}°</div>
                      <div className="hero-cond">
                        <div className="hero-emoji">{curMeta.emoji}</div>
                        <div className="hero-label">{curMeta.label}</div>
                        <div className="hero-feels">體感 {weather.current.feelsLike}°C</div>
                      </div>
                    </div>

                    <div className="metrics-grid">
                      <div className="metric-box">
                        <div className="metric-label">
                          <Droplets size={14} /> 濕度
                        </div>
                        <div className="metric-val">{weather.current.humidity}%</div>
                      </div>
                      <div className="metric-box">
                        <div className="metric-label">
                          <Wind size={14} /> 風速
                        </div>
                        <div className="metric-val">{weather.current.windSpeed} km/h</div>
                      </div>
                      <div className="metric-box">
                        <div className="metric-label">
                          <CloudRain size={14} /> 降雨機率
                        </div>
                        <div className="metric-val">{weather.current.precipProb}%</div>
                      </div>
                      <div className="metric-box">
                        <div className="metric-label">
                          <Sun size={14} /> 紫外線
                        </div>
                        <div className="metric-val" style={{ color: uvMeta.color }}>
                          {weather.current.uv}{' '}
                          <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                            {uvMeta.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )
              )}
            </section>

            {/* 未來 24 小時逐時預報 */}
            {weather && (
              <section className="glass panel-card">
                <div className="panel-head">
                  <h2>未來 24 小時逐時預報</h2>
                </div>
                <div className="hourly-scroll">
                  {weather.hourly.map((h, i) => {
                    const m = wmoInfo(h.code, h.isDay);
                    return (
                      <div className="hour-item" key={h.time}>
                        <span className="hour-time">{i === 0 ? '現在' : h.hour}</span>
                        <span className="hour-emoji">{m.emoji}</span>
                        <span className="hour-temp">{h.temp}°</span>
                        <span className="hour-prob">💧 {h.prob}%</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 7 / 14 / 21 天多日預報 */}
            {weather && (
              <section className="glass panel-card">
                <div className="panel-head">
                  <h2>多日預報</h2>
                  <div className="seg-group" role="group" aria-label="預報天數">
                    {[7, 14, 21].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`seg-btn ${forecastDays === d ? 'active' : ''}`}
                        onClick={() => setForecastDays(d)}
                      >
                        {d} 天
                      </button>
                    ))}
                  </div>
                </div>

                <div className="daily-list">
                  {visibleDaily.map((d, i) => {
                    const { md, week } = formatWeekday(d.date);
                    const m = wmoInfo(d.code, 1);
                    const leftPct =
                      ((d.tmin - tempRange.min) / (tempRange.max - tempRange.min)) * 100;
                    const widthPct = Math.max(
                      10,
                      ((d.tmax - d.tmin) / (tempRange.max - tempRange.min)) * 100
                    );
                    return (
                      <div
                        key={d.date}
                        className={`daily-row ${d.isExtended ? 'extended' : ''}`}
                      >
                        <div className="d-date">
                          <span>{i === 0 ? '今天' : `${md} ${week}`}</span>
                          {d.isExtended && <span className="d-tag">延伸趨勢</span>}
                        </div>
                        <div className="d-emoji" title={m.label}>
                          {m.emoji}
                        </div>
                        <div className="d-prob">💧{d.precipProb}%</div>
                        <div className="d-bar-wrap">
                          <div
                            className="d-bar"
                            style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                          />
                        </div>
                        <div className="d-temps">
                          <span className="d-min">{d.tmin}°</span>
                          <span>{d.tmax}°</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {forecastDays === 21 && (
                  <p className="ext-note">
                    ※ 第 1–16 天採 Open-Meteo 標準預報；第 17–21 天採{' '}
                    {weather.extendedSource === 'Seasonal'
                      ? 'Seasonal 季節趨勢預報'
                      : weather.extendedSource === 'Ensemble'
                      ? 'Ensemble 系集預報'
                      : '延伸趨勢推估'}
                    （虛線標示），長期預報僅供參考。
                  </p>
                )}
              </section>
            )}
          </>
        )}

        <footer className="footer-note">
          資料來源：Open-Meteo（免金鑰）｜雷達圖：RainViewer｜底圖：OpenStreetMap
        </footer>
      </div>
    </div>
  );
}
