# AR Data Structure Lab — Software Design Document (SDD)

**版本：1.0｜日期：2026-12-03｜用途：Codex 開發與期末驗收**

## 1. 專案定位與不可變更需求

本專案為大二影像處理個人期末專題，使用筆電單一 RGB Webcam，在即時真人鏡像畫面上疊加可操作的三維資料結構教具。使用者透過雙手建立、移動、修改容器、節點、連線及其視覺狀態，現場手動展示 DFS/BFS。不是獨立虛擬世界、一般 CAD、遊戲，也不是預錄動畫。

### 1.1 已確認需求（MUST）

- Windows 11；Chrome / Edge 桌面瀏覽器；Intel i7-13700H；RTX 4060 Laptop 8GB，另有 Iris Xe；一台內建 Webcam。RAM 未提供，不假定。
- 個人開發，期限 1–2 週；允許 MediaPipe；相對深度足夠，不要求實測公尺級 XYZ；手勢為主要操作，實體鍵盤輸入名稱與數字；無網路限制。
- 兩個獨立、可在同一螢幕移動與調整大小的瀏覽器視窗：AR 主操作視窗與 3D／資料狀態監控視窗。
- 固定長度 Array、Dynamic Array；Singly、Doubly、Circular Linked List；Stack、Queue；General Tree、Binary Tree、BST；Undirected Graph、Directed Graph（均無權重）。
- 多容器同時存在；容器新增、刪除、修改、清空、移動、狀態即時更新；1×N 陣列可雙手展開、可拖入物件並吸附；每格索引及多陣列行列識別。
- Node 新增、刪除、修改、移動、連接、標註、點亮、熄滅；Edge 新增、刪除、修改、標註、點亮、熄滅。方向及結構合法性須受各容器規則約束。
- DFS/BFS 為使用者手動操作、點亮節點與邊並講解，不由系統自動搜尋或播放預定走訪。提供手動 Stack/Queue、走訪紀錄與狀態顯示以輔助教學。

### 1.2 工程預設（可調整，非使用者另行確認）

採 0-based 索引；多陣列使用 A1、A2 等穩定名稱與 Row 1、Row 2 顯示列識別、Column 0…N-1，格位可顯示 A2[3] / (2,3)，不暗示多個獨立陣列等同真正二維陣列。每格一個資料元素，預設占用格禁止直接覆蓋，另提供明確 Replace/Swap；縮減不得默默丟棄資料。Circular 預設單向環狀串列。Graph 預設 simple graph：禁止自環、同方向重邊；有向反向邊可共存。BST 採整數唯一 key，拒絕重複 key；刪除雙子節點採中序後繼。以上為工程決策，可在 config/文件調整，不得假稱已由使用者批准。主介面預設青色半透明線框、綠色點亮，無真實手部遮擋要求。預設操作平面固定相對攝影機，無 SLAM。

### 1.3 範圍限制

不做自動 DFS/BFS、加權圖、最短路、排序、任意網格建模、布林建模、物理碰撞、VR、多人連線、雲端服務、語音/隔空手寫。遮擋、精確深度、任意三軸旋轉屬非必要。不得以刪除已指定資料結構換取美術效果。

## 2. Codex 工作規範

唯一工作根目錄：`D:\Image Processing\Final Project`。本專案從新建資料夾開始。先確認工作目錄、Node.js/npm、Chrome/Edge、Webcam 權限；採純前端 Web 架構，不依賴外部 API 或常駐後端。所有專案檔、模型、測試、建置輸出留在根目錄；工具正常使用的既有系統快取除外。不修改全域環境、登錄檔或其他專案，不執行破壞性清理。PowerShell 路徑加引號。先建立 AGENTS.md、任務清單及驗收矩陣，再分模組實作；不能只交範例或概念圖。使用官方依賴、固定可用版本及 lockfile、記錄來源授權與模型雜湊；不任意執行未知腳本。不擅自發布網站、建立遠端 repository 或 push；部署設定與操作說明須交付，實際上線由使用者授權。未實測項標 NOT RUN，不捏造結果。

## 3. 技術選型與架構

| 元件 | 選型與責任 |
|---|---|
| 開發工具 | Node.js 支援所選 Vite 版本的 LTS、npm、Vite、TypeScript strict、HTML5/CSS；不需 React |
| 影像擷取 | `navigator.mediaDevices.getUserMedia`、HTMLVideoElement；AR 主頁唯一攝影機擁有者 |
| 影像處理 | MediaPipe Tasks Vision Hand Landmarker、OpenCV.js、Canvas 2D、TypeScript 自行實作特徵與濾波 |
| 運算 | Web Worker 執行推論及前處理，CPU/WASM 基準；GPU delegate 僅實測可用時啟用 |
| 渲染 | Three.js WebGLRenderer 透明 canvas、Mesh、Raycaster、線段或管狀 geometry、CSS/Canvas 標籤 |
| 監控 | monitor.html 獨立瀏覽器視窗、唯讀 Three.js 場景與資料 inspector |
| 同步 | BroadcastChannel 同源同 storage partition、版本化 snapshot |
| 資料模型 | AR 主頁唯一權威、純 TypeScript domain、命令、驗證、事件；Mesh/DOM 非資料本體 |
| 測試 | Vitest、Playwright Chromium、Chrome/Edge Windows 實機 Webcam 驗收 |
| 部署 | Vite 多頁靜態 build，GitHub Pages HTTPS；無伺服器端應用 |

