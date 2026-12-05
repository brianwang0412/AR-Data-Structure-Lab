# AR Data Structure Lab

依 `SDD.md v1.0` 建立的純前端 AR 資料結構教具。從空白場景開始，十二種結構共用原子命令；雙手 MediaPipe、OpenCV 亮度前處理、Three.js 透明場景；獨立唯讀 Monitor。DFS/BFS 完全手動，不產生或播放下一個拜訪節點。

**驗收狀態：程式與自動化測試已建立；真人 Webcam、兩個實體 OS 視窗、指定筆電效能與研究實測仍為 NOT RUN。不得將 mock 截圖或測試當成真人成果。** 最新結果見 `Documentation/TEST-REPORT.md` 與 `Documentation/ACCEPTANCE.md`。

## 安裝與啟動

已測環境：Windows、Node **24.22.3**、專案內 npm **11.6.2**、Chrome **158.0.8127.107**、Edge **158.0.4370.45**。不假定 RAM、GPU 或相機權限。固定套件見 package.json / package-lock.json。

一般已安裝 Node/npm 的環境：

```powershell
Set-Location -LiteralPath 'D:\Image Processing\Final Project'
npm ci
npm run dev
```

這台機器只有 Node、沒有全域 npm，已附專案內 npm；可直接：

```powershell
.\npm.cmd ci --cache .tools/npm-cache
.\npm.cmd run dev
```

若從原始碼複製而 `.tools` 未一併帶入，先執行 `powershell -File scripts/bootstrap-npm.ps1`，會下載固定版本並核對 SHA256；不修改全域環境。開啟終端顯示的 localhost URL，在 Chrome/Edge **實體點擊 Start Camera** 並允許 video-only 權限。模型與 OpenCV 約 38MB，初次需等待 CPU/WASM 初始化。相機拒權、被占用或斷線時，檢查瀏覽器網站權限、關閉其他占用程式後重試。關閉相機會停止 tracks 與 worker，關頁另釋放場景資源。

不可以 `file://` 正式操作；相機只在 localhost / HTTPS 安全來源使用。`public/models`、`wasm`、`opencv` 已隨專案提供，執行不依賴 CDN。若資源需要重建，執行 `npm run assets`，結果與授權雜湊保存在 `public/licenses/assets.json`。

## 操作

- 左欄選類型、名稱與容量，捏合「建立空容器」。選單可用捏合逐項切換。欄位用實體鍵盤輸入，Enter 離開輸入焦點後重新張手武裝。
- 食指/拇指中心為游標；先張手連續 3 個有效推論影格，再捏合 3 影格擷取目標，持續移動作預覽，張手 3 影格只提交一次。Esc、失焦、停止相機或追蹤遺失會取消。
- UI 優先於場景。Select/Move/Create/Connect/Edit/Delete/Resize/Mark/Unmark；拖容器標題移整個容器，List/Tree/Graph 節點可改 layout。Array/Stack/Queue 的元素位置由容器語義決定；先取出為 token 才能自由移動。
- Move 自由 token 到合法空格／Top／Rear／List 或 Tree port，ghost 吸附後釋放。占用格預設拒絕，另選 Replace/Swap。Connect 捏合來源拖往目標；也可明確選目標與 L/R port 後 Connect。
- Resize 模式兩手先張開、再捏合，以距離差預覽格數；兩手都有效釋放才提交，任一手遺失取消。Fixed 顯示 reallocation/copy；Dynamic 倍增，縮容不丟資料。
- 刪容器、Clear、整棵子樹或斷邊分離須勾確認。List 斷邊將節點移至 staging；Tree 斷邊將完整子樹移至新容器。教學 session 存在時須先 Reset Teaching 才能改拓撲。
- 側欄頂部有手勢捲動鍵。視野縮放與平移可找回大陣列／移出畫面的容器。滑鼠場景操作是排錯路徑，不算手勢實機通過。
- 教學從 Tree/Graph 選節點後按 DFS/BFS。Discover/Current/Visit、Push/Pop 或 Enqueue/Dequeue、Backtrack 都需明確操作。一般 Mark 與教學狀態分離。複雜度 O(V+E) 是標準演算法註記，不是 UI 自動執行量。

