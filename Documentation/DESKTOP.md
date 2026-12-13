# Windows 桌面測試版

版本：1.0.0-test.1；Windows x64；未簽章。安裝與使用端不需要 Node.js、npm、Electron 或 NSIS，執行環境與模型一併封裝。這是測試版，真人相機、手勢與成功安裝／解除安裝的實機結果，請以 TEST-REPORT.md 為準。

## 安裝與啟動

1. 取得 `release/AR-Data-Structure-Lab-1.0.0-test.1-Setup.exe`，對照同目錄 `SHA256SUMS.txt`。
2. 雙擊安裝包，選擇目前使用者可寫入的**本機空白專用資料夾**；支援中文與空白路徑，路徑最多 180 字。拒絕網路磁碟、連結／junction、非空資料夾及直接選磁碟根目錄。
3. 可選桌面捷徑，安裝完成後從開始選單啟動「AR 實驗室」。同時只會有一個 AR 主程式；再次啟動會切回既有視窗。
4. 按 Start Camera（或 Ctrl＋Alt＋C），在本機授權視窗選擇允許。仍須啟用 Windows 的桌面應用程式相機存取權限、相機硬體開關；不需要麥克風權限。
5. 原有手勢、鍵盤、滑鼠備援與 F2 選單保持原操作。Open Monitor 開啟獨立唯讀監控視窗。

未簽章可能顯示未知發行者／SmartScreen 提示。請先確認來源與 SHA256；雜湊只能驗證檔案一致，不能證明發行者身分。若組織政策或防毒攔截，停止並交由管理者核對，不關閉防毒、不降低安全設定。本版不使用自動更新、不連線下載程式碼。

## 場景與相機生命週期

- 場景維持 **Export JSON／匯入 JSON 檔案**；匯出透過另存對話框選擇位置。無自動儲存、雲端同步或影像錄製；關閉／重載前請先匯出。
- **最小化 AR 主視窗會停止相機、Worker 與未提交手勢預覽**；場景仍在記憶體。還原後要重新按 Start Camera。只最小化 Monitor 不會停止 AR。
- 若最小化後 renderer 無法在 2.5 秒內回覆相機停止，主程式會關閉，讓作業系統釋放相機；尚未匯出的場景可能遺失。
- 關閉 AR 會一起關閉 Monitor；關閉 Monitor 不影響 AR。
- 程式處理影像與手部資訊均在本機。Monitor 無相機權限；音訊及其他裝置權限預設拒絕。
- Electron／Chromium 仍可能在 `%APPDATA%`／`%LOCALAPPDATA%` 建立一般設定或診斷檔；場景不寫入這些目錄。解除安裝不自行清除這些使用者資料。

## 更新與解除安裝

測試版先匯出場景、關閉程式，再從 Windows「已安裝的應用程式」解除安裝舊版，才能安裝新版。解除安裝只刪除此版本清單內的程式檔案與本版捷徑／HKCU 解除安裝項，不遞迴刪目錄；未知檔案與匯出的 JSON 保留。安裝包不要求管理員權限，也不會自動提權；無權寫入時請換一個可寫入的空資料夾。

## 開發者建置

在專案根目錄 PowerShell 執行；使用專案相容的 Node.js。以下不修改全域環境：

```powershell
npm ci --ignore-scripts
```
作用：按照 lockfile 安裝固定依賴，暫不執行套件安裝腳本。

```powershell
node scripts/desktop-runtime.mjs
```
作用：下載固定版本官方 Electron，核對 npm 套件內的 SHA256 後才解壓至專案。下載中斷可重跑；暫存留在 `.tools`。

```powershell
npm run desktop:setup
```
作用：建置既有網站與桌面外殼，再產生 NSIS 安裝包；建置工具可能需網路下載，快取在 `.tools`。不安裝程式、不發布。

```powershell
npm run desktop:test
```
作用：對剛產生的桌面 staging 執行 Electron 自動化；使用明確標記的合成相機，不代表真人手勢驗收。

```powershell
Get-FileHash -LiteralPath '.\release\AR-Data-Structure-Lab-1.0.0-test.1-Setup.exe' -Algorithm SHA256
```
作用：計算安裝包 SHA256，與 `release/SHA256SUMS.txt` 比對。只讀檔案。

## 安全邊界與限制

桌面版透過 `app://lab` 供應封裝資源，沒有 HTTP 背景伺服器；資源路徑與雜湊白名單、外連與導航限制、sandbox、context isolation、最小 IPC 同時啟用。renderer 無 Node／檔案系統／shell 權限。正式封裝關閉 DevTools、RunAsNode、Node inspect／環境注入，限制從 ASAR 載入並啟用其內嵌完整性檢查。這些措施不構成全面安全認證。

既有 OpenCV.js／Emscripten 需動態 JavaScript 與 WASM，因此 CSP 保留 `unsafe-eval` 與 `wasm-unsafe-eval`；沒有為封裝改寫既有影像辨識或手勢核心。只允許封裝內資源，不載入遠端程式。未簽章測試版不應當成已完成正式發行安全驗收。

正式網頁依賴的 npm 稽核為 0 項，見 `desktop-production-audit.json`；這不等於涵蓋 Electron／Chromium 原生元件的全面安全認證。建置依賴稽核有 10 項 moderate（0 high／critical），詳見 `desktop-dependency-audit.json`；相關 builder／glob／minimatch 僅處理受控建置輸入，根目錄 `node_modules` 不出貨。不可因此宣稱零漏洞；正式發行前仍須重新稽核、更新依賴並取得可信簽章。

官方依據：[Electron 安全建議](https://www.electronjs.org/docs/latest/tutorial/security)、[electron-builder NSIS](https://www.electron.build/nsis/)。本版自訂 NSIS 腳本採空目錄及清單式刪除，應以實際腳本與測試報告為準。
