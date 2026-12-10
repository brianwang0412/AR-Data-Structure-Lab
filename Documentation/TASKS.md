# 開發任務清單

- [x] 2026-12-10：方案 2 相機快捷鍵、表單內停止／恢復及舊請求隔離。
- [x] Array 直接格位捏合編輯、摘要確認、ID 保留及 Dynamic 防跳格。
- [x] 共用平面矩形／圓形／箭頭，保留命中、連線、Monitor 與握拳移動。
- [x] 本輪最終 typecheck / test（63）/ test:e2e（Chrome 21 + Edge 21）/ build / preview；結果見 TEST-REPORT.md 最新補充。

- [x] 2026-12-10：掌心開選單／手背關選單改為 1 秒，UI 秒數共用 MENU_HOLD_MS；加入 999ms 不觸發、1000ms 觸發的邊界驗證。最新檢查結果見 TEST-REPORT.md。

- [x] 骨架顯示在選單上方且不擋點擊；UI 捏合逾時取消後可重新鎖定，新增鎖定／觸發／取消提示。握拳移動區段未修改；自動化驗證見 TEST-REPORT.md 最新補充。

- [x] 滑鼠備援：依使用者要求移除 AR 主頁 `cursor: none`，恢復游標與原有按鈕點擊；保留手勢操作。驗證結果見 TEST-REPORT.md 最新補充。

依 SDD §13 次序。M01–M16 勾選僅指程式、文件與自動化範圍已交付；不能代表真人實機通過。M17/M18 尚未完成，完整 SDD 驗收尚未結案。證據見 TEST-REPORT.md。

- [x] M01 環境、版本、lockfile、本地模型/WASM/授權
- [x] M02 相機生命週期、雙手推論、worker、同影格背景、fallback
- [x] M03 透明 Three.js、座標、雙視窗 session/snapshot 協定
- [x] M04 濾波、正規化捏合遲滯、FSM、安全取消、UI 優先、snap
- [x] M05 共用原子命令、獨立 ID、多容器、節點/邊標註及限制
- [x] M06 Fixed/Dynamic Array、reallocation、shift、token、雙手 resize
- [x] M07 Stack LIFO / Queue circular buffer、容量/錯誤
- [x] M08 Singly/Doubly/Circular List 指標/重排/staging
- [x] M09 General/Binary Tree staging、port、reparent、subtree、layout
- [x] M10 BST 整數唯一 key、祖先界、successor 刪除、原子改 key
- [x] M11 Graph 方向/反向邊、adjacency、標記、線段命中
- [x] M12 手動 DFS/BFS、Stack/Queue、明確 Visit、狀態分離
- [x] M13 Monitor 視角、唯讀 inspector、指標/矩陣/metrics/log
- [x] M14 Gamma/CLAHE、容錯、記憶體與效能量測工具
- [x] M15 P1 JSON 原子匯入/匯出與 Undo/Redo
- [x] M16 Vitest / Playwright、子路徑 build/preview、授權/README/部署
- [ ] M17 指定筆電 Chrome/Edge 真實 Webcam、兩 OS 視窗、T01–T24 實機
- [ ] M18 研究條件、CSV、實測報告（禁止填入推測數字）

## 2026-12-09 使用者確認的互動改版

- [x] R01 區分擷取延遲與結果抵達新鮮度；保留遺失不提交
- [x] R02 幾何掌心／手背／拳頭、每手獨立一秒計時與重新武裝（2026-12-10 調整）
- [x] R03 左側 1/3 選單覆蓋場景、骨架顯示在選單之上；展開動畫、範圍外捏合只關閉
- [x] R04 單手握拳持有整個容器，張手放置、preview/rollback
- [x] R05 四類十二種結構、空／範例／自訂逐欄表單與完整拓撲驗證
- [x] R06 Enter 引導、IME 保護、摘要獨立確認、記憶體草稿恢復
- [x] R07 操作與教學整合、保留既有模式、目標高亮與鍵盤入口
- [x] R08 最終 typecheck / test（63）/ test:e2e（Chrome 21 + Edge 21）/ build / preview 與回歸修正
- [ ] R09 指定筆電真人新手勢與無滑鼠操作驗收（NOT RUN）

已確認決策與工程預設詳見 INTERACTION-UPDATE.md。功能發想.docx 為討論來源，本次不改寫原討論文件。