詳細從空白建立的操作示例見 `Documentation/DEMO.md`。

## 獨立 Monitor

主頁 **實體點擊 Open Monitor**，使用者將兩個 OS 視窗放在同一螢幕各自移動與縮放。如果開成分頁，拖出成新視窗；popup 阻擋時使用右欄連結。手勢不能偽造瀏覽器 trusted activation。

Monitor 不開相機、不發修改命令；正/側/俯/透視、Orbit 僅改觀察。顯示容器、索引、指標、XYZ、adjacency list/matrix、degree、教學容器與順序、tracking metrics、log、revision、snapshot age。每個主頁 session 隔離，重載主頁需重新開 Monitor；兩秒沒收到 snapshot 顯 STALE。背景節流可能觸發 stale，返回後可重請。不同 origin/profile/裝置不互通。

## 驗證與建置

```powershell
npm run typecheck
npm run test
npm run build
npm run test:e2e
node scripts/check-assets.mjs
npm run preview
```

無全域 npm 時將 `npm` 改為 `.\npm.cmd`。`test:e2e` 使用已 build 的 dist，Chrome/Edge 需存在；本機均已發現。瀏覽器測試以 SwiftShader 排除對實際 GPU 的假設。Worker 測試執行真實模型與 OpenCV，但輸入是明確合成空白影格；手勢測試明確替換 camera/landmarks，不能代表真人。

子路徑靜態伺服器：`node scripts/serve-dist.mjs`，網址 `http://127.0.0.1:4173/ar-lab/`。Vite preview 是另一個標準預覽方式。測試輔助檔只在 test:e2e 準備階段放到 dist/test-support；最後重新 build 會排除。

## 部署

`dist` 為多頁靜態交付，可用 HTTPS 靜態主機。Vite `base: './'`，model/WASM/worker/monitor URL 支援根或 repository 子路徑；已用 `/ar-lab/` 測試。GitHub Pages Source 設為 GitHub Actions，再**自行授權與手動觸發** `.github/workflows/deploy.yml`：Node 24 → npm ci → typecheck/test/build → hash check → upload dist → deploy。此工作未建立 repository、push 或發布網站；正式 HTTPS Webcam demo 仍待實機驗收。

## 資料、安全與限制

純前端、無外部 API、無雲端後端或分析追蹤。影像與 landmarks 不上傳；BroadcastChannel 不傳影像。JSON export 不含影像、session、preview、未提交操作或教學 session。匯入上限 2MB、schema/invariant 驗證後原子替換；文字使用 textContent。Undo/Redo 最近 30 次。

預設上限：12 容器、100 節點/元素（含 token）、200 邊、32 格。捏合 enter .25 / exit .40；snap 24/36 px（1280 基準）；150ms stale / 300ms recovery。預設 CPU delegate；沒有聲稱 RTX 被使用。操作平面固定相對攝影機，無 SLAM、真實手遮擋或公尺級深度。JS 實體記憶體布局不受本教具保證。

OpenCV runtime 失敗時顯示僅 Raw；要求增強但實際 Raw 會明確提示。WebGL context lost 會取消互動並提示復原。所有 FPS/p95 只為軟體量測 proxy；SDD 的 20FPS / p95 150ms 尚不是實機成果。

研究範本見 `Experiments/`。目前沒有真人實驗樣本；欄位保持空白，沒有捏造數字。IndexedDB 草稿、GPU delegate、進階動畫與光學端到端量測未交付／未驗證，屬 SDD 非必要或需外部設備項。

## 原始碼與來源

模組說明見 `Documentation/ARCHITECTURE.md`；開發限制見 `AGENTS.md`。十二種 domain 查詢檔與共用命令/invariant 保持純 TypeScript。模型/WASM/OpenCV 來源、版本、SHA256 在 `public/licenses/assets.json`，授權文本同目錄。

官方技術參考：[Vite](https://vite.dev/guide/)、[MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)、[OpenCV.js](https://docs.opencv.org/4.10.0/d5/d10/tutorial_js_root.html)、[Three.js](https://threejs.org/docs/)。
