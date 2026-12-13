# 驗收矩陣

## Windows 桌面未簽章測試版（2026-12-13）

| 要求 | 實際驗證 | 結果 |
|---|---|---|
| 保留原網站與十二種結構 | 網頁可獨立 build；Electron 載入實際 ASAR，十二種容器建立、JSON 匯出／匯入與非法匯入 rollback | PASS |
| 單一 AR、獨立唯讀 Monitor | 第二程序退出、主視窗與 Monitor 同步；Monitor 無 bridge，video 權限拒絕 | PASS；真人雙窗操作 NOT RUN |
| 最小化停止相機、還原不重啟 | 實際 Electron 最小化事件／合成相機、CPU/WASM Worker、停止 ACK、還原無新增影格、場景保留 | PASS；真人相機 NOT RUN |
| 依使用者同意取得 video-only | 授權前拒絕、明確拒絕不啟動、同意後實際推論、audio 拒絕 | PASS（授權對話框由測試控制） |
| 沙箱、最小權限、離線封裝 | renderer 無 Node；context isolation／sandbox；私有路徑與外連拒絕；ASAR 18 資源雜湊／fuses | PASS |
| 封裝後 EXE 能啟動 | 實際正式安全開關 EXE 顯示 `app://lab/index.html`、AR 標題與相機未啟動狀態；重啟回到同一視窗 | PASS；未實際安裝 |
| NSIS 自選位置 | 八種精確路徑（含新目錄、中文／空白、既有檔案、非空、根目錄、網路、過長、junction）＋禁止靜默安裝／缺少驗證目的地；登錄、sentinel、目的地不變 | PASS，最終包 10/10 只讀檢查 |
| 成功安裝／解除安裝 | 不在開發電腦更動登錄／捷徑；靜態檢查清單式刪除、目錄連結檢查與 unknown file 保留 | NOT RUN（實際安裝／卸載） |
| 正式簽章、真人功能／效能 | 本版明確為未簽章測試版；不把合成相機或瀏覽器 mock 當真人驗收 | NOT RUN |

證據：desktop-runtime-tests.json、desktop-native-launch.json、desktop-package-audit.json、desktop-installer-tests.json。網頁／桌面 typecheck、84 unit、**單輪完整 112/112 e2e（Chrome 56＋Edge 56）**、最終 build 與兩項標準 preview PASS。簽章狀態 NotSigned，與使用者授權的測試版一致。下列各節保留歷史結果，不代表本輪仍有 e2e 失敗。

## Array 索引清單、標題選取與 Select/Edit（最新）

| 要求 | 驗證 | 真人 |
|---|---|---|
| Array 清單名稱與目前索引一致 | Fixed／Dynamic：重複值、交換、插入、刪除補位、空洞、Undo；unit 及 Chrome／Edge PASS | NOT RUN |
| 標題可選取整個容器 | 1280×720 框體側邊、960×540 文字中央／邊緣、裁切標題；兩瀏覽器明確 MOCK PASS，持續指向不讀取標題 DOM 尺寸 | NOT RUN |
| 單一 Select/Edit | 預設／按鈕合併、容器只選取；節點／邊／格位及 Stack／Queue 摘要編輯 PASS | NOT RUN |
| 保留正常操作 | 節點實際圖形優先、標題文字不被格位容錯攔截、UI 遮擋、原握拳位移核心雜湊相同；完整 111/112，token 測試調整後 2/2 補測 PASS | NOT RUN |

本輪 typecheck、81 unit、build、標準 preview 與 8 項資源雜湊 PASS。112 個案例 ID 的最近通過證據合併於 array-selection-validation.json；**不是單輪 112 全綠**，原失敗與 token 由 5ms 改 100ms 合成推論的測試調整詳見 TEST-REPORT.md。產品程式於全套與補測間未變；真實相機與效能仍 NOT RUN。

## 2026-12-12 手部監測資料保留上限

