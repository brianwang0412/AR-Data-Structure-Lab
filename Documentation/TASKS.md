# 開發任務清單

## Windows 桌面測試安裝包

- [x] 固定 Electron／electron-builder，查核建置依賴漏洞並修補高風險項目。
- [x] 隔離沙箱、受限相機與 IPC、離線協定、單實例與雙視窗；實際 Electron／ASAR 整合測試 PASS。
- [x] 最小化停止相機／預覽、還原不自動啟動、JSON 手動檔案流程；合成裝置、真實 Worker／WASM PASS。
- [x] NSIS 自選空目錄、使用者權限、清單式卸載；最終安裝包八種路徑＋兩項防誤安裝檢查 10/10 PASS。實際卸載仍 NOT RUN。
- [x] 實際打包未簽章 Setup.exe；出貨內容／fuses／SHA256、桌面整合與正式 EXE 顯示 PASS，release/SHA256SUMS.txt 已產生。
- [x] typecheck／84 unit／112 項 Chrome＋Edge 單輪完整回歸／最終 build／兩項標準 preview PASS；原握拳核心雜湊相同。
- [ ] 真人相機、手勢、成功安裝／卸載與正式簽章：NOT RUN（本版不簽章）。


- [x] Array 清單依目前 slots 索引顯示 A1[0] (67)，依格位排序；不改資料 Label／ID。
- [x] 標題命中使用實際平面框體與快取文字範圍；實際節點圖形仍優先，標題文字高於格位容錯區，保留選單遮擋；補小視窗與裁切案例。
- [x] 使用者授權合併 Select／Edit 為 Select/Edit；標題只選容器，格位／節點／邊開編輯；保留 Stack／Queue 原 Edit 功能及握拳位移核心。
- [x] 本輪 typecheck、81 unit、build、標準 preview、8 項資源雜湊與文件完成。完整 e2e 111/112；token 測試修正後 Chrome／Edge 2/2 通過，產品程式同版。112 個案例 ID 具最近通過證據，非單輪全套全綠；詳見 TEST-REPORT.md。
- [ ] 本輪真人相機標題選取與握拳重測：NOT RUN。

- [x] 2026-12-12：主選單常駐，工具／教學啟動、選單外捏合與 Esc 不自動關閉；明確手背 1 秒／滑鼠／F2 關閉，關閉入口排除停留／捏合。
- [x] 開啟時外側可捏合編輯／Mark／Create／握拳拖曳／Resize；選單覆蓋範圍隔離，UI 交界取消回復與未完成表單保護。Chrome 七項定向測試通過。
- [x] 本輪 typecheck、76 unit、98 項完整 e2e（Chrome 49 + Edge 49）、build、標準 preview、8 項資源雜湊與 diff 通過；真人新互動 NOT RUN，證據見 TEST-REPORT.md。

- [x] 2026-12-12：主選單所有原生控制項停留 1000ms、進度圈與移開取消；下拉選項可供停留／捏合選取，文字／數字聚焦、checkbox、summary、連結及檔案欄位支援。
- [x] 原生 select 為資料真實來源；取消／同值不改資料，表單不跳步；保留原鍵盤／滑鼠／捏合、握拳拖曳及瀏覽器檔案視窗啟動規則。新增七項 Chrome 定向 e2e 已通過。
- [x] 本輪 typecheck、76 unit、90 項完整 e2e（Chrome 45 + Edge 45）、build、標準 preview、8 項資源雜湊與 diff 通過；真人新控制項操作 NOT RUN，證據見 TEST-REPORT.md。

- [x] 2026-12-12：依使用者確認維持單欄，容器後依序放手勢工具／物件操作／容器清單，追蹤／濾波與場景置底；沿用控制項與按鈕事件、同步 DOM／Tab 順序，補齊容器摘要的 Tab 焦點循環。
- [x] 本輪 typecheck、unit 76、Chrome 38 + Edge 38 全套 e2e、build、標準 preview 的實際區塊順序／Tab 到達 Undo、8 項資源雜湊與 diff 檢查通過；實際證據見 TEST-REPORT.md，真人手勢 NOT RUN。

