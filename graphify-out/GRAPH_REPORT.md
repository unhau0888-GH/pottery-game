# Graph Report - pottery-game  (2026-12-29)

## Corpus Check
- Corpus is ~8,903 words - fits in a single context window. You may not need a graph.

## Summary
- 205 nodes · 247 edges · 21 communities (13 shown, 8 thin omitted)
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- 效能實驗
- 主場景整合
- 錄影實驗
- 部署工作流
- 相機控制
- 塑形控制
- 套件設定
- 技術選型
- 部署權限
- 規格與垂直切片
- 產品範圍原則
- 陶胚幾何
- 首頁載入
- 可調參數
- 技術風險
- 試玩決策
- 行動版 Viewport

## God Nodes (most connected - your core abstractions)
1. `createCameraControl()` - 17 edges
2. `createShaping()` - 17 edges
3. `three` - 8 edges
4. `createPottery()` - 6 edges
5. `SETTINGS` - 6 edges
6. `steps` - 5 edges
7. `deploy` - 5 edges
8. `setDistanceScale()` - 5 edges
9. `update()` - 5 edges
10. `permissions` - 4 edges

## Surprising Connections (you probably didn't know these)
- `首頁 HTML 殼層` --references--> `紫色漸層向量圖示`  [EXTRACTED]
  index.html → public/favicon.svg
- `陶胚旋轉對稱原則` --conceptually_related_to--> `旋轉對稱陶胚`  [INFERRED]
  .github/copilot-instructions.md → docs/規格書.md
- `手機優先的 3D 手拉胚網頁遊戲` --references--> `第一版產品範圍`  [EXTRACTED]
  .github/copilot-instructions.md → docs/規格書.md
- `手機優先的 3D 手拉胚網頁遊戲` --references--> `階段 2：灰盒原型`  [EXTRACTED]
  .github/copilot-instructions.md → docs/開發任務表.md
- `集中管理可調參數` --references--> `可調參數表`  [EXTRACTED]
  .github/copilot-instructions.md → docs/規格書.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **正式鎖定的技術選型組合** — docs_技術選型決策紀錄_three_js, docs_技術選型決策紀錄_vite, docs_技術選型決策紀錄_javascript_不用_typescript_, docs_技術選型決策紀錄_pointer_events_手機觸控, docs_技術選型決策紀錄_github_pages_與_github_actions_部署, docs_技術選型決策紀錄_canvas_capturestream_與_mediarecorder_錄影 [EXTRACTED 1.00]

## Communities (21 total, 8 thin omitted)

### Community 0 - "效能實驗"
Cohesion: 0.07
Nodes (31): app, averageFpsInfo, camera, canvas, changeResolution(), currentFpsInfo, decreaseButton, directionalLight (+23 more)

### Community 1 - "主場景整合"
Cohesion: 0.11
Nodes (18): three, animate(), app, cameraControl, debugInfo, fpsSamples, fpsSampleStart, pottery (+10 more)

### Community 2 - "錄影實驗"
Cohesion: 0.08
Nodes (18): app, camera, canvas, cube, downloadLink, errorInfo, fileInfo, keyLight (+10 more)

### Community 3 - "部署工作流"
Cohesion: 0.12
Nodes (19): runs-on, steps, environment, needs, runs-on, steps, name, url (+11 more)

### Community 4 - "相機控制"
Cohesion: 0.21
Nodes (16): createCameraControl(), applyCameraPosition(), calculateFitDistance(), handleInteractionInterrupted(), handlePointerDown(), handlePointerEnd(), handlePointerMove(), handleVisibilityChange() (+8 more)

### Community 5 - "塑形控制"
Cohesion: 0.21
Nodes (15): createShaping(), applySideBulgeRegion(), endDrag(), findClayIntersection(), getPlanePosition(), handleGlobalPointerDown(), handleGlobalPointerEnd(), handleInteractionInterrupted() (+7 more)

### Community 6 - "套件設定"
Cohesion: 0.14
Nodes (13): dependencies, three@^0.187.0, devDependencies, vite@^8.4.0, name, private, scripts, build (+5 more)

### Community 7 - "技術選型"
Cohesion: 0.18
Nodes (10): 目標測試手機, Babylon.js 備案, canvas.captureStream 與 MediaRecorder 錄影, GitHub Pages 與 GitHub Actions 部署, JavaScript（不用 TypeScript）, Pointer Events 手機觸控, Three.js, Vite (+2 more)

### Community 8 - "部署權限"
Cohesion: 0.22
Nodes (8): name, on, push, permissions, contents, id-token, pages, branches

### Community 9 - "規格與垂直切片"
Cohesion: 0.40
Nodes (6): 上釉規則, 垮掉條件、預兆與慢動作回放, 旋轉影片輸出與分享, 開孔與內壁, 任務 2.3：內壁、挖洞與壁厚, 階段 3：垂直切片

### Community 10 - "產品範圍原則"
Cohesion: 0.40
Nodes (3): 手機優先的 3D 手拉胚網頁遊戲, 第一版產品範圍, 階段 2：灰盒原型

### Community 11 - "陶胚幾何"
Cohesion: 0.60
Nodes (4): createPottery(), calculateK(), setRadii(), updateGeometry()

### Community 12 - "首頁載入"
Cohesion: 0.50
Nodes (4): #app 應用程式掛載點, src/main.js 模組入口, 首頁 HTML 殼層, 紫色漸層向量圖示

## Knowledge Gaps
- **15 isolated node(s):** `目標測試手機`, `Vite`, `JavaScript（不用 TypeScript）`, `Pointer Events 手機觸控`, `GitHub Pages 與 GitHub Actions 部署` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 117 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `主場景整合` to `效能實驗`, `錄影實驗`, `套件設定`?**
  _High betweenness centrality (0.316) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `createCameraControl()` (e.g. with `handleInteractionInterrupted()` and `handlePointerDown()`) actually correct?**
  _`createCameraControl()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **What connects `目標測試手機`, `Vite`, `JavaScript（不用 TypeScript）` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `效能實驗` be split into smaller, more focused modules?**
  _Cohesion score 0.06722689075630252 - nodes in this community are weakly interconnected._
- **Why does `createCameraControl()` connect `相機控制` to `主場景整合`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `createShaping()` (e.g. with `handleGlobalPointerDown()` and `handleGlobalPointerEnd()`) actually correct?**
  _`createShaping()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `主場景整合` be split into smaller, more focused modules?**
  _Cohesion score 0.11396011396011396 - nodes in this community are weakly interconnected._