import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Play, Pause, Radio, CloudRain } from 'lucide-react';
import { COUNTRIES } from '../data/locations';

export default function RadarMap({ location, countryId }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const overlayRef = useRef(null);
  const timerRef = useRef(null);

  const [mode, setMode] = useState('radar'); // 'radar' | 'rain'
  const [frames, setFrames] = useState([]);
  const [host, setHost] = useState('https://tilecache.rainviewer.com');
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');

  // 初始化 Leaflet 地圖（預設聚焦台灣與周邊海域）
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [23.75, 121.0],
      zoom: 7,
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
    };
  }, []);

  // 切換國家或地點時移動視角與圖釘
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !location) return;
    const cMeta = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
    const targetZoom = location.country === 'TW' ? 7 : cMeta.zoom;
    map.flyTo([location.lat, location.lon], targetZoom, { duration: 0.8 });

    if (markerRef.current) {
      markerRef.current.remove();
    }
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
  }, [location, countryId]);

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

  // 更新地圖上的 RainViewer 圖層
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !frames.length) return;
    const frame = frames[frameIdx];
    if (!frame) return;

    // RainViewer color schemes: 2 = Universal Blue / Radar, 4 = TWC/Rain intensity
    const colorScheme = mode === 'radar' ? 2 : 4;
    const smooth = mode === 'rain' ? 1 : 0;
    const tileUrl = `${host}${frame.path}/256/{z}/{x}/{y}/${colorScheme}/${smooth}_1.png`;

    if (overlayRef.current) {
      overlayRef.current.remove();
    }
    overlayRef.current = L.tileLayer(tileUrl, {
      opacity: mode === 'radar' ? 0.68 : 0.78,
      zIndex: 10,
      maxZoom: 12,
      attribution: 'RainViewer',
    }).addTo(map);
  }, [frames, frameIdx, mode, host]);

  // 動態播放控制
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!playing || frames.length <= 1) return;
    timerRef.current = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 850);
    return () => clearInterval(timerRef.current);
  }, [playing, frames.length]);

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

  return (
    <section className="glass panel-card radar-wrap">
      <div className="panel-head" style={{ marginBottom: 4 }}>
        <h2>雷達回波與雨區圖</h2>
        <div className="seg-group" role="group" aria-label="圖層切換">
          <button
            type="button"
            className={`seg-btn ${mode === 'radar' ? 'active' : ''}`}
            onClick={() => setMode('radar')}
          >
            <Radio size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            雷達回波
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'rain' ? 'active' : ''}`}
            onClick={() => setMode('rain')}
          >
            <CloudRain size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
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
            <span>{mode === 'radar' ? '弱回波 (10 dBZ / 小雨)' : '微雨 (<1 mm)'}</span>
            <div className="legend-grad" aria-hidden="true" />
            <span>{mode === 'radar' ? '強回波 (60+ dBZ / 豪雨)' : '劇烈降雨 (30+ mm/h)'}</span>
          </div>
        </>
      )}
    </section>
  );
}