```mermaid
flowchart TD
 C[Webcam] --> V[AR video / frame capture]
 V --> W[Vision Worker: OpenCV.js + MediaPipe]
 W --> I[Gesture FSM + Snap + Raycast]
 I --> D[Command validation + Domain]
 D --> R[Three.js AR Renderer]
 V --> R
 D -->|BroadcastChannel snapshot| M[Monitor page]
```

### 3.1 目錄

```text
Final Project/
  SDD.md AGENTS.md README.md package.json package-lock.json
  index.html monitor.html vite.config.ts tsconfig.json
  public/models/hand_landmarker.task
  public/wasm/ public/licenses/
  src/
    ar/main.ts monitor/main.ts
    vision/{camera,preprocessing,handTracker,features,filters,gestures}.ts
    workers/vision.worker.ts
    domain/{fixedArray,dynamicArray,singlyLinkedList,doublyLinkedList,circularLinkedList,stack,queue,generalTree,binaryTree,bst,undirectedGraph,directedGraph}.ts
    core/ commands/ interaction/ rendering/ teaching/ synchronization/ ui/ persistence/ styles/
  tests/unit/ tests/e2e/ tests/fixtures/
  scripts/ Experiments/ Documentation/
  .github/workflows/deploy.yml
  dist/
```

Vite build 設定 index.html 與 monitor.html 為多頁入口，所有模型、WASM、worker、CSS、monitor URL 必須支援 repository 子路徑；不得硬編碼根路徑 `/models`。使用 `import.meta.env.BASE_URL` 或相對 URL，worker 使用 Vite 支援的 module worker 建置方式。所有主要運算在瀏覽器本地進行。

## 4. 執行生命週期及同步協定

使用者由 localhost 或 HTTPS 網站開啟 AR 主頁，點擊 Start Camera 取得 video-only 權限（audio:false）；拒絕、不存在、占用或不安全來源皆有可理解的提示與重試。關閉/停止時停止所有 MediaStreamTrack、取消 frame callback、終止 worker 並 dispose GPU 資源。Monitor 不開攝影機。使用真實滑鼠點擊 Open Monitor 直接呼叫 `window.open`，不能假定手勢產生的合成點擊具有瀏覽器 user activation。若 popup 被阻擋或瀏覽器開成分頁，提供同源 monitor URL 與手動移至新視窗的說明；驗收須實際在同一螢幕開兩個獨立視窗，不得以分割畫面代替。主頁重載後建立新 session；舊 monitor 標示斷線並可重連。監控關閉不影響主頁。

### 4.1 Frame pipeline

使用 requestVideoFrameCallback（不支援時使用 rAF 並去除重複 video time），請求 1280×720/30fps、實際尺寸依裝置回報。以 ImageBitmap 或已驗證支援的 pixel buffer 傳送同一 frame 給 worker；最多一筆推論在途及一筆最新等待 frame，釋放被替換的 bitmap，不累積。worker 回傳 frameId、captureTimestampMs、尺寸、hands、landmarks、handedness、處理耗時；每手 21 點、最多兩手、有限數值。使用單調 timestamp，過期結果拒絕。骨架及背景採同一擷取 frame（可用背景 Canvas 2D 顯示最新完成推論影格；原始 video 作為來源），避免將舊 landmarks 疊在錯誤影格上。可提供低延遲 live video 模式但須標註不同步量，不作精確驗收模式。若 worker API/模型相容性失敗，提供節流的主執行緒 fallback 並記錄效能，不把同步推論放入無限制渲染迴圈。OpenCV.js 初始化失敗不靜默偽裝成已執行 CLAHE；應提示並允許 Raw 基本操作，修正後再驗收增強模式。

### 4.2 BroadcastChannel 同步協定

