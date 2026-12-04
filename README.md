# 日本遺產檢定練習站

日本遺産検定 1・2・3 級的非官方練習網站。純前端（Astro 靜態產生 + Preact 互動元件），不需要後端。

## 開發

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # 輸出到 dist/，可放任何靜態主機
npm run validate   # 檢查題庫格式
npm run scrape     # 從日本遺産ポータルサイト更新故事資料（有快取、限速）
```

正式網址確定後，用環境變數 `SITE_URL` 建置（sitemap、canonical 會用到）：`SITE_URL=https://你的網域 npm run build`

## 資料

| 路徑 | 內容 |
|---|---|
| `data/stories/storyNNN.json` | 抓取自入口網站的故事原文、構成文化財（出典：日本遺産ポータルサイト（文化庁）） |
| `data/zh/storyNNN.json` | 本站撰寫的中文導讀與各級重點 |
| `data/questions/storyNNN.json` | 本站原創題目 |
| `data/meta.json` | 認定年度 |

### 題目格式

- `single`：單選（3級題必須三選一、只能出自「ストーリー」頁）
- `count`：「下列敘述正確的有幾個」
- `cloze`：文章填空，文中用 `【①】` 標記空格，每個空格算一題

各級組卷規則在 `src/lib/quiz.ts` 的 `buildExam`。
