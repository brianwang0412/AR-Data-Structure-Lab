# AR Data Structure Lab 工作規範

- 唯一工作根目錄：`D:\Image Processing\Final Project`；完整遵守 SDD.md v1.0。
- 純前端、TypeScript strict、Vite 多頁、Three.js、MediaPipe CPU/WASM、本地模型；不得新增常駐後端或外部資料 API。
- 不省略十二種資料結構、手勢、雙視窗、手動 DFS/BFS；不得自動搜尋、預錄或假造結果。
- Domain 不依賴 DOM/Three.js；命令須原子驗證，preview 不提交。教學和手動標記分離。
- 使用安全 DOM API，攝影機僅主頁取得，資料不外傳。所有資源支援子路徑。
- 固定套件版本與 lockfile，記錄模型/WASM/OpenCV 來源、授權與 SHA256。
- 每個模組實際執行相關測試；最終執行 typecheck、test、test:e2e、build，檢查 preview。
- 真實相機、兩個 OS 視窗、指定筆電效能與研究測量不得以 mock 代替；未驗證寫 NOT RUN。
- 不修改全域環境，不破壞性清理，不發布、不建立遠端、不 push。
- 持續更新 Documentation/TASKS.md、ACCEPTANCE.md、TEST-REPORT.md；未完成 MUST 明確揭露。

## 使用者授權的桌面測試封裝

- 新增 Electron／NSIS 本機桌面外殼；既有網頁仍可獨立建置，不加入 HTTP 後端。
- 單一 AR 實例、Monitor 唯讀且同來源；最小化停止相機，還原不自動啟動；保留 JSON 手動匯入匯出。
- 未簽章 Windows x64 測試安裝包；每使用者安裝、空白專用目錄、清單式卸載，不刪使用者檔案／資料。
- 安全沙箱／context isolation、renderer 無 Node 權限、IPC 與導航／資源白名單、外連預設拒絕。
- 不在開發電腦做實際安裝或更動登錄／捷徑；可執行只讀 /VALIDATEONLY，成功安裝／卸載及真人相機未實測標 NOT RUN。