每個 AR session 以 crypto 隨機 ID 建立專用 channel（含應用命名空間及 session ID），monitor URL query 傳入 session ID，避免同源不同專案/多 AR 分頁互相污染。消息包含 protocolVersion、sessionId、type、revision、snapshotSeq。Monitor 發 REQUEST_SNAPSHOT，AR 回 SNAPSHOT；AR 定期發 heartbeat 及最新完整 snapshot，約 10–20 Hz，命令提交後立即安排同步；Monitor 只接收匹配 session 且較新序號，拒絕非法 payload。內容包含 structures、selection、manualTeachingSession、trackingMetrics、operationLog、preview（不改 domain）。revision 只在已提交資料變更後遞增；snapshotSeq 每次發送遞增。Monitor 不接受/發出資料修改命令，不傳 video 或圖像。無快照時等待，超過 2 秒標示 stale（可配置；背景節流可能觸發），恢復時請求完整快照。主頁重開需重新配對 session；關閉時 best-effort BYE，不能依賴 unload 一定觸發。DTO 為可 structured-clone 的純資料，不傳 Three.js 物件或循環引用；限制場景及 log 大小，拒絕無效引用。BroadcastChannel 不跨裝置、瀏覽器 profile 或不同 origin 同步；本專題不要求這些能力。

## 5. 影像處理與手勢

1. getUserMedia 只由 AR 主頁取得 RGB video。原始影像、推論與顯示使用一致尺寸和 frameId；解析度不足可降至 640×480。
2. 前處理：Canvas RGBA / OpenCV.js；None/Gamma/CLAHE 可切換，在亮度通道處理以減少偏色；Gamma LUT 與 CLAHE 實作須驗證所選 OpenCV.js build 的 API（若缺 CLAHE，於 TypeScript 自行實作或使用有授權的相容 build）。每次釋放 cv.Mat，禁止逐幀記憶體洩漏。建議推論使用未鏡像 frame，顯示及游標統一 x'=1-x；左右手標籤實機核對，不重複反轉。
3. `@mediapipe/tasks-vision` Hand Landmarker VIDEO、numHands=2、detectForVideo(frame,timestampMs)，本地同版本 WASM + 官方 .task；worker 內同步推論，主頁非阻塞。CPU/WASM 為基準，不假定 RTX 4060 一定被瀏覽器使用。
4. 提取 21 landmarks/hand；0 wrist、4 thumb tip、8 index tip、5/17 palm width；距離以像素等比例或一致三維局部單位計算，不混用 x/y 正規化尺度。依 handedness、前影格 wrist 距離維持 hand ID，交叉歧義暫停雙手命令。
5. Raw、EMA、One Euro 可切換。EMA `s=alpha*x+(1-alpha)*prev`；One Euro 以 dt 濾波速度、`fc=minCutoff+beta*abs(dxFiltered)`、`alpha=1/(1+1/(2*pi*fc*dt))`。dt 異常或新追蹤重設。
6. 捏合 `r=dist(P4,P8)/max(dist(P5,P17),epsilon)`；預設 enter 0.25、exit 0.40，連續 3 個有效推論影格確認，可校正。手掌過小、追蹤不可靠不產生操作。每手 pinchEpoch 在狀態切換遞增；遺失或逾期不得當成 release。
7. 食指/捏合中心為游標。固定相機相對操作平面，使用 Three.js Raycaster.setFromCamera + ray.intersectPlane；先從 video 實際尺寸與 CSS content rect 計算 letterbox 偏移，再映射 NDC；x 左右、y 上下符號、devicePixelRatio、resize 必須一致。MediaPipe world landmarks 為手部局部資訊，不是相機絕對位置；手掌尺度僅相對深度輔助，非必須。
8. 四層：底層 video/frame canvas、透明 Three.js canvas、手骨架 Canvas 2D、HTML/CSS UI。所有層共用 viewport，透明背景與線框、點亮材質，暗態仍可見；標籤 billboard 或 CSS overlay，深度與遮擋策略一致。真實手部遮擋不列必須。

### 5.1 互動規格

| 手勢/輸入 | 行為 |
|---|---|
| 食指移動 | 懸停與游標 |
| 捏合開始 | 選取 UI 或物件，鎖定目標與操作模式 |
| 持續捏合 | 拖曳、拉出邊、選取吸附目標 |
| 有效釋放 | 提交一次命令 |
| 雙手分開/靠攏 | Resize 模式調整格數；Move 模式可選整體變換，不同時觸發 |
| Cancel / Esc | 取消預覽、回復原狀 |
| 實體鍵盤 | 名稱/值/備註、Enter 確認、Esc 取消 |
| 實體滑鼠 | 瀏覽器權限、開監控、測試/故障排查，不代替核心手勢驗收 |

