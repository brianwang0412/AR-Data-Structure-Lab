# 驗收矩陣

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
