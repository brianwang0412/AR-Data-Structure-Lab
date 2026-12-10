# 測試與交付報告

## 2026-12-10 相機快捷鍵、Array 格位編輯及 2D 圖像（最新）

完成使用者採用的方案 2：Ctrl＋Alt＋C 啟動相機、Ctrl＋Alt＋X 停止，與原按鈕共用處理；避免重複啟動，停止後舊請求的遲到結果不會停止新相機。表單內可使用並保留草稿，組字／repeat 事件保持安全處理。

FixedArray／DynamicArray 在 Select 或 Edit 模式，可對指定索引格捏合、同格放開進入自動聚焦的內容輸入。依使用者確認，Enter 顯示摘要，再 Enter 套用。既有 Node ID、標籤、備註及點亮不被替換；Fixed 空格可新增，Dynamic 只允許在 size 索引追加。移出格位或追蹤遺失不開啟／套用錯格；格位捕捉逾時後可重新張手，不留 Suspended 死鎖。Move／Resize 等明確模式維持原用途。

物件改為共用 z=0 圓、矩形、三角箭頭及無斜線輪廓；AR／Monitor 的圖像面向鏡頭，不顯示立體體積。Array 值顯示格內、索引在下；原標籤與備註保留在 inspector。XYZ DTO、連線、全部十二種結構、手動教學及監控視角仍保留。這是使用者後續要求的外觀變更，不是刪減結構功能。

| 實際命令／檢查 | 結果 |
|---|---|
| `npm run typecheck` | PASS，exit 0 |
| `npm run test` | PASS，63 tests / 6 files；新增平面幾何／無叉線、格位 ID 與標記保留、Dynamic 防跳格 |
| `npm run test:e2e` | PASS，42 tests：Chrome 21 + Edge 21；0 skipped / unexpected |
| `npm run build` | PASS；測試後再建置，排除 test-support |
| `node scripts/check-assets.mjs` | PASS，8 項 public / dist SHA256 一致 |
| 標準 Vite.preview | PASS；真實 DOM 點擊格位開編輯、摘要前 size=0／確認後 size=1、第 1 格為 42、編輯觸發提示正確、值／索引不重疊、Monitor 同步兩容器且無 video、無 pageerror |

證據：checks.json、e2e-results.json、shortcuts-flat-cells-smoke.json。已檢查 flat-shapes-preview.png／flat-monitor-preview.png，兩圖由原生 UI 建立 DirectedGraph 範例與空 Array 後實際修改產生，沒有相機或自動走訪；flat-array-mock.png 明確標示 MOCK，僅為合成手勢流程測試。

新增 e2e 亦確認：相機快捷鍵在輸入表單內有效、停止 tracks、草稿保留、忽略 repeat、舊權限請求拒絕不干擾新相機；Array 捏合精確選格、摘要前不改值、既有 ID 不變、移出格位／遺失／延遲取消且可恢復。實體權限、真實裝置快捷鍵與真人新格位編輯／效能仍 **NOT RUN**。

握拳移動操作區段修改前後 SHA256 一致：`06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0`；新 2D renderer 下的既有合成拖曳回歸通過，未冒充真人重測。未更換套件、模型或 WASM，未 push／發布。共用 Three.js chunk 約 567kB 的建置提示仍存在，未宣稱指定筆電效能已達標。

## 2026-12-10 選單手勢改為一秒（最新）

使用者回報預設預覽按鈕已可按下，另要求掌心開選單／手背關選單由兩秒縮短為一秒。以 MENU_HOLD_MS=1000 共用計時及倒數文字，更新現行操作文件；握拳拖曳區段 SHA256 仍為 `06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0`。

實際結果：typecheck PASS、60 項單元測試 PASS（掌心與手背均驗證 999ms 不觸發、1000ms 觸發、保持姿勢不重複及中斷重置）、32 項 e2e（Chrome 16 + Edge 16）PASS、build PASS、8 項資源 SHA256 PASS。標準 Vite.preview 實際顯示「掌心朝前 1 秒開選單」，無 pageerror，證據見 one-second-menu-smoke.json。測試後已再次 build 排除 test-support。

附圖「影格間隔過長，請張手重新武裝」來自同一手的影格時間間隔檢查：超過目前自適應容許值時，停止當次未確認操作、要求分開食指與拇指後重試。本輪未修改這項安全門檻。新的一秒真人掌心／手背操作仍為 NOT RUN；使用者回報與自動化合成手勢證據分開記錄。