工具列：Select/Move/Create/Connect/Edit/Delete/Resize/Mark/Unmark/DFS/BFS/Reset Marks；容器類型選單可分頁；UI hit 優先（elementFromPoint 或自建 hit test），再 scene hit。手勢 UI 不偽造 trusted event，使用共用命令 dispatcher。FSM：Idle→Hover→Captured→Dragging/Connecting/Resizing→Preview→Commit→Idle；失去追蹤→Suspended→安全取消。預設 150ms stale、300ms recovery window，逾時 rollback；恢復需重新確認 pinch，不能自動提交。雙手操作第二手遺失不當成單手 release。輸入框焦點、頁面失焦/visibilitychange、相機停止時取消未確認操作並重新武裝。刪除容器、清空、多節點刪除須確認；非法操作紅色預覽與原因。

### 5.2 吸附

SnapManager 依容器、操作類型及合法性篩選候選，以螢幕像素距離（按 content rect 尺寸正規化）或平面世界距離選最近有效目標；預設進入 24px、退出 36px（1280×720 基準），tie 依穩定 ID。ghost、高亮、短動畫；有效釋放才提交，不在懸停修改資料。Array slot、Stack top、Queue rear、List port、Tree parent/child port、Graph node 端點共用；占用、cycle、重邊由 domain 再驗證。Edge hit 使用點到螢幕線段/曲線距離，Node 及 UI 優先。

## 6. 資料模型與一致性

Domain 不依賴 DOM、Three.js 或 MediaPipe；ID 唯一穩定（crypto.randomUUID() 或 monotonic ID），Label 可重複，不作識別鍵。結構存獨立集合，避免跨容器誤連；資料值可為字串，BST key 為安全整數；空格與空字串有明確區別。Position/rotation 使用可序列化 DTO，布局與拓撲分離。

```typescript
export type StructureKind = 'FixedArray' | 'DynamicArray' | 'SinglyList' | 'DoublyList' | 'CircularList' | 'Stack' | 'Queue' | 'GeneralTree' | 'BinaryTree' | 'BST' | 'UndirectedGraph' | 'DirectedGraph';
export type VisitState = 'Default' | 'Frontier' | 'Current' | 'Visited' | 'Backtracked';
export interface NodeDto { id: string; label: string; value: string; manualLit: boolean; note: string }
export interface EdgeDto { id: string; fromId: string; toId: string; directed: boolean; manualLit: boolean; note: string }
```

每個容器含 ID、名稱、種類、位置、容量/大小（適用時）、元素/節點/邊、layout、revision。Node 與 Edge 分開保存手動點亮、教學狀態、選取/懸停狀態；渲染優先順序 invalid > selection outline > teaching accent > manual glow > default，避免 Reset Teaching 清掉一般標註。對結構關係採單一真相：List next/prev、Tree parent/child、Graph adjacency 皆由各 domain 模型決定，Edge view 由關係生成並維持穩定 identity；不能同時任意修改兩份相互衝突的 adjacency。

命令流程 Validate→Apply atomic→Check invariants→Commit revision→Notify views；失敗維持原狀。採 `ICommand` / `CommandResult`，錯誤包含 code、message。建議以小型場景 snapshot 支援 Undo/Redo（至少最近 20 次）；若時間不足可不交付 Undo/Redo，但不可破壞原子性。拖曳 preview 不加入歷史，release 單次 commit。刪除節點須同步清理 incident edges、selection、標記與監控引用。若存在教學 session，先明確結束或重設後才容許拓撲變更。

## 7. 容器功能規格

### 7.1 共用

所有種類支援 Create、Rename、Move、Delete、Clear、Select、Inspector、手動點亮/熄滅、狀態更新、多實例。容器名稱可修改，ID 不變。節點/元素資料修改、備註、取出或刪除依容器語義，不提供破壞 LIFO/FIFO 或樹合法性的任意操作。主畫面空白時可建立第一個容器，不依賴預設 demo。

### 7.2 Fixed Array / Dynamic Array

- 固定 Array 長度 N 建立後不原地改變；雙手展開時預覽新 1×N，確認後模擬配置新陣列、複製原有資料、替換舊容器底層儲存（容器 UI ID 保留）。顯示 reallocation 訊息。Fixed Array 不混淆 length 與占用數。
- Dynamic Array 明確顯示 Size/Capacity；採連續邏輯資料序列，append 超容量時預設倍增 capacity；手動 reserve/resize capacity 不得低於 Size。可視化未使用容量。實作時以固定 length 的 TypeScript backing array + 手動 copy/shift 模擬，不以原生 push 自動增長掩蓋教學內容；禁止越界寫入，明確說明 JS 引擎實際記憶體布局不是本教具保證。
- Fixed Array 可清空指定格位、Set/Access、Swap、Insert/Delete shift（插入須有可用尾格；刪除尾格清空）；空格可存在。Dynamic Array Insert/RemoveAt 保持 [0,size) 連續；拖至未使用容量只能在 size 位置 append，不跳格。
- 1×N 雙手拉伸：N=clamp(N0+round((D-D0)/k),1,Nmax)，k 可配置；加入整數格位遲滯；預覽不提交；預設每容器最大 32 格，可調。縮減若會丟資料，拒絕並提示；先清除/取出資料。
- 格位標記 A1[0] 等，所有獨立陣列各有 row ID；可拖自由資料 token 至空格，ghost 吸附後置入，取出後保留 token 或明確刪除；occupied 預設拒絕，Replace/Swap 須顯式選擇。
- 教學標註：Access O(1)、搜尋 O(n)、一般插入刪除 O(n)、Dynamic append 攤銷 O(1)（按倍增策略）。

