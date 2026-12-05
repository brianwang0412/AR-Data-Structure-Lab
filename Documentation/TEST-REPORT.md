# 測試與交付報告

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
