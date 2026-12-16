# 鍛刀遊戲（forge-game）

第一人稱 2.5D、知識型的日本刀鍛造遊戲。網頁原型，純靜態檔案，不需要建置。

## 線上 Demo
https://nightsea324.github.io/forge-game/ （push 到 main 後約 1 分鐘自動更新，版本號在畫面右下角）

## 執行
```
python3 -m http.server 8765 --bind 127.0.0.1
```
打開 http://127.0.0.1:8765

## 玩法
- **新手教學**：師傅示範日本刀（打刀）的全部工序，逐步引導。
- **工房**：從小刀開始接訂單、採購材料、升級爐床與風箱、累積敲打熟練度；名聲越高，解鎖越難的刀種（小刀 → 短刀 → 詠春八斬刀 → 日本刀）。存檔在瀏覽器。
- **自由練習**：已解鎖的刀種與器物隨意練習，不花錢。
- **陶藝**：工房也接陶藝訂單（茶碗、花瓶、青瓷碗）：選土・練土、拉坯、乾燥・施釉、窯燒。

完整的設計與版本規劃見 [DESIGN.md](DESIGN.md)，更新紀錄見 [CHANGELOG.md](CHANGELOG.md)（遊戲內點右下角版本號也能看）。

## 設計重點
- 溫度只用**鋼的發光顏色**表示（黑體輻射近似）；可開「看火色補助」顯示色名與約略溫度。
- 新手訓練：每個工序一步一步提示，圈出要按的按鈕／位置；只需閱讀的步驟會暫停遊戲。
- 術語格式：畫面上一律寫成「中文（日文）」，對照表在 `data/knowledge.js` 的 `G.TERMS`，動態值用 `G.t()`。
- 所有畫面都是程序化產生（Canvas 2D + 雜訊材質），沒有外部圖檔或音檔（音效用 WebAudio 即時合成）。

## 目錄
- `index.html`、`css/style.css`
- `src/util.js`：亂數、雜訊、火色
- `src/render.js`：鍛冶場場景（視差、爐床、鐵砧、鎚、火花、光照）
- `src/blade.js`：刀身渲染（形狀、弧度、鋼面紋理、刃紋、研磨狀態）
- `src/stages-forge.js`：在爐床／鐵砧進行的工序
- `src/stages-bench.js`：工作台工序、鑑定
- `src/stages-koshirae.js`：刀裝（拵）工序與刀裝繪製（`G.Kosh`）
- `src/stages-china.js`：夾鋼鍛接、回火、護手與雙刀配對（八斬刀）
- `src/craft-pottery.js`：陶藝工序（練土、拉坯、施釉、窯燒）與器物繪製
- `src/stages-grind.js`：研削塑形　`src/stages-test.js`：試刀　`src/staff.js`：弟子與機器
- `src/career.js`：工房（存檔、訂單、採購、設備、熟練度、交貨結算）
- `src/tutorial.js`：新手訓練步驟
- `src/audio.js`：合成音效
- `data/knowledge.js`：鍛冶筆記內容、術語對照、砥石資料
- `data/blades.js`：刀種清單（流程、解鎖名聲、材料、砥石、專屬說明）；刀型參數在 `src/blade.js` 的 `G.Blade.PROFILES`
- `test/autoplay.html`：自動通關測試（開啟後顯示每一步是否通過）

## 除錯
- `#stage=fold`：直接跳到某工序（sort, tsumi, fold, tsukuri, hizukuri, tsuchi, yaki, togi, mei, result）
- `#stage=fold&skip`：同上並略過開場說明