### 7.3 Singly / Doubly / Circular Linked List

- Node 具有 value/label、next；Doubly 另有 prev。Head/Tail、Size 即時顯示。Circular 採 singly circular：非空 tail.next=head，單元素 self-loop 合法；其他兩種 tail.next=null，Doubly head.prev=null。
- 新增頭尾、InsertBefore/After、Delete、Edit、Move、手動連接/解除。箭頭表示真正 pointer；Doubly 正反箭頭錯開；Circular 回邊使用弧線。
- 不允許任意連接導致多個前驅或不合法 cycle。Connect 使用合法插入/重排命令；Disconnect 在正式串列中表示移除指定節點成為自由 token 或經確認分離為新串列，不留下失聯資料。自由未接節點放在 staging 區，不算 Size。Circular 不允許任意切斷回邊而仍標作 circular。
- 刪除後更新 head/tail、next/prev；空串列 head/tail=null；遍歷 circular 時最多 size 次或回到 head 停止，不能無限循環。節點移動僅改 layout，不改指標。指標變化以短動畫/事件顯示，最終狀態一致。

### 7.4 Stack / Queue

- Stack LIFO：Push、Pop、Peek、Clear；Top、Size、Capacity、Empty/Full。上方吸附，僅 Top 可 Pop；空時顯示 Underflow，不修改資料；容量滿顯示 Overflow。
- Queue FIFO：Enqueue、Dequeue、Peek、Clear；Front、Rear、Size、Capacity、Empty/Full。後端吸附、前端移出；建議 circular buffer 實作（head/count；rear=(head+count-1)%capacity），畫面線性排列但監控可顯示真實 ring indices。空 Queue Front/Rear 無值。
- 允許明確的教學資料值編輯，不允許任意拖出中間元素或重排。預設容量 16，可在建立時配置，縮容不得丟資料。Pop/Dequeue 移出的 token 可自由展示或刪除。

### 7.5 General Tree / Binary Tree / BST

- Rooted Tree：Root、Parent、Children；一般樹 child 數不限制（受場景總量限制）；Binary 有明確 Left/Right port，不能以畫面左右位置推斷 child identity。
- CreateRoot、CreateNode(staging)、AddChild、Reparent、Delete、Rename、Edit、Move、Highlight、Unhighlight、Annotate、AutoLayout。根唯一；已納入的節點除根外恰有一個 parent；拒絕 self-edge、cycle、跨容器連接、已占用 binary port。斷邊可將子樹移到新容器或 staging，需確認，不能使原 tree 成為不合法森林。
- General/Binary 刪除預設確認後刪除整棵子樹；刪 root 等同清空樹，不能默默選另一根。Reparent 原子性更新；AutoLayout 按深度與子樹寬度排列，允許手動移動但不改拓撲。
- BST：安全整數 key 唯一；插入由比較找到合法位置，顯示比較路徑與 Left/Right；手動連邊只允許滿足整棵樹祖先上下界的候選，不只檢查直接父節點。Key 修改採原子 remove+reinsert（保持資料 identity 或明確記錄替代），拒絕重複/非法數字。刪除 leaf、single child、two children（successor），root 同樣處理；空樹可再插入。不可任意 reparent 破壞排序 invariant。以中序結果嚴格遞增作驗收。
- Node 標註 Root/Leaf、Depth、Parent；Tree edge 可手動點亮/熄滅；Binary/BST 顯示 L/R。可用手動 DFS/BFS 展示走訪，不額外自動執行。

### 7.6 Undirected / Directed Graph

- 無權重；Create/Delete/Edit/Move Node，Connect/Disconnect Edge，修改邊標籤、方向（Directed 支援 Reverse，遇反向已存在須拒絕或明確合併，不默默丟邊），可任意環、孤立節點、非連通 component。
- 無向 edge key 使用 canonical pair；A—B=B—A；有向 edge key ordered pair；A→B 與 B→A 獨立且以不同弧線呈現。禁止 self-loop/重邊為預設（Circular List 自環不受此限制）。
- DeleteNode 原子清除所有入邊/出邊。Node 移動後 Three.js edge geometry 端點自動更新，線端停於球體表面，箭頭方向清楚。Edge 可單獨選取、標註、點亮或熄滅。監控即時 adjacency list/matrix，方向以 source row/target column 表示；無向矩陣對稱；顯示 degree 或 in/out degree。