| 要求 | 自動化驗證 | 真人 |
|---|---|---|
| 遺失的編號不累積 | 有效結果只含目前 hand-N；零手清空；停止／重啟清空 | NOT RUN |
| 長時間資料大小有界 | 18,000 次模擬更新 PASS；Chrome／Edge 各 135 秒＋Monitor PASS，最多兩筆手部資料 | NOT RUN |
| 保留正常物件操作 | 捏合、握拳位移與提交、Delete、資料結構命令維持原邏輯；78 unit、102 e2e、標準 preview PASS；握拳核心 SHA256 相同 | 本輪修正後重測 NOT RUN |
| 真實相機卡頓改善 | 合成長測仍有 render FPS 下降；不可宣稱整體卡頓已解決。真人推論、溫度、記憶體與 FPS 尚未量測 | NOT RUN |

## 2026-12-12 主選單常駐（最新）

| 要求 | 驗證範圍 | 真人 |
|---|---|---|
| 僅明確關閉 | 手背一秒、可信滑鼠、F2；停留關閉入口、程式 click、外側捏合、Esc 不關閉 | NOT RUN |
| 工具不收合 | 停留／滑鼠選模式保持開啟；教學與一般操作沿用原命令 | NOT RUN |
| 外側操作 | Array 編輯與摘要、Mark、Create、握拳預覽／放置、Resize | NOT RUN |
| UI 遮擋與原子性 | 覆蓋格位不能 Create、抓取移入 UI 回復、單手在 UI 不 Resize、表單草稿保留 | NOT RUN |
| 拖曳手感保留 | 調整資格與交界，原位移／放下核心 SHA256 一致；完整回歸 | 實機重測 NOT RUN |

最終自動化與標準 preview 結果見 TEST-REPORT.md 最新節；合成姿勢不代表真人驗收。

本輪 PASS：typecheck、76 項 unit、98 項完整 e2e（Chrome 49 + Edge 49）、build、標準 preview、8 項資源 SHA256 與 diff。握拳位移／提交核心內容不變；啟用及 UI 邊界依新要求調整，未宣稱舊整段雜湊不變。真人欄仍 NOT RUN。

## 2026-12-12 主選單全部控制項（最新）

| 要求 | 驗證範圍 | 真人 |
|---|---|---|
| 下拉與選項停留 | 分類／種類連動、同值不重設、取消與停用項、方向鍵、原捏合、無關閉後點穿 | NOT RUN |
| 輸入與 checkbox | 文字／數字聚焦但不改值、鍵盤前進、標籤命中、checkbox 僅切換一次 | NOT RUN |
| 表單原子性 | 選項 Esc 不取消表單、依所選值新增欄位、摘要前不提交、確認後真實值正確 | NOT RUN |
| 其他原生控制 | summary 單次展開／收合、受阻連結鍵盤備援、file 先聚焦且僅 Enter 發出 chooser 事件 | 實體 OS 選檔視窗 NOT RUN |
| 原操作保留 | 原手勢／鍵盤／滑鼠與全部資料結構回歸；握拳區段雜湊不變 | 實機重測 NOT RUN |

最終命令與標準 preview 結果見 TEST-REPORT.md 最新節，合成手勢不代表真人驗收。

本輪 PASS：typecheck、76 項 unit、90 項完整 e2e（Chrome 45 + Edge 45）、build、標準 preview、8 項資源 SHA256 與 diff。真人手勢、實體 OS 選檔視窗及效能仍 NOT RUN；沒有以手勢偽造可信檔案視窗啟動。

## 2026-12-12 選單區塊順序（最新）

| 要求 | 驗證範圍 | 真人 |
|---|---|---|
| 維持單欄，上方優先放操作 | 容器 → 手勢工具 → 物件操作 → 容器清單 → 輸入與確認；標準 preview 實際 DOM 順序與畫面 | 手勢 NOT RUN |
| 設定置底 | 最後兩個 panel 為追蹤／濾波、場景；原控制項保留 | NOT RUN |
| 既有功能保留 | 現有原生鍵盤／滑鼠與合成手勢全套回歸、表單及摘要、返回選單；握拳區段雜湊相同 | 實機重測 NOT RUN |

最終結果見 TEST-REPORT.md 最新節。

本輪 PASS：76 項 unit、Chrome 38 + Edge 38 全套 e2e、typecheck、build、標準 preview 的實際八區塊順序與摘要 Tab 到 Undo、8 項資源雜湊及 diff；初次 Tab 問題與修正證據保留於 TEST-REPORT.md。

