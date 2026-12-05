# 驗收矩陣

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