## 骨架圖層與 UI 捏合恢復修正（最新）

使用者要求骨架顯示在選單上方，並回報所有按鈕捏合無反應、握拳拖曳則已成功。本輪將 skeleton 提至 z-index 120（選單 100），維持 pointer-events:none；新增右下角 UI 捏合「已鎖定／已觸發／已取消」提示與 Monitor 內最近 20 筆 UI 診斷。灰色停用按鈕不執行，選單空白區不假裝可點。

已重現一條失敗路徑：UI 捕捉逾時進入 Suspended 後，若影格先恢復，舊選取未清除，之後的捏合無法重新觸發。新增回歸案例在修改前確實失敗（捏合放開後容器數仍 0）。現在 UI 逾時立即安全取消捕捉、要求張手重試；有效釋放更新 UI 新鮮度，拒絕的 UI 釋放也會清除捕捉，不能卡住後續操作。場景命令與握拳移動流程不改。

最新實際結果：typecheck PASS、60 項單元測試 PASS、32 項 e2e（Chrome 16 + Edge 16）PASS、build PASS、8 項本地資源 SHA256 PASS。新案例檢查逾時不提交、恢復重新鎖定、`PINCH → unknown` 有效放開觸發一次，以及骨架在上層仍能命中下方按鈕。skeleton-menu-mock.png 是明確合成 landmarks 的視覺證據，不是實機照片。

標準 Vite.preview 另實際操作：建立一個 8 格空 Array、Rename、Set 第 0 格為 42、縮容量至 4 且保留資料、Mark / Unmark 節點；全部成功且無 pageerror。證據見 ui-pinch-container-smoke.json。容器確認與修改步驟見 CONTAINER-OPERATIONS.md。測試後再 build 排除 test-support。

保護握拳拖曳區段：修改前後 SHA256 均為 `06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0`。使用者回報的真人拖曳成功記為 USER REPORTED PASS，未假稱本輪代替使用者重測。**真人捏合在此修正後仍為 NOT RUN，尚不能保證這是所有現場失敗的唯一原因。**

## 滑鼠游標備援（後續修改）

依使用者要求移除 src/styles/main.css 中 AR 主頁及 button/input/select 的 `cursor: none`。保留既有滑鼠 click 與手勢邏輯，更新 dist。

實際驗證：typecheck PASS、60 項單元測試 PASS、Chrome／Edge 共 30 項 e2e PASS、build PASS、8 項資源 SHA256 PASS。另以標準 Vite.preview 檢查，場景 cursor=auto、按鈕=pointer、輸入框=text；透過滑鼠開啟選單、點「建立空容器」後實際出現一個容器，無 pageerror。證據：mouse-fallback-smoke.json、checks.json、e2e-results.json。測試後再建置，排除 test-support。

使用者回報的真人捏合選取失敗尚未解決；本次只恢復滑鼠備援，不將合成手勢測試通過視為該問題已修復。

## 2026-12-09 互動改版交付

結論：**已完成本輪確認的程式修改與自動化驗證；真人新手勢、指定筆電效能及兩個實體 OS 視窗仍為 NOT RUN。** 原 SDD 的全部實機驗收不能宣稱已通過。

| 實際執行 | 最新結果 | 證據與範圍 |
|---|---|---|
| `npm run typecheck` | PASS，exit 0 | strict TypeScript |
| `npm run test` | PASS，60 tests / 5 files | 原 53 項回歸，加幾何姿勢、每手兩秒、結果新鮮度、自適應 150～300ms、十二種完整草稿與原子確認 |
| `npm run test:e2e` | PASS，30 tests：Chrome 15 + Edge 15 | 原有模型／CV／worker／同步／安全測試；新增選單開關、草稿、握拳整體 preview／放置／遺失回復、100ms 模擬推論 Resize、僅鍵盤與 IME、可修改的 BinaryTree 範例 |
| `npm run build` | PASS，exit 0 | 測試後再次建置，`dist/test-support` 已排除 |
| `node scripts/check-assets.mjs` | PASS | 8 項本地資源的 public / dist SHA256 一致 |
| 標準 `npm run preview -- --port 4185 --strictPort` | PASS | Chrome 158.0.8127.108 真正開啟主頁與 Monitor；兩個 WebGL canvas、Monitor 無 video、同步成功，模型／WASM／CV／授權清單 HTTP 200，無 pageerror |