## 2026-12-12 預設範例返回選單（最新）

| 要求 | 驗證 | 真人 |
|---|---|---|
| 按一次返回即取消整份範例預覽 | 原生瀏覽器返回按鈕與 Esc；暫時收合／展開選單後亦成立；恢復選單與焦點 | 手勢觸發 NOT RUN |
| 不提交、不破壞既有資料 | 既有容器數／inspector 不變，範例圖像清除 | NOT RUN |
| 自訂與範例修改保留 | 自訂返回一欄、輸入保留；明確編輯範例入口、BinaryTree 連接埠非法輸入／確認測試 | NOT RUN |

最終自動化結果見 TEST-REPORT.md 最新節，不將原生鍵盤／滑鼠測試當成真人手勢。

本輪 PASS：76 項 unit、Chrome 38 + Edge 38 全套 e2e、typecheck、build、標準 Vite.preview 的返回按鈕與 Esc、8 項資源雜湊與 diff 檢查。真人手勢返回仍 NOT RUN。

## 2026-12-12 食指停留選取（最新）

| 要求 | 自動驗證範圍 | 真人 |
|---|---|---|
| 所有選單按鈕滿 1 秒觸發 | 999／1000ms 邊界 unit；建立、切換工具、表單下一步與確認、刪除確認 e2e | NOT RUN |
| 移開取消及單次觸發 | 原區域防連按、相同位置換頁、停用按鈕 unit／e2e | NOT RUN |
| 雙手單一控制 | 先進入者控制、同時進入固定排序、換按鈕保持控制、交接重新計時 unit／e2e | NOT RUN |
| 安全取消 | 追蹤失去／無效／歧義／逾期、捲動／內容改變及捏合優先；unit／e2e | NOT RUN |
| 保留既有操作 | 原捏合、Array／節點／邊編輯、Resize、手動教學及握拳拖曳回歸；握拳區段 SHA256 不變 | 新停留與原操作交互尚未實機重測 |

最終命令結果以 TEST-REPORT.md 最新節為準，合成影格不代表真人辨識／效能通過。

本輪 PASS：最終 76 項 unit、完整 Chrome 37 + Edge 37 e2e；追加有效追蹤移開保護後停留模組各 7 項複測、typecheck、build、標準 preview、8 項資源雜湊與 diff。完整回歸及追加防護後的測試順序見 TEST-REPORT.md，真人欄仍 NOT RUN。

## 2026-12-10 Select 直接編輯節點／邊（最新）

| 要求 | 驗證範圍 | 真人 |
|---|---|---|
| Linked List／Tree／Graph 節點與邊直接編輯 | 八種結構合成手勢 e2e；節點值／Label／備註、邊 Label／備註；摘要前不提交、確認後 ID 保留 | NOT RUN |
| 精確鎖定 | 結構與節點／邊 ID 單元測試；跨節點放開取消、追蹤遺失後恢復 e2e | NOT RUN |
| 原流程保留 | 既有 Array、相機、選單、教學與拖曳全套回歸；握拳操作區段 SHA256 不變 | 使用者先前回報握拳成功；本輪未重測 |
| 正式預覽 | 標準 Vite.preview 原生滑鼠操作節點及邊、兩階段確認、無 pageerror；direct-object-edit-smoke.json | 不代表真人捏合 |

本輪最終命令結果以 TEST-REPORT.md 最新節及 checks.json 為準；下方保留前輪驗收紀錄。

本輪自動化 PASS：65 項單元測試、Chrome／Edge 各 30 項 e2e、typecheck、build、標準 preview 與 8 項資源雜湊；本輪真人新手勢仍 NOT RUN。

## 2026-12-10 新增操作與外觀