- [x] 2026-12-12：修正預設範例摘要返回，一次取消預覽並回到選單／恢復鍵盤焦點；提供明確「編輯範例資料」，自訂逐欄返回與草稿保留不變。
- [x] 本輪 typecheck、unit 76、Chrome 38 + Edge 38 全套 e2e、build、標準 preview、8 項資源雜湊與 diff 檢查通過；真人返回手勢 NOT RUN，證據見 TEST-REPORT.md 最新節。

- [x] 2026-12-12：選單所有可用按鈕食指指尖停留 1000ms、進度圈、移開取消及雙手單一控制權。
- [x] 觸發／換頁／捏合後須離開原範圍才能再用；灰色按鈕不觸發，捲動／遺失／逾期取消；文字輸入仍用鍵盤。
- [x] 保留原捏合與握拳拖曳；計時邊界及雙手交接有單元測試，新增七項合成手勢瀏覽器案例。
- [x] 本輪 typecheck、76 項 unit、完整 Chrome 37 + Edge 37 e2e 通過；追加有效移開防護後停留模組 14 項複測、build、標準 preview、8 項資源雜湊、diff 檢查通過。驗證順序與證據見 TEST-REPORT.md。真人新停留操作 NOT RUN。

- [x] 2026-12-10：Linked List／Tree／Graph 八種結構 Select 直接捏合節點／邊編輯；沿用逐欄 Enter、摘要確認及原子命令。原地放開、跨目標取消及追蹤恢復有自動化案例。
- [x] 握拳移動區段保持原樣，SHA256 與前輪一致；新操作的真人測試仍 NOT RUN。最終檢查結果見 TEST-REPORT.md 最新節。
- [x] 本輪最終 typecheck、65 項 unit、Chrome 30 + Edge 30 項 e2e、build、標準 preview、8 項資源雜湊及 diff 檢查通過；首次失敗與修正說明另保留。

- [x] 2026-12-10：方案 2 相機快捷鍵、表單內停止／恢復及舊請求隔離。
- [x] Array 直接格位捏合編輯、摘要確認、ID 保留及 Dynamic 防跳格。
- [x] 共用平面矩形／圓形／箭頭，保留命中、連線、Monitor 與握拳移動。
- [x] 本輪最終 typecheck / test（63）/ test:e2e（Chrome 21 + Edge 21）/ build / preview；結果見 TEST-REPORT.md 最新補充。

- [x] 2026-12-10：掌心開選單／手背關選單改為 1 秒，UI 秒數共用 MENU_HOLD_MS；加入 999ms 不觸發、1000ms 觸發的邊界驗證。最新檢查結果見 TEST-REPORT.md。

- [x] 骨架顯示在選單上方且不擋點擊；UI 捏合逾時取消後可重新鎖定，新增鎖定／觸發／取消提示。握拳移動區段未修改；自動化驗證見 TEST-REPORT.md 最新補充。

- [x] 滑鼠備援：依使用者要求移除 AR 主頁 `cursor: none`，恢復游標與原有按鈕點擊；保留手勢操作。驗證結果見 TEST-REPORT.md 最新補充。

## 2026-12-12 手部監測資料累積修正

- [x] 重現：手消失後，trackingMetrics 仍保留舊 hand-N。
- [x] 每個有效結果先移除上一影格手部監測資料；停止、重啟、失敗及濾波重設同步清除；保持原快照格式。
- [x] 18,000 次模擬更新／36,000 個編號的筆數與序列化大小上限測試。
- [x] Chrome／Edge 135 秒雙手消失／重現加 Monitor 持續測試；最多兩筆、場景不變。合成負載仍有 FPS 下滑，未宣稱整體卡頓消失。
- [x] 完整回歸：typecheck、78 unit、102 e2e（Chrome 51 + Edge 51）、最終 build、標準 preview、8 個資源 SHA256 與 diff 檢查。
- [ ] 指定筆電真人相機長時間流暢度：NOT RUN，自動化不能代替。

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

