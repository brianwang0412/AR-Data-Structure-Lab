# AR Data Structure Lab

依 `SDD.md v1.0` 建立的純前端 AR 資料結構教具。從空白場景開始，十二種結構共用原子命令；雙手 MediaPipe、OpenCV 亮度前處理、Three.js 透明場景；獨立唯讀 Monitor。DFS/BFS 完全手動，不產生或播放下一個拜訪節點。

**驗收狀態：程式與自動化測試已建立；真人 Webcam、兩個實體 OS 視窗、指定筆電效能與研究實測仍為 NOT RUN。不得將 mock 截圖或測試當成真人成果。** 最新結果見 `Documentation/TEST-REPORT.md` 與 `Documentation/ACCEPTANCE.md`。

## 安裝與啟動

已測環境（2026-12-09）：Windows、Node **24.22.3**、專案內 npm **11.6.2**、Chrome **158.0.8127.108**、Edge **158.0.4370.61**。不假定 RAM、GPU 或相機權限。固定套件見 package.json / package-lock.json。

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

若從原始碼複製而 `.tools` 未一併帶入，先執行 `powershell -File scripts/bootstrap-npm.ps1`，會下載固定版本並核對 SHA256；不修改全域環境。開啟終端顯示的 localhost URL，在 Chrome/Edge 用 **Tab 選到 Start Camera，按 Enter**，再以鍵盤允許 video-only 權限。模型與 OpenCV 約 38MB，初次需等待 CPU/WASM 初始化。相機拒權、被占用或斷線時，檢查瀏覽器網站權限、關閉其他占用程式後重試。關閉相機會停止 tracks 與 worker，關頁另釋放場景資源。

不可以 `file://` 正式操作；相機只在 localhost / HTTPS 安全來源使用。`public/models`、`wasm`、`opencv` 已隨專案提供，執行不依賴 CDN。若資源需要重建，執行 `npm run assets`，結果與授權雜湊保存在 `public/licenses/assets.json`。

## 操作

- 相機快捷鍵：**Ctrl＋Alt＋C 啟動、Ctrl＋Alt＋X 停止**；網頁須有焦點，首次仍需允許權限。表單內也可使用；長按不反覆啟動，輸入法組字期間忽略。
- Array 直接編輯：在 **Select**（預設）或 **Edit** 模式，對指定索引格捏合後於同格放開，或用滑鼠點擊。輸入框會自動聚焦；Enter 顯示摘要，再 Enter 套用。空格可新增資料，Dynamic Array 不允許越過 size 跳格新增。其他模式維持原操作。
- 物件以 **2D 矩形、圓形與三角箭頭** 呈現，移除立體體積與線框叉線；AR／Monitor 共用平面圖像，保留全部結構語義、連線與手動 DFS／BFS。

手骨架現在顯示在選單上方，仍可穿透點擊。右下角的捏合提示會顯示「已鎖定／已觸發／已取消」。容器是否已建立及修改方式見 [容器操作說明](Documentation/CONTAINER-OPERATIONS.md)。

依後續要求，已恢復實體滑鼠游標，可直接點擊按鈕作為手勢失敗時的備援。

