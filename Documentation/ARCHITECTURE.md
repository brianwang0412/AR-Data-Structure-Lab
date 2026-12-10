# 架構與工程決策

## 相機快捷鍵與平面圖像補充（2026-12-10）

相機按鈕與 Ctrl＋Alt＋C／X 共用 startCamera / stopCamera。主頁避免重複啟動，CameraPipeline 的 generation 隔離過期 getUserMedia／worker／fallback 結果，不讓停止後遲到的舊請求影響新相機。只有主頁持有相機，Monitor 不增加權限。

Array 格位在 Select／Edit 擷取並在同格釋放時，以 interaction/arrayCell.ts 規劃值編輯；空格與已占用格分開，Dynamic 禁止跳格。ActionForm 鎖定 command 與 revision、摘要後才提交。格位編輯捕捉與 UI 一樣，逾時立即取消後可重新張手，不留下 Suspended 死鎖；明確 Move／Resize 等模式不被覆蓋。

rendering/glyphs.ts 提供共用 z=0 圓、矩形、三角箭頭及無斜線輪廓。renderer 使用面向鏡頭的平面圖像，保留投影、XYZ DTO、hit/snap 及 Monitor 視角；不新增光源、厚度或立體 wireframe。Array 值置於格內、索引在下，標籤／備註仍保存在 inspector。共用幾何與邊框材質在 renderer dispose 時釋放。

## 執行邊界

AR 主頁唯一持有攝影機與 Store；Monitor 為獨立 HTML、唯讀 Observer。
`core/types.ts` 定義 DTO、場景上限；`domain/model.ts` 統一建立、關係、invariant、布局、adjacency；`commands/dispatcher.ts` 在 clone 上 Validate → Apply → Check → Commit，失敗不動現場。十二種 kind 共用同一命令入口與驗證器，避免十二份容器實作出現不同的交易行為。

`vision/` 將相機、同源模型、亮度前處理、特徵、穩定 ID、濾波分離；`workers/vision.worker.ts` 同步 CPU 推論與 OpenCV RGBA Mat 資源生命週期；`interaction/` 實作捏合 FSM、letterbox 鏡像、操作平面、螢幕距離 snap。
`rendering/scene.ts` 重用球/格/箭頭 geometry 與材質，資料與選取/標記改變才重建視圖；逐幀只更新投影標籤與 render。邊更新時釋放線 geometry/material；停止相機終止 worker，頁面離開 dispose renderer。

2026-12-09 新增 `vision/gestures.ts`：未鏡像幾何姿勢、每手 hold、分離結果抵達與擷取新鮮度。2026-12-10 依使用者要求將掌心／手背 hold 改為一秒，以 `MENU_HOLD_MS=1000` 共用於計時與 UI。`ui/creationForm.ts` 產生十二種結構的逐欄步驟，透過獨立 Store 建立完整草稿，`Store.commitDraft` 檢查 revision 後一次提交與 Undo。`ui/actionForm.ts` 引導既有命令輸入與摘要確認。草稿只在頁面記憶體內，收合保留，不進 JSON。

選單的 DOM 容器攔截整個範圍；選單外捏合在場景命令之前消費。手勢選單開關不依賴輸入焦點，背景操作則在輸入／選單期間停用。握拳持有鎖定單一 hand ID 與 structure ID；renderer 的暫時平移包含格位、節點、邊、箭頭與標籤，沒有逐幀修改 Domain 或重建 Mesh。張手僅提交一次容器位置命令，失去追蹤則回復。

骨架位於選單之上，但 Canvas 保持 pointer-events:none，不攔截 UI 命中。UI 捏合捕捉逾時會立即安全取消，不保留無法恢復的 Suspended 按鈕；場景 FSM 恢復窗及握拳移動邏輯保持原樣。UI 觸發與 Domain 成功分開提示，最近 20 筆 UI 診斷只存在主頁記憶體及本地 Monitor snapshot。

## 結構單一真相

- Array：固定長度 slots，內容為 Node ID。Dynamic 保持 `[0,size)` 連續，手動 copy/shift，倍增至上限。JS 引擎的實體記憶體布局不是本教具保證。
- List：order 是指標來源；next/prev edge 由 rebuildList 產生，未改變的關係沿用 Edge ID。staging 不計 size。
- Stack：order 尾端為 Top。Queue：slots/head/count 真正環形索引，畫面只是線性投影。
- Tree：root 與 directed edges 為 parent/child 真相，二元 port 為 L/R，不依畫面左右。刪除子樹須確認；Disconnect 將整棵子樹原子移至新容器，保留節點與內部 Edge ID。
- BST：整數唯一 key、祖先上下界驗證；自動比較僅負責結構插入，不涉及 DFS/BFS；雙子刪除採 successor。改 key 原子 remove/reinsert，保留 Node ID。staging 可手動接到合法 port。
- Graph：edges 是唯一 adjacency 來源；無向 canonical pair、有向 ordered pair；刪節點清 incident edges；adjacency list/matrix 即時計算。

## 手動教學

教學狀態與 `manualLit` 分離。所有 Visit/Discover/Current/Push/Pop/Enqueue/Dequeue/Backtrack 均來自明確命令；沒有產生下一節點或播放順序的程式。Topology 修改須先 Reset Teaching。提示不自動修正講者的操作。

## 相容性處理

MediaPipe 0.10.22 的 loader 使用 classic `importScripts`，module worker 不支援該呼叫；本專案先 fetch 並 evaluate 已固定、同源的 WASM loader，讓 Tasks 使用已建立的 ModuleFactory。模型、loader、binary 均有來源與 SHA256。Worker 失敗時保留節流主執行緒 fallback。

OpenCV 4.10.0 官方 build 的 `cv.then` 不是標準 Promise；直接 `await cv` 會形成 thenable 循環。採輪詢 Mat runtime 的方式等待初始化。實測該 build 有 CLAHE class；產品仍採共用的自寫亮度通道 tile histogram clipping + redistribution + bilinear interpolation，讓 worker / fallback 使用相同算法，沒有冒充 native CLAHE；Gamma 使用亮度 LUT。兩模式以亮度差加回 RGB，減少偏色；逐幀 Mat 必於 finally delete。沒有 OpenCV runtime 時只允許 Raw 並顯示原因。

## 儲存與同步

JSON schemaVersion=1；大小限制 2MB；匯入驗證所有引用、容量、ID、座標、row、文字及 invariant，成功才原子替換。匯出排除 teaching/selection/session/preview/影像。
BroadcastChannel namespace + crypto session；完整 snapshot 12.5Hz、提交立即同步；snapshotSeq 與 revision 分開，拒絕過期序號/修訂/錯 session。兩秒未收標 STALE 並重請完整資料；重載主頁產生新 session，舊 monitor 須重新配對。資料不跨 origin/profile/device。

## 非必要功能與待實機事項

Undo/Redo 保留最近 30 次；JSON 匯入匯出已提供。IndexedDB 草稿、GPU delegate、SLAM、真實手遮擋不啟用。效能仍依 SDD 是目標；headless SwiftShader 的測試不能代表 RTX 或指定筆電表現。