| 要求 | 自動驗證範圍 | 真人 |
|---|---|---|
| Ctrl＋Alt＋C／X | 表單中啟停、軌道停止、草稿保留、忽略 repeat、舊請求遲到不停止新相機 | NOT RUN |
| Array 格位直接捏合 | 空格新增、已占用格修改、摘要前不提交、ID 保留、移出格位／追蹤遺失取消 | NOT RUN |
| Dynamic 不跳格 | 拒絕未使用容量跳格、只在 size 追加；原子合法性單元測試 | NOT RUN |
| 2D 圖像 | 全部圖元 z=0、矩形輪廓無斜線；共用 renderer 與實際畫面檢查 | NOT RUN |

最新實際測試結果以 TEST-REPORT.md 為準；不以合成相機或測試資料當成真人結果。

本輪自動化 PASS：63 項單元測試、Chrome／Edge 各 21 項 e2e、build／標準 preview／資源雜湊；真人欄位仍 NOT RUN。

骨架與捏合後續修正：檢查 skeleton 圖層高於選單、pointer-events=none；重現 UI 捕捉逾時後卡在 Suspended，修正後要求重新張手可恢復選取，`PINCH → unknown` 有效釋放須觸發一次。握拳移動程式區段雜湊保持一致。真人捏合重測仍 NOT RUN；使用者回報握拳拖曳已成功，與自動驗收分開記錄。

滑鼠備援變更：使用者允許手勢失敗時以滑鼠點擊；本輪移除隱藏游標的 CSS。自動化樣式與點擊檢查結果見 TEST-REPORT.md 最新補充；真人手勢選取失敗尚未修正或宣稱解決。

依 SDD §12。AUTO PASS 只表示下列自動化範圍通過，**不等於整項 SDD 實機通過**。尚無任何真人／指定筆電驗收證據；最終驗收未結案。

| ID | 必要驗收 | 自動化結果與限制 | 真人／指定筆電 |
|---|---|---|---|
|T01|同 frame、雙手交叉、resize/DPR|PARTIAL：鏡像/letterbox/NDC/ID 歧義 unit；mock 同影格管線|NOT RUN|
|T02|遺失、中斷、安全取消與重連|AUTO PASS（測試範圍）：stale FSM、mock hand loss、真實 CPU fallback、斷線 snapshot|NOT RUN|
|T03|兩個獨立 OS 視窗、唯讀同 revision|PARTIAL：雙 page snapshot、唯讀無 camera、session 隔離；不是 OS 視窗|NOT RUN|
|T04|多 Array、row/index、雙手 resize、snap|PARTIAL：穩定 ID/row 與容量 invariant、mock resize/token snap；三陣列真人操作待驗|NOT RUN|
|T05|Fixed reallocation、拒絕資料損失、shift|AUTO PASS：domain 配置/copy/越界/occupied/插刪/ID|NOT RUN|
|T06|Dynamic 倍增、size/capacity、連續索引|AUTO PASS：domain append/insert/remove/replace/swap|NOT RUN|
|T07|三 List 空/單/多節點、head/tail/next/prev|AUTO PASS：domain 指標、staging、重排、bounded circular、穩定邊 ID|NOT RUN|
|T08|Stack LIFO、Top、空/滿|AUTO PASS：10/20/30 → 30/20/10、Underflow/Overflow、中間取出拒絕|NOT RUN|
|T09|Queue FIFO、wrap、Front/Rear|AUTO PASS：環形 backing/head/count、wrap、Underflow/Overflow|NOT RUN|
|T10|General Tree reparent/cycle/子樹|AUTO PASS：domain 原子 reparent、拒絕 cycle、刪子樹、分離保留內部邊|NOT RUN|
|T11|Binary 明確 L/R、占用 port|AUTO PASS：domain L/R 與第三 child 拒絕|NOT RUN|
|T12|BST successor、unique key、祖先界|AUTO PASS：指定七 key、隨機插刪、保持 identity 改 key、staging 手動合法連邊|NOT RUN|
|T13|Undirected 重邊/對稱矩陣/incident cleanup|AUTO PASS：domain canonical pair、adjacency、刪點清邊|NOT RUN|
|T14|Directed 反向邊共存/reverse/cycle|AUTO PASS：domain ordered pair、reverse 衝突、允許 cycle|NOT RUN|
|T15|Node/Edge 獨立 marks/編輯/移動後線更新|PARTIAL：domain marks/identity、renderer 更新路徑；視覺端點需真人檢查|NOT RUN|
|T16|手動 DFS/Stack/Backtrack|AUTO PASS：逐筆明確命令、首次 Visit 順序、LIFO、無自動播放|NOT RUN|
|T17|手動 BFS/Queue/方向提示|AUTO PASS（domain 範圍）：逐筆命令、FIFO、方向判斷；真人講解待驗|NOT RUN|
|T18|Reset Teaching / Clear Marks 分離|AUTO PASS：保留拓撲、一般 marks 與教學分離|NOT RUN|
|T19|非法/重複命令、焦點、快速捏合|AUTO PASS（測試範圍）：原子回滾、3-frame hysteresis、有效 release 單次提交、失焦取消程式路徑|NOT RUN|
|T20|HTTPS 靜態網站真人 Webcam demo|NOT RUN：僅 localhost 靜態 build；沒有發布網站|NOT RUN|
|T21|子路徑 model/WASM/worker/monitor|AUTO PASS：Chrome/Edge `/ar-lab/`，真實 module worker/CPU model/OpenCV、本地資源|NOT RUN（正式 HTTPS）|
|T22|拒權/popup/reload/多 session|AUTO PASS（mock 與雙 page）：拒權提示、popup fallback、新 session、stale/隔離|NOT RUN（實體權限 UI）|
|T23|HTML 安全、無影像網路上傳|AUTO PASS（測試範圍）：payload textContent、mock camera 時只有同源 GET；原始碼無影像 upload|NOT RUN（真人長時監測）|
|T24|None/Gamma/CLAHE、記憶體|PARTIAL：真實 CV/CPU worker 36 張合成影格，三模式與末八張 heap 穩定；非長時間真人|NOT RUN|

