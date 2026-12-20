import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Play, Pause, Radio, CloudRain, RefreshCw, ExternalLink, Map as MapIcon } from 'lucide-react';
import { COUNTRIES } from '../data/locations';

const CWA_RADAR_TW = 'https://www.cwa.gov.tw/Data/radar/CV1_TW_3600.png';
const CWA_RADAR_WIDE = 'https://www.cwa.gov.tw/Data/radar/CV1_3600.png';
const CWA_RAIN_TW = 'https://www.cwa.gov.tw/Data/rainfall/QZJ.jpg';

export default function RadarMap({ location, countryId }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const overlayRef = useRef(null);
  const layersRef = useRef([]);
  const timerRef = useRef(null);

  // 'cwa-radar' | 'cwa-rain' | 'live'
  const [tab, setTab] = useState(countryId === 'TW' ? 'cwa-radar' : 'live');
  const [cwaScope, setCwaScope] = useState('tw'); // 'tw' | 'wide'
  const [cacheBust, setCacheBust] = useState(() => Date.now());

  const [liveMode, setLiveMode] = useState('radar'); // 'radar' | 'rain'
  const [frames, setFrames] = useState([]);
  const [host, setHost] = useState('https://tilecache.rainviewer.com');
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');

  // 切換到日本／韓國時自動切到動態地圖（氣象署圖資涵蓋台灣附近）
  useEffect(() => {
    if (countryId !== 'TW' && (tab === 'cwa-radar' || tab === 'cwa-rain')) {
      setTab('live');
    } else if (countryId === 'TW' && tab === 'live') {
      // 保持使用者選擇，不做強制覆蓋
    }
  }, [countryId]);

  // 初始化 Leaflet 地圖（只在「動態地圖」分頁可見時初始化）
  useEffect(() => {
    if (tab !== 'live') {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        overlayRef.current = null;
      }
      return;
    }
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [location?.lat || 23.75, location?.lon || 121.0],
      zoom: location?.country === 'TW' ? 7 : (COUNTRIES.find((c) => c.id === countryId)?.zoom || 6),
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 12,
      attribution: '&copy; OpenStreetMap | RainViewer',
      opacity: 0.9,
    }).addTo(map);

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      overlayRef.current = null;
    };
  }, [tab]);

  // 切換國家或地點時移動視角與圖釘
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !location || tab !== 'live') return;
    const cMeta = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
    const targetZoom = location.country === 'TW' ? 7 : cMeta.zoom;
    map.flyTo([location.lat, location.lon], targetZoom, { duration: 0.8 });

    if (markerRef.current) markerRef.current.remove();
    const pinIcon = L.divIcon({
      className: 'custom-pin',
      html: `<div style="width:16px;height:16px;border-radius:999px;background:#f97316;border:3px solid #fff;box-shadow:0 0 12px rgba(0,0,0,0.55)"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    markerRef.current = L.marker([location.lat, location.lon], { icon: pinIcon })
      .addTo(map)
      .bindPopup(`<b>${location.fullName || location.name}</b>`)
      .openPopup();
  }, [location, countryId, tab]);

  // 抓取 RainViewer 雷達與降雨預測時間軸
  useEffect(() => {
    let cancelled = false;
    async function loadRainViewer() {
      setLoading(true);
      setErrMsg('');
      try {
        const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
        if (!res.ok) throw new Error('無法取得雷達圖資');
        const json = await res.json();
        if (cancelled) return;
        const past = (json.radar?.past || []).map((f) => ({ ...f, kind: '實測' }));
        const nowcast = (json.radar?.nowcast || []).map((f) => ({ ...f, kind: '預測' }));
        const all = [...past.slice(-12), ...nowcast];
        if (!all.length) throw new Error('目前沒有可用的雷達畫面');
        setHost(json.host || 'https://tilecache.rainviewer.com');
        setFrames(all);
        setFrameIdx(Math.max(0, Math.min(all.length - 1, past.slice(-12).length - 1)));
      } catch (err) {
        if (!cancelled) setErrMsg(err.message || '雷達圖載入失敗');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadRainViewer();
    const refresh = setInterval(loadRainViewer, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(refresh);
    };
  }, []);

  // 預載所有 RainViewer 圖層（切換時只改 opacity，完全不閃爍）
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !frames.length || tab !== 'live') return;
    layersRef.current.forEach((l) => { try { l.remove(); } catch {} });
    layersRef.current = [];
    const colorScheme = liveMode === 'radar' ? 2 : 4;
    const smooth = liveMode === 'rain' ? 1 : 0;
    const targetOp = liveMode === 'radar' ? 0.68 : 0.78;
    layersRef.current = frames.map((frame, i) => {
      const tileUrl = `${host}${frame.path}/256/{z}/{x}/{y}/${colorScheme}/${smooth}_1.png`;
      return L.tileLayer(tileUrl, {
        opacity: i === frameIdx ? targetOp : 0,
        zIndex: 10,
        maxZoom: 12,
        attribution: 'RainViewer',
      }).addTo(map);
    });
    return () => {
      layersRef.current.forEach((l) => { try { l.remove(); } catch {} });
      layersRef.current = [];
    };
  }, [frames, liveMode, host, tab]);

  // 切換時間軸影格時只平滑調整透明度（零閃爍）
  useEffect(() => {
    if (!layersRef.current.length || tab !== 'live') return;
    const targetOp = liveMode === 'radar' ? 0.68 : 0.78;
    layersRef.current.forEach((l, i) => {
      l.setOpacity(i === frameIdx ? targetOp : 0);
    });
  }, [frameIdx, liveMode, tab]);

  // 動態播放控制
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!playing || frames.length <= 1 || tab !== 'live') return;
    timerRef.current = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 850);
    return () => clearInterval(timerRef.current);
  }, [playing, frames.length, tab]);

  const curFrame = frames[frameIdx];
  const frameTimeLabel = curFrame
    ? `${curFrame.kind} ${new Intl.DateTimeFormat('zh-TW', {
        timeZone: location?.tz || 'Asia/Taipei',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(curFrame.time * 1000))}`
    : loading
    ? '載入中…'
    : '無資料';

  const cwaRadarSrc = `${cwaScope === 'tw' ? CWA_RADAR_TW : CWA_RADAR_WIDE}?t=${cacheBust}`;
  const cwaRainSrc = `${CWA_RAIN_TW}?t=${cacheBust}`;

  return (
    <section className="glass panel-card radar-wrap">
      <div className="panel-head" style={{ marginBottom: 4 }}>
        <h2>雷達回波與雨區圖</h2>
        <div className="seg-group" role="group" aria-label="圖資切換">
          {countryId === 'TW' && (
            <>
              <button
                type="button"
                className={`seg-btn ${tab === 'cwa-radar' ? 'active' : ''}`}
                onClick={() => setTab('cwa-radar')}
              >
                <Radio size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                氣象署雷達
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'cwa-rain' ? 'active' : ''}`}
                onClick={() => setTab('cwa-rain')}
              >
                <CloudRain size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                累積雨量
              </button>
            </>
          )}
          <button
            type="button"
            className={`seg-btn ${tab === 'live' ? 'active' : ''}`}
            onClick={() => setTab('live')}
          >
            <MapIcon size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            動態地圖
          </button>
        </div>
      </div>

      {tab === 'cwa-radar' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="seg-group" role="group" aria-label="範圍切換">
              <button
                type="button"
                className={`seg-btn ${cwaScope === 'tw' ? 'active' : ''}`}
                onClick={() => setCwaScope('tw')}
              >
                臺灣鄰近
              </button>
              <button
                type="button"
                className={`seg-btn ${cwaScope === 'wide' ? 'active' : ''}`}
                onClick={() => setCwaScope('wide')}
              >
                大範圍
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className="fav-btn"
                onClick={() => setCacheBust(Date.now())}
                style={{ padding: '6px 10px' }}
              >
                <RefreshCw size={13} />
                重新整理
              </button>
              <a
                href="https://www.cwa.gov.tw/V8/C/W/OBS_Radar.html"
                target="_blank"
                rel="noopener noreferrer"
                className="fav-btn"
                style={{ padding: '6px 10px', textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                氣象署動畫
              </a>
            </div>
          </div>

          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.35)',
              textAlign: 'center',
            }}
          >
            <img
              src={cwaRadarSrc}
              alt="中央氣象署雷達回波圖"
              style={{ width: '100%', maxWidth: 680, height: 'auto', display: 'block', margin: '0 auto' }}
            />
          </div>
          <p className="footer-note" style={{ margin: 0 }}>
            來源：交通部中央氣象署官方即時雷達回波圖（想看多張連續動畫可點右上「氣象署動畫」或切到「動態地圖」）
          </p>
        </>
      )}

      {tab === 'cwa-rain' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="fav-btn"
              onClick={() => setCacheBust(Date.now())}
              style={{ padding: '6px 10px' }}
            >
              <RefreshCw size={13} />
              重新整理
            </button>
            <a
              href="https://www.cwa.gov.tw/V8/C/P/Rainfall/Rainfall_QZJ.html"
              target="_blank"
              rel="noopener noreferrer"
              className="fav-btn"
              style={{ padding: '6px 10px', textDecoration: 'none' }}
            >
              <ExternalLink size={13} />
              氣象署原圖
            </a>
          </div>
          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.35)',
              textAlign: 'center',
            }}
          >
            <img
              src={cwaRainSrc}
              alt="中央氣象署今日累積雨量圖"
              style={{ width: '100%', maxWidth: 680, height: 'auto', display: 'block', margin: '0 auto' }}
            />
          </div>
          <p className="footer-note" style={{ margin: 0 }}>
            來源：交通部中央氣象署今日累積雨量分布圖
          </p>
        </>
      )}

      {tab === 'live' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div className="seg-group" role="group" aria-label="圖層切換">
              <button
                type="button"
                className={`seg-btn ${liveMode === 'radar' ? 'active' : ''}`}
                onClick={() => setLiveMode('radar')}
              >
                雷達回波
              </button>
              <button
                type="button"
                className={`seg-btn ${liveMode === 'rain' ? 'active' : ''}`}
                onClick={() => setLiveMode('rain')}
              >
                雨區圖
              </button>
            </div>
          </div>

          {errMsg ? (
            <div className="status-box">{errMsg}</div>
          ) : (
            <>
              <div ref={mapElRef} className="radar-map" aria-label="雷達與雨區地圖" />

              <div className="radar-controls">
                <button
                  type="button"
                  className="play-btn"
                  onClick={() => setPlaying((p) => !p)}
                  disabled={!frames.length}
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                  {playing ? '暫停' : '播放'}
                </button>
                <input
                  type="range"
                  className="radar-slider"
                  min={0}
                  max={Math.max(0, frames.length - 1)}
                  value={frameIdx}
                  onChange={(e) => {
                    setPlaying(false);
                    setFrameIdx(Number(e.target.value));
                  }}
                  disabled={!frames.length}
                  aria-label="雷達時間軸"
                />
                <span className="radar-time">{frameTimeLabel}</span>
              </div>

              <div className="legend-bar">
                <span>{liveMode === 'radar' ? '弱回波 (10 dBZ / 小雨)' : '微雨 (<1 mm)'}</span>
                <div className="legend-grad" aria-hidden="true" />
                <span>{liveMode === 'radar' ? '強回波 (60+ dBZ / 豪雨)' : '劇烈降雨 (30+ mm/h)'}</span>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