最新完整命令輸出見 checks.json；瀏覽器原始結果見 e2e-results.json（30 expected、0 skipped、0 unexpected）。標準 preview 證據見 interaction-preview.json / interaction-preview.png，該截圖**未啟動相機**；guided-form-screenshot.png 是鍵盤建立的測試資料預覽，mock-ar-screenshot.png 明確標示合成影像，皆非真人成果。

本輪修正過的失敗包含：退化 landmarks 被誤認拳頭而擋住捏合、重建標籤在下一個 rAF 前位置未設定造成命中錯位、類型選單切到隱藏分類，以及固定 150ms 對約 100ms 推論加渲染負載過於敏感。依使用者後續確認，現在以實際處理耗時調整等待期限 150～300ms，Monitor 的 resultTimeoutMs 可查；明確遺失／交叉歧義仍立即取消，不當成放手。超過 500ms 的過舊結果仍拒絕。

合成手勢測試在軟體渲染安全取消時允許最多三次明確重新張手武裝；重試前確認未誤提交，不跳過最終預覽／提交／回復斷言。這種測試不能用來宣稱真人辨識成功率或延遲。最後兩輪完整自動化均為 30/30 通過；最後一輪已包含分類選項回歸。Three.js 共用 chunk 約 546kB 的建置提示仍存在，並非建置錯誤。

交付行為與工程預設見 INTERACTION-UPDATE.md。主要變更為 src/vision/gestures.ts、interaction/fsm.ts、ui/creationForm.ts、ui/actionForm.ts、ar/main.ts、rendering/scene.ts、commands/dispatcher.ts、styles/main.css，以及相關測試、README、任務與驗收文件、dist。沒有更換依賴／模型／WASM，未修改啟動／停止器與功能發想.docx，未建立遠端、push 或發布。

尚未實測：真實左右手與掌心／手背方向校對、角度與距離容忍度、兩手同時握拳的真人仲裁、完整無滑鼠教學、720p 更新率／p95／長時記憶體、實體兩視窗、正式 HTTPS、研究 CSV。全部維持 **NOT RUN**，依 MANUAL-CHECKLIST.md 現場完成。

## 原始 2026-12-03 報告（歷史紀錄）

以下保留首次交付的日期與數量；最新狀態以上節及最新 JSON 證據為準。

日期：2026-12-03（Asia/Taipei）。結論：**程式與自動化驗證已交付；SDD 全部必要實機驗收尚未完成，不能宣稱完整驗收通過。**

## 環境確認

- 工作根目錄：`D:\Image Processing\Final Project`，初始化前只有 SDD.md。
- Node 24.22.3、專案內 npm 11.6.2；未安裝全域工具、未更動其他專案。原環境沒有 npm，以專案內工具補足。
- 已發現並執行 Chrome 158.0.8127.107、Edge 158.0.4370.45 的 headless 自動化。
- 指定 i7 / RTX / Iris Xe 的實機表現、RAM、真人 Webcam 權限與手部左右標籤：**NOT RUN**。沒有推測硬體使用或宣稱 GPU delegate。

## 工具與相依套件相容性

- 固定 Vite 7.3.8、TypeScript 5.9.3、Three 0.180.0、MediaPipe 0.10.22-rc.20250304、Vitest 4.1.12、Playwright 1.56.1，附 lockfile。Node 24 符合所選 Vite 要求。
- 首次安裝的開發依賴有已知漏洞，已固定更新至修補版本。實際乾淨重裝 `npm ci --offline --ignore-scripts --cache .tools/npm-cache`：exit 0，59 packages，audit 回報 **0 vulnerabilities**。重裝後實際完成 typecheck、test、build。
- 本地官方模型、同版本 WASM、OpenCV 4.10.0、授權及 SHA256 均已交付。官方 `.task` SHA256：`fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`。
- 實際修正 module worker 的 classic loader 相容性、OpenCV 非標準 thenable 初始化；Chrome/Edge 真實 CPU 模型與 OpenCV 均能執行合成空白影格。
- 實測 OpenCV native CLAHE API 存在；產品使用自寫亮度 CLAHE 與 Gamma，OpenCV RGBA Mat 均 finally delete。自寫算法不宣稱與 native CLAHE 像素完全相同。

## 程式測試