## 8. DFS / BFS 手動教學（核心，不自動走訪）

Teacher Mode 選定一個 Tree/Graph、DFS 或 BFS、起始節點；使用者自行決定下一個 Node/Edge，工具不替他計算走訪順序、不自動點亮任何下一節點、不播放搜尋動畫。支援自由標註與有結構的手動教學兩種操作方式，後者只記錄明確動作與提供非強制規則提示。

| 手動操作 | 系統反應 |
|---|---|
| Mark Node / Unmark Node | 明確點亮/熄滅指定 node；不影響其他 node |
| Mark Edge / Unmark Edge | 明確點亮/熄滅指定 edge；保留方向 |
| Set Current | 顯示目前節點（與 manual lit 狀態分離） |
| Discover / Visit | 使用者明確確認後更新 frontier/visited 狀態及順序紀錄 |
| Push / Pop | 使用者手動操作 DFS 教學 Stack，記錄 top/內容 |
| Enqueue / Dequeue | 使用者手動操作 BFS 教學 Queue，記錄 front/rear/內容 |
| Backtrack | 手動選定回溯 edge/node 並標註 |
| Reset Teaching | 清教學狀態、容器與順序；保留一般標註及拓撲 |
| Clear Marks | 明確清一般 node/edge 標註，不刪拓撲 |

不把「點亮」自動等同「首次拜訪」；Visit Order 只記錄明確 Visit，重複 Visit 提示且可記入事件但不重複計首次走訪。Directed graph 若沿逆向邊手動 Traverse，提示方向不符；自由講解允許手動標註任意邊。DFS Stack/BFS Queue 必須遵循真實 LIFO/FIFO；可對不相鄰、未發現或重複節點提示但不自動修正。使用者可選擇新的起點示範不同 component。複雜度文字標註：標準 adjacency-list DFS/BFS O(V+E)，不是本手動 UI 實際自動運算量。

手動 demo 樹 A-B、A-C、B-D、B-E、C-F：DFS 示例 A B D E C F；BFS 示例 A B C D E F（鄰接順序由講者決定）。測試逐個手動操作，驗證 Stack/Queue、狀態與順序吻合，不內建自動結果供播放。可保留靜態示例載入供展示，但必須能從空白手動建出同一拓撲。

## 9. AR 與 Monitor 視窗

AR：index.html，全視窗鏡像 Webcam，資料結構懸浮；左側可折疊容器工具列、右側 contextual 操作、頂部追蹤/模式/選取狀態、底部手動教學控制。預設青色半透明線框、綠色發光、暗態灰藍仍可見、current 黃色描邊、frontier 藍色、backtrack 紫色、invalid 紅色；文字/圖示輔助，不只靠色彩。所有空間操作在真人畫面完成。3D mesh 與操作平面分離，安全畫面範圍、布局平移縮放、resize 與 DPR 更新。鍵盤輸入明確焦點；模型及權限載入狀態可見。

Monitor：monitor.html，同源獨立瀏覽器視窗，無 Webcam；可切換正視/側視/俯視/透視、OrbitControls 僅控制本地觀察；同一 snapshot 渲染 XYZ、容器清單、node/edge inspector、索引/指標、adjacency list/matrix、Stack/Queue、visit order、log、FPS、原始/濾波座標、追蹤狀態、revision 與 snapshot age。唯讀，不執行資料修改；斷線標示 stale。瀏覽器視窗尺寸/位置由使用者及瀏覽器決定，不保證程式強制定位。

## 10. 儲存、容錯與安全

P1：JSON 匯出/匯入及可選 IndexedDB 草稿；schemaVersion、ID、類型、資料、位置、標註。不得儲存 Webcam 影像、未提交操作或 channel session。匯入先檢查檔案大小、schema、容量、引用及 invariant，再原子替換；非法檔不破壞現場。使用 Blob download 和 file input，不假定網站能直接寫入 D 槽。不需帳號/雲端/後端。影像與 landmarks 不上傳；靜態主機只供應資源，無分析追蹤服務。模型與 WASM 使用版本一致的同源檔案；避免依賴 CDN 即時可用性，但不承諾完全離線/PWA。文字透過 textContent 或安全 DOM API 渲染，不以 innerHTML 插入使用者資料。權限拒絕、相機斷線、worker/模型載入失敗、WebGL context loss、popup blocker、同步中斷均顯示復原方法。允許明確標記的 Replay/Mock 測試，不得冒充真實攝影機。

## 11. 效能與研究評估

