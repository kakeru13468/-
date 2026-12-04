// 日本遺産ポータルサイトのエリア区分（8 地區）
export const REGIONS = [
  { key: 'hokkaido', ja: '北海道', zh: '北海道', prefs: ['北海道'] },
  { key: 'tohoku', ja: '東北', zh: '東北', prefs: ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'] },
  { key: 'kanto', ja: '関東', zh: '關東', prefs: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'] },
  { key: 'chubu', ja: '中部', zh: '中部', prefs: ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'] },
  { key: 'kinki', ja: '近畿', zh: '近畿', prefs: ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'] },
  { key: 'chugoku', ja: '中国', zh: '中國地方', prefs: ['鳥取県', '島根県', '岡山県', '広島県', '山口県'] },
  { key: 'shikoku', ja: '四国', zh: '四國', prefs: ['徳島県', '香川県', '愛媛県', '高知県'] },
  { key: 'kyushu', ja: '九州・沖縄', zh: '九州・沖繩', prefs: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'] },
] as const;

export type RegionKey = (typeof REGIONS)[number]['key'];

/** 都道府県 → 由北往南的順序（JIS 都道府県コード順） */
export const PREF_ORDER: string[] = REGIONS.flatMap((r) => r.prefs as readonly string[]);

export const regionOfPref = (pref: string): RegionKey | undefined =>
  REGIONS.find((r) => (r.prefs as readonly string[]).includes(pref))?.key;

// 官方「時代」分類，由古到今
export const PERIODS = [
  { ja: '旧石器', zh: '舊石器' }, { ja: '縄文', zh: '繩文' }, { ja: '弥生', zh: '彌生' },
  { ja: '古墳', zh: '古墳' }, { ja: '飛鳥', zh: '飛鳥' }, { ja: '奈良', zh: '奈良' },
  { ja: '平安', zh: '平安' }, { ja: '鎌倉', zh: '鎌倉' }, { ja: '室町', zh: '室町' },
  { ja: '安土', zh: '安土桃山' }, { ja: '安土桃山', zh: '安土桃山' }, { ja: '江戸', zh: '江戶' },
  { ja: '明治', zh: '明治' }, { ja: '大正', zh: '大正' }, { ja: '昭和', zh: '昭和' },
];
export const periodIndex = (p: string) => {
  const i = PERIODS.findIndex((x) => x.ja === p);
  return i < 0 ? 99 : i;
};
export const periodZh = (p: string) => PERIODS.find((x) => x.ja === p)?.zh ?? p;

export const THEMES_ZH: Record<string, string> = {
  '城': '城郭', '古墳': '古墳', '海・水辺': '海洋・水岸', '森・木': '森林・木',
  '祭礼': '祭典', '繊維・染料': '纖維・染料', '食文化・酒': '飲食・酒', '鉱石・鉱物': '礦石・礦物',
};