- 自然張手，掌心朝攝影機連續 1 秒開啟左側選單；手背朝前 1 秒或選單外捏合可關閉。F2 也能開關。選單最多占視窗寬度 1/3，覆蓋場景並攔截背景操作，手骨架則位於選單上方；範圍外捏合只關閉，須重新捏合才能操作背景。
- 四大類保留十二種結構，可建立空容器、可修改的靜態範例或自訂資料。自訂採逐欄引導，Enter 驗證並前進、Esc / Shift+Tab 返回；最後先預覽摘要，再按 Enter 確認建立。輸入法選字不跳欄；關閉選單保留本次頁面草稿，關頁／重載不保留。
- 用手掌對準結構後握拳，抓取整個容器及節點、邊、箭頭與標籤；張手立即放置。一個時刻只由一隻手持有，選單開啟時禁止移動。Esc、失焦、停止或追蹤遺失取消未提交移動。
- 實體滑鼠游標可見；手勢以結構／選項高亮及鍵盤焦點回饋。食指拇指中心仍用於命中；先張手連續 3 個有效影格武裝，再捏合 3 影格擷取，原處釋放確認一次。Tab 可循環選單、方向鍵切換選項，固定捲動按鈕可用手勢操作。
- 原 Select/Move/Create/Connect/Edit/Delete/Resize/Mark/Unmark 模式保留於選單，選擇模式後選單收合。Move 可調整 List/Tree/Graph 的單節點 layout；握拳一律移整體。Array/Stack/Queue 元素位置仍由容器語義決定，先取出為 token 才能自由移動。
- Move 自由 token 到合法空格／Top／Rear／List 或 Tree port，ghost 吸附後釋放。占用格預設拒絕，另選 Replace/Swap。Connect 捏合來源拖往目標；也可明確選目標與 L/R port 後 Connect。
- Resize 模式兩手先張開、再捏合，以距離差預覽格數；兩手都有效釋放才提交，任一手遺失取消。Fixed 顯示 reallocation/copy；Dynamic 倍增，縮容不丟資料。
- 編輯、新增、連接、刪除／Clear 由引導表單與摘要確認套用；Delete 手勢也會開啟確認流程。List 斷邊將節點移至 staging；Tree 斷邊將完整子樹移至新容器。教學 session 存在時須先 Reset Teaching 才能改拓撲。
- 側欄頂部有手勢捲動鍵。視野縮放與平移可找回大陣列／移出畫面的容器。滑鼠場景操作是排錯路徑，不算手勢實機通過。
- 教學從 Tree/Graph 選節點後按 DFS/BFS。Discover/Current/Visit、Push/Pop 或 Enqueue/Dequeue、Backtrack 都需明確操作。一般 Mark 與教學狀態分離。複雜度 O(V+E) 是標準演算法註記，不是 UI 自動執行量。

本輪確認規格與工程預設見 [INTERACTION-UPDATE.md](Documentation/INTERACTION-UPDATE.md)。原有資料結構示例見 `Documentation/DEMO.md`，其中舊面板操作請依本輪選單與引導流程替換。

## 獨立 Monitor

主頁以 **Tab 選到 Open Monitor，再按 Enter**，取得真實鍵盤 activation。若開成分頁，可用瀏覽器的「移至新視窗」功能；使用者將兩個 OS 視窗放在同一螢幕各自移動與縮放。popup 阻擋時使用選單內監控連結。手勢不能偽造瀏覽器 trusted activation。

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

預設上限：12 容器、100 節點/元素（含 token）、200 邊、32 格。捏合 enter .25 / exit .40；snap 24/36 px（1280 基準）；等待新結果的期限依處理耗時自適應 150～300ms，Monitor 的 resultTimeoutMs 顯示目前值。明確偵測手消失仍立即取消，FSM recovery 300ms；擷取至結果超過 500ms 的影格拒絕。預設 CPU delegate；沒有聲稱 RTX 被使用。操作平面固定相對攝影機，無 SLAM、真實手遮擋或公尺級深度。JS 實體記憶體布局不受本教具保證。

OpenCV runtime 失敗時顯示僅 Raw；要求增強但實際 Raw 會明確提示。WebGL context lost 會取消互動並提示復原。所有 FPS/p95 只為軟體量測 proxy；SDD 的 20FPS / p95 150ms 尚不是實機成果。

研究範本見 `Experiments/`。目前沒有真人實驗樣本；欄位保持空白，沒有捏造數字。IndexedDB 草稿、GPU delegate、進階動畫與光學端到端量測未交付／未驗證，屬 SDD 非必要或需外部設備項。

## 原始碼與來源

模組說明見 `Documentation/ARCHITECTURE.md`；開發限制見 `AGENTS.md`。十二種 domain 查詢檔與共用命令/invariant 保持純 TypeScript。模型/WASM/OpenCV 來源、版本、SHA256 在 `public/licenses/assets.json`，授權文本同目錄。

官方技術參考：[Vite](https://vite.dev/guide/)、[MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)、[OpenCV.js](https://docs.opencv.org/4.10.0/d5/d10/tutorial_js_root.html)、[Three.js](https://threejs.org/docs/)。