工程目標（未實測，不保證）：預設 720p 30 FPS 輸入，AR 實際更新至少 20 FPS，追蹤至畫面更新的軟體延遲 p95 150 ms 內（使用主頁 capture timestamp 與 render timestamp 的同一 performance.now 時基，標明不等於光學端到端）；Monitor 10 Hz 以上快照，revision 一致；初始容量上限 32、全場 100 node/element、200 edge、12 containers，可依實測調整並明示。每一幀避免大量 Mesh/Geometry 建立與銷毀、重複布局、阻塞主執行緒；重用 geometry/material，移除時 dispose 不再使用的 GPU 資源；不可硬保證 30 FPS。

研究記錄：Raw/Gamma/CLAHE 在明亮、昏暗、複雜背景下的追蹤率；Raw/EMA/One Euro 靜止 10 秒指尖 RMS/標準差（pixel）與動態反應延遲；固定門檻 vs 正規化+遲滯的捏合誤觸發；有/無 snap 的 Array 放置及 Edge 連接成功率、時間、誤吸附。每條件建議 20 次操作，記錄解析度、照明、距離、閾值、樣本數與實測結果，保留 CSV；不能編造數字。F1 若有人工真值標記才計算。光學端到端延遲可用外部高速錄影（若設備可用）測量；否則報軟體 proxy。報告重點是影像追蹤誤差如何影響教學操作，及濾波、吸附如何改善。

## 12. 測試與驗收矩陣（全部核心項必須通過）

| ID | 測試 | 預期 |
|---|---|---|
| T01 | Webcam 啟動、雙手交叉、視窗縮放 | 真人影像與骨架同 frame；游標對齊，無誤提交 |
| T02 | 一手/雙手遺失、worker/同步中斷、重連 | 取消未確認操作；不誤放置；恢復同步 |
| T03 | 兩個 OS 視窗同一螢幕 | 獨立移動縮放；Monitor 唯讀且同 revision |
| T04 | 建立三個 1×N Array、展開、吸附 | 獨立行列/索引、格位正確、preview 不占用 |
| T05 | 固定 Array 擴容、縮容占用、插刪 | 明示 copy/reallocation；拒絕丟資料；shift 正確 |
| T06 | Dynamic Array append/insert/remove | size/capacity、倍增、連續索引正確 |
| T07 | 三種 Linked List 空/單/多節點插刪 | head/tail/next/prev/circular invariant；不無限循環 |
| T08 | Stack 10,20,30 push 後 pop | 30,20,10；Top 正確；空/滿防護 |
| T09 | Queue 10,20,30 enqueue 後 dequeue、wrap | 10,20,30；Front/Rear 正確；空/滿防護 |
| T10 | General Tree 加 child、reparent、cycle | 合法成功；cycle/多 parent 拒絕；刪子樹一致 |
| T11 | Binary Tree L/R port、第三 child | L/R 穩定；第三 child 或占用 port 拒絕 |
| T12 | BST 50,30,70,20,40,60,80；刪 50 | 中序嚴格遞增；successor；重複 key 拒絕 |
| T13 | 無向圖加邊、重邊、刪節點 | matrix 對稱；重邊拒絕；incident edges 清除 |
| T14 | 有向 A→B、B→A、reverse、cycle | 兩邊獨立；方向正確；允許 cycle；無權重 UI |
| T15 | Node/Edge 分別點亮、熄滅、改標籤 | 獨立狀態；暗態仍可選；移動後線更新 |
| T16 | 手動 DFS、手動 Stack、Backtrack | 不自動走訪；順序只來自明確操作；LIFO 正確 |
| T17 | 手動 BFS、手動 Queue | 不自動走訪；FIFO 正確；方向提示正確 |
| T18 | Reset Teaching、Clear Marks | 各狀態獨立；不改拓撲 |
| T19 | 非法/重複命令、UI 焦點、快速捏合 | 原子拒絕；單次 release 單次 commit |
| T20 | 靜態網站真實 Webcam demo | 不靠開發工具或預錄影片才能完成核心功能 |

Vitest：距離正規化、hysteresis、dt、濾波、座標映射、各 domain invariant、命令 rollback、邊 identity、手動走訪狀態。Playwright：以明確 mock frame/landmark 測試 snap/drag、UI 優先、lost tracking、雙頁同步與 resize；新增 T21 靜態 build 子路徑模型/WASM/worker/monitor 資源全部載入；T22 權限拒絕、popup 阻擋、主頁刷新與多 session 隔離；T23 HTML 標籤輸入安全、無攝影機影像網路上傳；T24 Raw/Gamma/CLAHE 切換與持續運行記憶體檢查。使用 `npm run typecheck`、`npm run test`、`npm run test:e2e`、`npm run build`，實際檢查 dist 及 preview，記錄命令/結果。實機驗收須在指定筆電 Chrome/Edge 執行；未能執行一律 NOT RUN 並寫原因。Mock 不等同實機通過。

