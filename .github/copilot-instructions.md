# 專案指引（給 GitHub Copilot）

這是一個手機優先的 3D 手拉胚網頁遊戲。完整規格在 `docs/規格書.md`，進度與驗收標準在 `docs/開發任務表.md`。

## 使用者背景

- 使用者第一次寫程式，沒有前端或後端經驗。
- 開發環境：Windows 10、VS Code。
- 請用繁體中文回覆；說明步驟要具體到「按哪裡、輸入什麼」，不要省略。

## 工作規則

1. 一次只做一個任務，並對照 `docs/開發任務表.md` 的編號。
2. 不加規格書沒寫的功能；不確定時先提問，不自行決定。
3. 所有數值放在同一個設定區塊，不寫死在程式各處，名稱與規格書的「可調參數表」一致。
4. 程式碼加中文註解，說明每一段在做什麼。
5. 不使用規格書沒提到的額外套件；若真的需要，先說明理由，等使用者同意。
6. 每個任務完成後，說明：改了哪些檔案、怎麼在手機上測、預期會看到什麼。
7. 每完成一個能運作的狀態，提醒使用者存一次版本。
8. 本檔與 `docs/規格書.md` 的內容若有衝突,以規格書為準;發現衝突時,先告訴使用者,不自行決定。

## 核心設計限制

- 陶胚永遠是旋轉對稱的：用「高度對應半徑」的輪廓繞轉盤中心轉一圈形成。
- 第一版不做：目標輪廓、評分、關卡、帳號、排行榜、非對稱造型、多種場景與工具。
- 目標是手機瀏覽器，效能與觸控以手機為準。
- 測試手機：OPPO A72（較舊機型，效能底線）、Samsung Galaxy A55（Chrome）、iPhone 16（以 Safari 為準）。
- 技術（已於任務 1.4 鎖定，見 `docs/技術選型決策紀錄.md`）：Three.js + Vite + JavaScript（不用 TypeScript），部署於 GitHub Pages。不要自行換成其他框架。
- 可變形陶胚的網格建議 12,000 個三角面以內（OPPO A72 實測，拖曳時每幀重算形狀）；更新形狀時用就地更新頂點位置，不要每幀重建幾何。

## 出錯時

請使用者提供：錯誤訊息全文、手機機型與瀏覽器、做了什麼操作、預期看到什麼與實際看到什麼。

## graphify

For any question about this repo's architecture, structure, components, or how to add/modify/find
code, use the graph first. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. For a broad question about how a feature spans files, run `graphify query "<question>"` when `graphify-out/graph.json`
exists. Use `graphify path "<A>" "<B>"` for relationship questions and `graphify explain "<concept>"`
for focused-concept questions. These return a scoped subgraph, usually much smaller than the full
report or raw grep output.

Triggers: "how do I…", "where is…", "what does … do", "add/modify a <component>",
"explain the architecture", or anything that depends on how files or classes relate.

If `graphify-out/wiki/index.md` exists, use it for broad navigation. Read `graphify-out/GRAPH_REPORT.md`
only for broad architecture review or when query/path/explain do not surface enough context. Only read
source files when (a) modifying/debugging specific code, (b) the graph lacks the needed detail, or
(c) the graph is missing or stale.

Type `/graphify` in Copilot Chat to build or update the graph.
