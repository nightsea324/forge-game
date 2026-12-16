# forge-game

## Dev server
- 固定使用 port **8765**：`python3 -m http.server 8765 --bind 127.0.0.1`（在 forge-game/ 目錄下執行）
- 網址：http://127.0.0.1:8765
- 這個 server 由使用者開著邊看邊測。**不要關閉、重啟或換 port。**
- 啟動前先檢查 port 是否已被佔用：`lsof -i :8765`。已經在跑就直接沿用，不要再開一個。
- 純靜態檔案，修改後瀏覽器重新整理即可，不需要重啟 server。

## 設計
- 遊戲設計與版本規劃寫在 `DESIGN.md`，新功能先對照它；設計有變動要一起更新。

## 測試
- 自動通關測試：http://127.0.0.1:8765/test/autoplay.html （無頭執行：Chrome `--headless=new --dump-dom` 後讀 `<pre id="log">`，最後一行應為 ALL PASSED）
- 開發者後門：網址加 `#dev` 會全部解鎖（`G.Career.devUnlock()`），寫在工房存檔裡。
- 跳關：`#stage=<id>&skip`，可加 `&blade=baat`（刀種）與 `&mode=career`

## 設計原則
- 不用懲罰或負面隨機製造難度；不靠特效、跳字、文字敘述製造成就感，要靠讓玩家想繼續做的誘因。

## 文字規則
- 日文術語一律寫成「中文（日文）」，同一段文字只在第一次出現時加括號。新術語先加到 `data/knowledge.js` 的 `G.TERMS`。
- 程式內部用的值（'柾目'、'板目'、'一文字'、'十文字'、刃紋類型）保持日文，顯示時透過 `G.t()`。

## 版本號（每次 git commit 都要更新）
- 版本號唯一來源：`src/version.js` 的 `G.VERSION`，格式 `demo 主.次.修訂`（目前在 demo 0.1.x）。畫面右下角與標題卡片會顯示。
- **每次 commit 前**執行 `scripts/bump.sh`（修訂號 +1），把 `src/version.js` 一起 commit。一般的新功能、新工序、新刀種、調整與修正，都只加修訂號。
- **次版號（中間那碼）要非常嚴格**：只有遊戲整體跨進一個新階段時才升，例如加入一整個新工藝、或整套遊戲循環大改。升之前要先問使用者，使用者同意才用 `scripts/bump.sh minor`。
- 主版號與拿掉「demo」字樣要等使用者決定。
- 只改開發文件（CLAUDE.md、DESIGN.md、README、測試）、不影響遊戲的 commit 不升版號。
- commit 訊息第一行開頭寫版本號，例如 `demo 0.1.2：修正教學框位置`。
- **每次更新都要寫進 `CHANGELOG.md`**：最上面加一筆該版本，列出這次改了什麼（玩家看得懂的說法，大改可以用子項目）。遊戲內點右下角版本號會讀這個檔案顯示。

## 部署
- push 到 main 會由 `.github/workflows/pages.yml` 自動部署到 GitHub Pages：https://nightsea324.github.io/forge-game/
- 只公開 index.html、css、src、data、CHANGELOG.md（不含 test 與開發文件）；js/css 會自動加上 `?v=版本號` 避免瀏覽器快取舊檔。
- 新增的頂層資料夾若遊戲要用到，記得加進 workflow 的 `cp` 那一行。