| 實際命令 | 結果 | 範圍 |
|---|---|---|
| `npm run typecheck` | PASS / exit 0 | strict TypeScript，含 Worker / 測試 / 設定 |
| `npm run test` | PASS / exit 0，53 tests / 4 files | 十二種結構、原子回滾、BST 隨機插刪/祖先界、Array copy/shift、List pointers、Queue wrap、手動教學、濾波/座標/FSM/snap、匯入 |
| `npm run build` | PASS / exit 0 | 兩個 HTML、module worker、CSS、同源模型/WASM/OpenCV |
| `npm run test:e2e` | PASS / exit 0，20 tests（Chrome 10 + Edge 10），0 skipped / 0 flaky | 真實模型/Worker/OpenCV、合成相機 fallback、明確 MOCK 手勢、雙頁同步與隔離、安全與拒權/popup、子路徑 |

完整命令、exit code、耗時與 stdout/stderr：`checks.json`。Playwright 原始結果：`e2e-results.json`；實際模型/CV API/短時間 heap 量測：`vision-runtime.json`。`mock-ar-screenshot.png` 明確標示 MOCK，不能當真人 demo。

Worker 以 36 張合成空白影格輪流執行 None/Gamma/CLAHE，確認返回 0 hands、正確 frameId/mode、最後八張 OpenCV heap 大小穩定。這是短時間檢查，**不等於長時間真人記憶體或效能驗收**。

手勢測試實際從合成 captureStream → pipeline → 特徵/濾波/捏合/FSM → UI/scene → domain，檢查 UI 優先、有效 release 只提交一次、lost tracking 取消、雙手 preview 不改 capacity、兩手 release 才改容量、token snap 不提前占用。遇 headless 軟體渲染超過正式 150ms watchdog，先斷言安全取消，再張手重試；沒有放寬產品門檻，也沒有把失敗視為成功。

首次測試抓到並修正：BST key edit 後 Size 不一致、OpenCV thenable 造成循環、module worker importScripts 相容性、UI 與影像 viewport 不一致、匯入 revision 倒退導致 Monitor 不更新、Tree 分離子樹內部拓撲保留、停止/重啟的資源生命週期。最後一次全套測試為 20/20 通過；原始結果可核對。

## 建置與啟動檢查

`npm run dev -- --port 5173 --strictPort` 與 `npm run preview -- --port 4174 --strictPort` 已實際啟動。根路徑 dev/preview 的頁面 smoke 證據見 `server-smoke.json`；子路徑 `/ar-lab/` 的模型/WASM/worker/monitor 已由 Playwright 驗證。`scripts/check-assets.mjs` 核對 public/dist SHA256；最後重新 build 排除 test-support。

建置仍有 Three.js 共用 chunk 大於 500kB 的提示（約 545kB 未壓縮），並非錯誤；尚未以指定筆電驗證初次載入與效能。無遠端 repository、push、發布或 HTTPS 正式站實測。

## 未完成／NOT RUN

1. T01–T24 的真人／指定筆電手勢展示、Webcam 對齊、左右手標籤、交叉與遮擋品質。
2. 同螢幕兩個可各自移動縮放的真正 OS 視窗；自動化雙 page 不代表此項通過。
3. 真實 720p 輸入、AR ≥20FPS、軟體 proxy p95≤150ms、長時間記憶體趨勢；GPU delegate 沒有啟用或實測。
4. HTTPS 正式部署後的真實 Webcam demo、實體權限提示與真實占用/拔除/WebGL loss 復原。
5. 明亮/昏暗/複雜背景、濾波靜態10秒／動態、捏合誤觸、snap 成功率等真人研究；CSV 只有欄位，**沒有填入捏造樣本**。F1 與光學端到端延遲均未量測。

原因：自動化沒有現場真人手勢、手動擺放 OS 視窗與外部量測設備的驗證證據。需依 `MANUAL-CHECKLIST.md`、`DEMO.md` 與 SDD §12 現場逐項完成。IndexedDB 草稿等非必要功能未提供；不得將此報告解讀為 SDD 最終全項通過。

## 交付檔案

原始碼 `src/`、兩個 HTML、Vite/TS/Playwright 設定、固定依賴與 lockfile、`public/models` / `wasm` / `opencv` / `licenses`、`tests/`、`dist/`、AGENTS、README、開發任務與驗收矩陣、架構/操作/實機清單/測試證據、空白研究 CSV、手動觸發的 Pages workflow。主要規則與依賴關係見 ARCHITECTURE.md。
