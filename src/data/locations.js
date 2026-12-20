export const COUNTRIES = [
  { id: 'TW', name: '台灣', flag: '🇹🇼', center: [23.75, 121.0], zoom: 7 },
  { id: 'JP', name: '日本', flag: '🇯🇵', center: [35.5, 136.5], zoom: 5 },
  { id: 'KR', name: '韓國', flag: '🇰🇷', center: [36.0, 127.8], zoom: 6 },
];

// 台灣預設快速切換列只放：冬山、羅東、宜蘭（礁溪改由搜尋功能選取）
export const PRESET_LOCATIONS = {
  TW: [
    {
      id: 'tw-dongshan',
      country: 'TW',
      name: '冬山',
      fullName: '宜蘭縣冬山鄉',
      lat: 24.6345,
      lon: 121.7924,
      tz: 'Asia/Taipei',
    },
    {
      id: 'tw-luodong',
      country: 'TW',
      name: '羅東',
      fullName: '宜蘭縣羅東鎮',
      lat: 24.677,
      lon: 121.7669,
      tz: 'Asia/Taipei',
    },
    {
      id: 'tw-yilan',
      country: 'TW',
      name: '宜蘭',
      fullName: '宜蘭縣宜蘭市',
      lat: 24.757,
      lon: 121.753,
      tz: 'Asia/Taipei',
    },
  ],
  JP: [
    { id: 'jp-tokyo', country: 'JP', name: '東京', fullName: '日本 東京', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
    { id: 'jp-osaka', country: 'JP', name: '大阪', fullName: '日本 大阪', lat: 34.6937, lon: 135.5023, tz: 'Asia/Tokyo' },
    { id: 'jp-hokkaido', country: 'JP', name: '北海道', fullName: '日本 北海道（札幌）', lat: 43.0618, lon: 141.3545, tz: 'Asia/Tokyo' },
    { id: 'jp-kumamoto', country: 'JP', name: '熊本', fullName: '日本 熊本', lat: 32.8032, lon: 130.7079, tz: 'Asia/Tokyo' },
    { id: 'jp-fukuoka', country: 'JP', name: '福岡', fullName: '日本 福岡', lat: 33.5902, lon: 130.4017, tz: 'Asia/Tokyo' },
    { id: 'jp-okinawa', country: 'JP', name: '沖繩', fullName: '日本 沖繩（那霸）', lat: 26.2124, lon: 127.6809, tz: 'Asia/Tokyo' },
  ],
  KR: [
    { id: 'kr-seoul', country: 'KR', name: '首爾', fullName: '韓國 首爾', lat: 37.5665, lon: 126.978, tz: 'Asia/Seoul' },
    { id: 'kr-busan', country: 'KR', name: '釜山', fullName: '韓國 釜山', lat: 35.1796, lon: 129.0756, tz: 'Asia/Seoul' },
    { id: 'kr-jeju', country: 'KR', name: '濟州島', fullName: '韓國 濟州島', lat: 33.4996, lon: 126.5312, tz: 'Asia/Seoul' },
  ],
};

export const DEFAULT_LOCATION = PRESET_LOCATIONS.TW[0];

// 常用鄉鎮內建補充（離線/中文搜尋精準命中，例如礁溪）
export const EXTRA_SEARCH_LOCATIONS = [
  { id: 'tw-jiaoxi', country: 'TW', name: '礁溪', fullName: '宜蘭縣礁溪鄉', lat: 24.8286, lon: 121.7717, tz: 'Asia/Taipei' },
  { id: 'tw-toucheng', country: 'TW', name: '頭城', fullName: '宜蘭縣頭城鎮', lat: 24.8594, lon: 121.8233, tz: 'Asia/Taipei' },
  { id: 'tw-suao', country: 'TW', name: '蘇澳', fullName: '宜蘭縣蘇澳鎮', lat: 24.595, lon: 121.8428, tz: 'Asia/Taipei' },
  { id: 'tw-taipei', country: 'TW', name: '台北', fullName: '台北市', lat: 25.033, lon: 121.5654, tz: 'Asia/Taipei' },
  { id: 'tw-taichung', country: 'TW', name: '台中', fullName: '台中市', lat: 24.1477, lon: 120.6736, tz: 'Asia/Taipei' },
  { id: 'tw-tainan', country: 'TW', name: '台南', fullName: '台南市', lat: 22.9997, lon: 120.227, tz: 'Asia/Taipei' },
  { id: 'tw-kaohsiung', country: 'TW', name: '高雄', fullName: '高雄市', lat: 22.6273, lon: 120.3014, tz: 'Asia/Taipei' },
  { id: 'tw-hualien', country: 'TW', name: '花蓮', fullName: '花蓮縣', lat: 23.9872, lon: 121.6016, tz: 'Asia/Taipei' },
  { id: 'tw-taitung', country: 'TW', name: '台東', fullName: '台東縣', lat: 22.7583, lon: 121.1444, tz: 'Asia/Taipei' },
];
