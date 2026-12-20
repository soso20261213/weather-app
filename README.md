# 台日韓即時天氣 Web App（PWA）

- 支援 **台灣 / 日本 / 韓國** 切換與鄉鎮市區搜尋（Open-Meteo Geocoding API）
- 台灣預設開啟 **宜蘭冬山鄉**，快速切換列包含 **冬山、羅東、宜蘭**（礁溪可由搜尋選取）
- 即時天氣、未來 24 小時逐時預報、**7 / 14 / 21 天多日預報**（第 1–16 天標準 Forecast API，第 17–21 天串接 Seasonal / Ensemble 趨勢 API）
- **Leaflet + RainViewer** 動態雷達回波圖與雨區圖
- **PWA** 支援加到手機主畫面使用

## 開發與打包

```bash
npm install
npm run dev
npm run build
```
