# forge-game

第一人稱 2.5D、知識型的工匠遊戲（鍛刀＋陶藝）。純靜態網頁：HTML + Canvas 2D，沒有建置步驟、沒有套件依賴。
- Repo：https://github.com/nightsea324/forge-game （public）
- 線上 demo：https://nightsea324.github.io/forge-game/ （push 到 main 自動部署）
- 設計與版本規劃：`DESIGN.md`；更新紀錄：`CHANGELOG.md`；目錄說明：`README.md`

## 溝通
- 使用者用繁體中文溝通，回覆也用繁體中文。
- 使用者常在工作中途追加需求：先回應、再一起做完，最後用中文摘要做了什麼、驗證了什麼、哪些沒做。

## 開發環境（macOS 與 Windows 都會用）
- 本機 server 固定 port **8765**，在 forge-game/ 目錄下執行：
  - macOS：`python3 -m http.server 8765 --bind 127.0.0.1`
  - Windows：`py -m http.server 8765 --bind 127.0.0.1`（或 `python -m http.server ...`）
- 網址：http://127.0.0.1:8765
- 啟動前先檢查 port 是否已被佔用：macOS `lsof -i :8765`；Windows `netstat -ano | findstr :8765`。已經在跑就沿用，不要再開一個。
- server 由使用者開著邊看邊測：**不要自行關閉、重啟或換 port**（使用者明確要求時才關）。
- 純靜態檔案，修改後瀏覽器重新整理即可。
- 語法檢查：`node --check <檔案>`（有裝 Node 時）。
- `scripts/bump.sh` 是 bash 腳本：Windows 上用 Git Bash 執行（`bash scripts/bump.sh`）。
- 換行統一用 LF（見 `.gitattributes`）。

## 測試
- 自動通關測試：http://127.0.0.1:8765/test/autoplay.html ，最後一行應為 `ALL PASSED`。
- 無頭執行：Chrome `--headless=new --virtual-time-budget=150000 --dump-dom <網址>`，讀 `<pre id="log">`。
  - macOS Chrome：`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`
  - Windows Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`
- 改了遊戲行為就要跑一次自動測試；新工序要在 `test/autoplay.html` 補測試。
- 跳關：`#stage=<id>&skip`，可加 `&blade=<刀種或器物 id>` 與 `&mode=career`。
- 開發者後門：網址加 `#dev` 會全部解鎖（`G.Career.devUnlock()`）。⚠ 目前會直接寫進一般存檔（見下方待辦）。

## 程式架構（重點）
- 全域命名空間 `window.G`；`index.html` 依序載入 `src/*.js`、`data/*.js`（沒有 module）。
- 工序 = `G.STAGES[id]`，有 `enter/update/render/pointerDown/pointerMove/key`；`G.goto(id)` 切換，`G.nextStage()` 依刀種的 `flow` 前進。
- 刀種與器物在 `data/blades.js`（`flow`、`prereq` 解鎖鏈、材料）；刀型參數在 `src/blade.js` 的 `G.Blade.PROFILES`。
- 工房（存檔、訂單、經濟、熟練度）：`src/career.js`，存在 localStorage `forge-game.save.v1`。
- 知識筆記、術語、工序說明：`data/knowledge.js`。

## 設計原則
- **不用懲罰或負面隨機製造難度**（例如火候忽大忽小、敲偏、沒練過就變難，都被要求拿掉）。門檻可以用材料費、解鎖順序，但不要讓操作變差。
- **成就感要來自讓玩家想繼續做的誘因**（新工具、新工序、收集、工房成長），不靠特效、跳字、客人台詞、成就提示。`src/juice.js` 的特效目前停用（`OFF = true`）。
- 每道工序都對應真實工藝知識；不確定的史實要說明是推斷。

## 文字規則
- 日文術語一律寫成「中文（日文）」，同一段文字只在第一次出現時加括號。新術語先加到 `data/knowledge.js` 的 `G.TERMS`。
- 程式內部用的值（'柾目'、'板目'、'一文字'、'十文字'、刃紋類型）保持日文，顯示時透過 `G.t()`。

## 版本號
- 唯一來源：`src/version.js` 的 `G.VERSION`，格式 `demo 主.次.修訂`。畫面右下角與標題卡片會顯示。
- 影響遊戲的 commit 前執行 `scripts/bump.sh`（修訂號 +1），把 `src/version.js` 一起 commit。一般的新功能、新工序、新刀種、調整與修正，都只加修訂號。
- **次版號（中間那碼）要非常嚴格**：只有遊戲整體跨進新階段時才升（例如加入一整個新工藝、整套遊戲循環大改），而且要先問使用者，同意後才用 `scripts/bump.sh minor`。
- 主版號與拿掉「demo」字樣要等使用者決定。
- 只改開發文件（CLAUDE.md、DESIGN.md、README、測試）的 commit 不升版號。
- commit 訊息第一行開頭寫版本號，例如 `demo 0.6.2：修正教學框位置`。
- **每次更新都要寫進 `CHANGELOG.md`**：最上面加一筆該版本，用玩家看得懂的說法列出改了什麼。遊戲內點右下角版本號會讀這個檔案。

## Git 與部署
- 只在使用者要求時 commit / push。commit 作者信箱使用 GitHub 匿名信箱 `nightsea324@users.noreply.github.com`（新裝置要在這個 repo 設定 `git config user.email`）。
- push 到 main 會由 `.github/workflows/pages.yml` 自動部署到 GitHub Pages，約 1～2 分鐘。
- 只公開 index.html、css、src、data、CHANGELOG.md；js/css 會自動加上 `?v=版本號`。新增的頂層資料夾若遊戲要用到，要加進 workflow 的 `cp` 那一行。

## 目前進度與待辦（停在 demo 0.6.1）
等使用者決定或尚未實作：
- **誘因系統**：使用者覺得以下都不錯，還沒定案細節：
  - A 做好一把換到新工具或新技法
  - B 圖鑑收集（刃紋、鋼面紋理、釉色、器形）
  - D 看得見的工房成長（陳列、店面、被動賣出）
- **工序逐步解鎖、其餘外包**（使用者的想法）：一開始不能完整鍛刀，只能做部分工序（例如只能敲刀胚或只能磨刀），其他工序外包；完成任務後解鎖更多工序自己做，順勢變成循序漸進的新手教學。可和 A 結合；外包不該是懲罰。
- **dev 後門與一般存檔分開**：dev 要用獨立存檔欄位；不帶 `#dev` 開啟時回到原本一般存檔繼續玩，不受影響。
- 尚未回答：小費、連續好評、首次交貨加成要不要保留；`#dev` 要不要只在本機有效。
- 之前提過、還沒做：燒刃土調配、鐮刀、專屬陶房場景、窯的升級（穴窯 → 登窯）、柴燒落灰、更多器形與釉、豬肉試刀的畫法（目前很簡化）。