## 13. 兩週開發次序與里程碑

| 日 | 交付 |
|---|---|
| 1 | Node/npm、Vite、Webcam、MediaPipe/WASM 最小驗證 |
| 2 | Worker、同步影格、透明 Three.js、雙頁 BroadcastChannel |
| 3 | 手勢 FSM、Raycast、snap、共用 Node/Edge/Command |
| 4–5 | Fixed/Dynamic Array、Stack、Queue、多容器索引 |
| 6 | 三種 Linked List、指標合法性 |
| 7–8 | General/Binary Tree、BST |
| 9 | Undirected/Directed Graph、Node/Edge marks |
| 10 | 手動 DFS/BFS、輔助 Stack/Queue、visit log |
| 11 | Monitor inspector、adjacency、3D 視角、revision |
| 12 | 影像前處理、追蹤容錯、UI 整合 |
| 13 | 實機測試、研究數據、靜態部署子路徑測試 |
| 14 | 修正、build、README、demo、驗收報告 |

若僅一週，優先共用 renderer/commands、固定平面、簡單材質；不省略十二種結構、雙視窗、索引、吸附、標註、手動 DFS/BFS、合法性。延後 P1 儲存、Undo/Redo、進階動畫與額外實驗。仍不足須回報未達項，不宣稱完整交付。

## 14. 初始化、建置與部署

先在 PowerShell 檢查環境（不覆寫既有專案）：

```powershell
Set-Location -LiteralPath 'D:\Image Processing\Final Project'
node --version
npm --version
# 僅空專案才初始化，已有 package.json 則先檢查
# npm create vite@latest . -- --template vanilla-ts
# npm install three @mediapipe/tasks-vision
# npm install -D @types/three vitest @playwright/test
```

Codex 先驗證 Node 與選定 Vite 版本相容，再固定依賴、提交 package-lock.json；OpenCV.js 使用官方或可驗證來源 build，記錄版本、授權、雜湊、API 實測結果。提供模型與 WASM 同源資源及來源說明，勿依賴 latest CDN。建立 scripts：dev、typecheck、test、test:e2e、build、preview；使用 `npm ci` 重建依賴。

```powershell
npm ci
npm run dev
# 打開 localhost 開發頁，允許 Webcam，實體點擊 Open Monitor
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run preview
```

### 14.1 靜態網站交付

- Vite 多入口輸出 `dist/index.html`、`dist/monitor.html` 與資產；不使用只能在 dev server 工作的 API。不可直接以 file:// 開啟作為正式驗收。
- GitHub Pages 為推薦正式交付方式。repo 名稱未提供：root/custom domain base `/`，project site base `/<repo>/`；也可採經實測的相對 base。所有 URL（模型、WASM、worker、monitor、CSS）需驗證。提供 GitHub Actions workflow：checkout、setup-node（匹配 lockfile）、npm ci、typecheck/test/build、upload-pages-artifact(dist)、deploy-pages；Pages Source 設 GitHub Actions，權限最小化。不得在未授權時建立或推送 repository。
- localhost 與 HTTPS 才是攝影機安全環境；手機/其他電腦以普通 LAN HTTP 開啟通常不能取得相機，非本專題主要驗收平台。正式網址需使用 HTTPS、使用者允許權限；不承諾所有瀏覽器/手機可用。
- 雙視窗同 origin（scheme/host/port），由 AR 主頁實體點擊開啟。GitHub Pages 子路徑相同 origin 但其他 repo 也可能共享 origin，因此 channel 需 app/session namespace。

交付：完整 TypeScript/HTML/CSS 原始碼、模型及 WASM、lockfile、dist、README（安裝、啟動、部署、手勢、故障排除）、AGENTS.md、SDD、測試報告、實驗 CSV、操作示例、授權說明。Codex 最終報告列出完成/未完成、實際命令與結果、變更檔案、已知問題。不得把概念圖、mock 或測試資料當實機成果。

## 15. 官方參考與實作注意事項

- MediaPipe Web Hand Landmarker: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js
- MediaPipe Hand Landmarker: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web
- OpenCV.js: https://docs.opencv.org/4.x/d5/d10/tutorial_js_root.html
- Three.js: https://threejs.org/docs/
- getUserMedia: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- BroadcastChannel: https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API
- Window.open: https://developer.mozilla.org/en-US/docs/Web/API/Window/open
- Vite static deployment: https://vite.dev/guide/static-deploy.html
- Vite multi-page: https://vite.dev/guide/build.html#multi-page-app

Node.js 及依賴確切版本由 Codex 實測固定；repo 名稱、RAM、瀏覽器版本尚未提供。工程預設仍可調整。未在指定筆電實際驗證 Webcam、GPU delegate、OpenCV.js build 或效能，所有效能數值皆為目標，不是實測結果。