證據：TEST-REPORT.md、checks.json、e2e-results.json、vision-runtime.json、server-smoke.json。手動步驟：MANUAL-CHECKLIST.md、DEMO.md。所有研究 CSV 目前只有欄位，不能當成實測成果。

## 2026-12-09 新互動驗收矩陣

原 T01–T24 的真人結果維持 NOT RUN；本輪自動化的最終結果見 TEST-REPORT.md，不以合成手勢取代真人驗收。

本輪以下 R01–R08 自動化均通過：63 項單元測試、Chrome／Edge 各 21 項瀏覽器測試，以及標準 Vite preview、資源雜湊檢查。R04 的兩手仲裁真人品質與所有實機欄位仍未驗證。

| ID | 要求與自動化證據 | 真人 Chrome / Edge |
|---|---|---|
| R01 | FrameFreshness 單元測試：100ms 推論延遲不重複計入抵達後等待；使用者確認自適應 150～300ms；舊結果／長間隔仍拒絕 | NOT RUN |
| R02 | PoseHold 每手獨立一秒、999ms 不觸發／1000ms 觸發、姿勢中斷重置、只觸發一次；幾何判別雙手掌心／手背／拳頭 | NOT RUN |
| R03 | 瀏覽器合成 landmarks：一秒開關、選單覆蓋場景／骨架覆蓋選單且點擊穿透、寬度 ≤1/3，輸入中範圍外捏合收合並保留草稿 | NOT RUN |
| R04 | 瀏覽器合成 landmarks：整體移動 preview 不改 Store、張手提交、失去追蹤回復 | NOT RUN |
| R05 | 十二種類型完整草稿／合法性單元測試；拒絕 cycle、占用 port、重複 key／邊，原子提交與 Undo | NOT RUN |
| R06 | 僅鍵盤建立流程：非法容量停留、IME Enter、焦點前進、草稿恢復、獨立確認、空格／空字串 | NOT RUN |
| R07 | 預設 BinaryTree 範例可修改預覽、L/R 即時拒絕占用、不啟動教學；原連接／token／Resize 回歸 | NOT RUN |
| R08 | 模擬 100ms inference 的 Resize 預覽及遺失不提交；typecheck / test / e2e / build / preview | NOT RUN |

工程預設見 INTERACTION-UPDATE.md；真人角度容忍度、左右 handedness、兩手同時持有仲裁與無滑鼠完整教學，須依 MANUAL-CHECKLIST.md 實測。
