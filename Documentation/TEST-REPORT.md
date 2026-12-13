# 測試與交付報告

## 2026-12-13 Windows 桌面測試封裝（最新）

實作 Electron 45.7.0／electron-builder 26.18.0／NSIS x64 測試安裝包；手動 JSON、單一 AR、最小化停止相機與還原後手動重啟。原網頁仍獨立建置，捏合／握拳核心未改。

| 檢查 | 結果／證據 |
|---|---|
| 網頁 typecheck／unit | PASS，84 tests / 11 files；checks.json |
| 桌面 strict TypeScript | `tsc -p tsconfig.desktop.json --noEmit` PASS |
| 實際 Electron／ASAR | PASS；十二種結構、JSON、非法匯入、雙視窗同步、Monitor 權限拒絕、單實例、video-only、最小化停止與還原保持停止；desktop-runtime-tests.json |
| 直接執行封裝 EXE | PASS；正式 fuses 啟用時 AR 主介面正常顯示、第二程序退出並顯示既有視窗；未開真人相機；desktop-native-launch.json |
| 封裝內容 | PASS；18 項 web 資源雜湊、封裝程式等於編譯產物，無 root node_modules／test-support／source map，無 vendor demo app；desktop-package-audit.json |
| 保留握拳 | 核心 SHA256 `9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5` 一致 |
| 模型／WASM／OpenCV | 原 8 項來源與 dist 雜湊相同，check-assets PASS；官方 Electron ZIP SHA256 核對 PASS，desktop-electron-download.json |
| 安裝路徑／防誤安裝 | 最終 Setup.exe **10/10 PASS**（八種精確路徑＋兩項防護），接受未建立的新目錄與空白中文目錄，拒絕檔案／非空／根目錄／網路／過長／junction；禁止 /S 安裝，缺少 /TARGET 的驗證也拒絕；desktop-installer-tests.json 含對應 Setup SHA256 |
| 不改既有資料 | 最終驗證前後 HKCU 解除安裝項、sentinel 與空目錄均不變；不建立新安裝目錄；實際安裝／卸載 NOT RUN |
| 完整 test:e2e | **單輪 112/112 PASS**（Chrome 56＋Edge 56，0 skipped／unexpected／flaky），e2e-results.json、checks.json；兩次 135 秒 MOCK tracking soak 也通過，不代表硬體效能驗收 |
| 最終 build／preview | PASS；測試後重新 build，dist/test-support 不存在；smoke-dwell-preview、smoke-direct-edit 均以 Vite.preview 實測，無 pageerror，dwell-preview-smoke.json、direct-object-edit-smoke.json |
| 簽章與校驗檔 | Setup.exe 與正式 EXE 的 Authenticode 為 NotSigned（測試版預期）；desktop-signatures.json、release/SHA256SUMS.txt |

初次受限工具程序啟動 Electron 曾因工作目錄 ACL 造成 0x80000003；只對專案內產生的 Electron runtime 加必要讀取權限，改用正常桌面使用者權杖測試，sandbox 保持啟用。正式封裝 EXE 已實際顯示。安裝器編譯的命令引號／語系問題已修正；LZMA 曾被 builder 的 4 分鐘時限中止，改用 zlib 後完成建置。新目錄驗證改用 Win32 GetFullPathNameW；原 /D 測試參數會被 NSIS 清理或退回預設值，舊結果 desktop-installer-tests-initial.json **不可作為路徑驗收證據**。獨立同函式診斷先通過八種路徑，再以最終安裝包的 /VALIDATEONLY /TARGET 精確輸入完成 10/10 測試。這些失敗與診斷不冒充正式測試成功。

Playwright 完成 112 項測試後，Windows 的測試 webServer 收尾等待未退出；確認已無測試 worker／瀏覽器後，只結束本輪 `cmd → node scripts/serve-dist.mjs` 的已核對程序樹，工具正常輸出 exit 0 與完整 JSON 報告。29.7 分鐘報告時間包含此收尾等待；未修改測試判定或省略案例，亦未停止使用者原本的網站伺服器。

場景無自動儲存；最小化若 renderer 2.5 秒內未 ACK 停止相機，程式關閉以釋放相機，未匯出場景可能遺失。CSP 因既有 OpenCV/Emscripten 保留 unsafe-eval／WASM 例外，外連與非白名單程式碼仍禁止。正式網頁依賴 npm audit 0 項；建置依賴有 10 moderate、0 high／critical，相關開發依賴不出貨；這不等於全面稽核 Electron／Chromium 原生元件，不能宣稱零漏洞。實際安裝／卸載、另存／開啟檔案對話框的人工操作、SmartScreen／防毒相容、真人 Webcam／手勢、兩個實體視窗的人工操作與指定硬體效能一律 **NOT RUN**。本版不簽章。

---

## 2026-12-13 Array 索引清單、標題命中與 Select/Edit（最新）

本輪功能實作與自動化驗證已完成；**不是單輪 112 項全通過**。產品程式在最後完整套件與 token 補測間沒有變更，僅調整測試的重新武裝／安全取消處理及合成推論耗時。

| 最終實際檢查 | 結果與證據 |
|---|---|
| TypeScript／unit | PASS，81 tests / 10 files；checks.json |
| 完整 test:e2e | 111 PASS／1 FAIL，112 項均實際執行；失敗為 Edge token 釋放前影格逾期，未提交；array-selection-final-full-e2e.json／array-selection-final-full-checks.json |
| token 案例補測 | PASS，Chrome／Edge 各 1，2/2；e2e-results.json。新增等待雙手／單手 armed，取消須驗證容量、格位及 token 位置不變，再最多三次重新操作，最後必須真正 Resize／吸附提交 |
| 合併覆蓋 | 112 個不同案例 ID 有最近通過結果；array-selection-validation.json，保留每項證據來源。不是單輪全套全綠；token 最新測試由原 5ms 改為 100ms 合成推論，**不宣稱原 5ms token 負載版本已通過** |
| 正式 build／preview | PASS；測試後再 build，dist/test-support 不存在；原生鍵盤／摘要／節點與邊編輯／Select/Edit 按鈕通過，無 pageerror；dwell-preview-smoke.json／direct-object-edit-smoke.json |
| 資源／原操作 | 8 項來源及 dist SHA256、git diff --check PASS；握拳位移／提交核心 SHA256 一致 |
| 真人與效能 | 真實相機標題／捏合／握拳重測、實體雙 OS 視窗與指定筆電長時間卡頓改善 NOT RUN |

公開模型與套件未變，沒有發布或 push。既有共用 chunk 約 570kB、超過 500kB 的提示仍在。tracking-soak-*.json 與一般 smoke JSON 為最近一次輸出；以下較早數字屬歷史執行紀錄，不能當成此次單輪全通過。

清單原先使用節點 Label／value，重複值無法區分；改由 Array 目前 slots 產生 A1[index] (value)，按索引排序。Fixed／Dynamic 均涵蓋，交換／插入／shift／刪除／Undo 後由同一 refresh 更新，不修改 Node ID、Label、note 或手動標記。

原標題採中心 24px 命中，與寬平面框及下方文字不符；尤其中心離開 viewport 後，仍可見的框／文字無法選。改用實際 billboard Mesh raycast 及快取文字範圍；實際節點圖形仍優先，可見標題文字不被格位擴大容錯區攔截，UI 遮擋仍由既有主頁路由處理。合成手勢驗證框體側邊、文字中央／邊緣及裁切標題選取容器，不開編輯、不改結構資料；真人 NOT RUN。

依使用者授權，Select／Edit 合併為唯一 Select/Edit（含 FSM 初始值）；容器標題只選取，Array 格位及節點／邊進入原摘要編輯。Stack／Queue 原 Edit 的元素值編輯移入同一入口，仍不改 LIFO／FIFO、索引或拖曳規則。握拳位移／提交核心 SHA256 保持 9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5；本輪擴充命中範圍，不宣稱整段抓取資格區域完全無變動。

初次 typecheck、81 unit / 10 files、build PASS。最終驗證以上表為準；指定筆電真實相機與長時間效能 NOT RUN，既有卡頓問題未宣稱解決。

初次五項定向測試中，四項因測試的 getByLabel 精確匹配包含 select 選項文字而找不到欄位；改用既有測試通用的 combobox accessible name 後五項全部通過，沒有為此更改產品欄位名稱。

第一輪全套為 108 PASS／4 FAIL，不能作為全通過。失敗包含 Chrome 負載下未選到節點、DoublyList 編輯重試讀到舊回饋，以及 Edge 握拳未提交／原選單捏合未觸發；畫面有影格逾期安全取消。原始紀錄已保存 array-selection-initial-checks.json、array-selection-initial-e2e.json。檢查發現標題 hit 每次讀取 DOM 尺寸的額外同步布局來源，改在建立／ResizeObserver 時量測尺寸快取，逐影格僅 raycast 與投影範圍計算；增加手部持續指向期間標題 getBoundingClientRect 次數為 0 的瀏覽器防退步檢查。尚不將這個來源斷言為所有影格逾期的唯一原因；產品追蹤時限、捏合與握拳核心不放寬。

後續定向測試曾有 18/20、19/20 通過，均非全通過：編輯／握拳安全取消後，舊測試仍要求成功；短暫標題成功提示亦可能被下一個逾期提示覆蓋。修正測試為先等待實際 armed、僅在明確取消且結構資料未變時允許最多三次重新手勢，最後必須真正開表單／建立／移動成功。標題提示以 MutationObserver 觀察產品實際輸出紀錄，避免後續提示覆蓋，並保留容器選取、無表單、場景未變的斷言；不修改產品 DOM 來製造結果。

常駐選單的握拳／Create／UI 回復複合案例採固定 100ms 合成推論，對應使用者先前回報的處理耗時，測試標記 synthetic-inference-ms；普通握拳案例與其他快速 mock 仍使用原 5ms。這不是實測 CPU 效能、不是放寬產品 watchdog；所有取消都必須驗證未提交，成功後仍核對位移、格位資料及 UI 遮擋。後續修正的 19/20 中，最後失敗點為搬動後的 Create，不能說成握拳位移失敗。

完成上述修正後，當時 12 項跨瀏覽器定向測試全部 PASS（Chrome 6 + Edge 6）：標題三區域命中及無逐影格 DOM 量測、Stack／Queue 摘要、DoublyList 節點／邊、常駐選單握拳／Create／UI 回復、普通快速握拳預覽／放置／遺失回復。未將此前 18/20 或 19/20 列為全通過。

第二輪全套中止前已回報 87 項 PASS，沒有報失敗，但因補查出小視窗的標題文字與索引 0 容錯範圍重疊而主動中止，不能列為全通過；已保存 array-selection-second-checks.json（只含當時完成的 typecheck／unit）。命中優先調整為：實際節點圖形 → 可見標題文字 → 格位等原容錯命中 → 標題平面框體；標題文字不再被未實際覆蓋文字的節點／格位擴大半徑攔截。新增 960×540、兩格同為 67、文字中央的案例，並保留 1280×720 框體邊緣、文字邊緣、裁切標題及普通 Array 格位編輯驗證。

補小視窗後的初次格位對照為 5/6 PASS，唯一失敗是舊 pinchSlot 未等待 armed／未處理安全取消；正向格位改用既有的受限編輯重試，負向 Dynamic gap 仍實際捏合並斷言拒絕。最新六項對照全部 PASS（Chrome 3 + Edge 3）：雙解析度標題四區域、Fixed 格位編輯、Dynamic gap／append。最後完整套件重新執行，沒有把中止結果或 5/6 當成全通過。

## 2026-12-12 手部監測資料累積修正（最新）

修正前的 Chrome 定向測試已重現：零手結果仍有舊 hand-N，預期 0 實際 1。修正集中於監測資料生命週期：有效影格先移除上一影格的 hand-N，再寫入目前雙手；相機停止、重啟、錯誤與濾波重設亦清除。保留原平面快照格式與其他診斷欄位；不改手部識別、捏合、握拳位移／提交或物件命令。

typecheck、78 unit / 9 files、初次 build PASS。新單元測試以 18,000 次模擬更新／36,000 個不同 ID 確認最多兩筆、序列化字串小於 200 字元。這是加速資料壓力測試，不是十分鐘真人相機測量。

最終 typecheck、78 unit / 9 files、102 e2e（Chrome 51 + Edge 51，0 skipped / unexpected / flaky）、測試後 build、標準 preview 與 8 個來源／dist 資源 SHA256 全部 PASS。dist/test-support 已由正式 build 清除。證據 checks.json、e2e-results.json、dwell-preview-smoke.json、direct-object-edit-smoke.json；既有共用 chunk 大於 500kB 提示仍在。真實 Webcam 長時間卡頓改善與指定筆電熱／功耗／記憶體趨勢皆 **NOT RUN**。不可將合成推論延遲或軟體渲染 FPS 當成實機效能。

Chrome 完整 51 項已通過。長測 136,129ms、330 個不同手部編號，最多兩筆 hand-N、錯誤筆數為 0，五秒採樣的 trackingMetrics 最大 660 UTF-8 bytes，場景不變。前 30 秒採樣平均 render FPS 11.7／proxy 129.4ms，後 30 秒 7.6／218.1ms：**資料累積已消除，但此合成相機＋SwiftShader＋Monitor 負載下仍有 FPS 下降；不能宣稱整體長時間卡頓已解決或真人 FPS 改善。** 真實 CPU 推論未包含於本長測（mock delay 固定 100ms），真實模型另由原 worker/fallback 測試涵蓋。

過程中的修正前定向失敗及測試伺服器收尾中斷不計入通過；最後改用單獨啟動的專案測試伺服器執行完整套件，不改產品伺服器或全域環境。

Edge 長測也通過：137,454ms、320 個不同編號，最多兩筆、錯誤筆數 0、採樣 trackingMetrics 最大 659 bytes，場景不變。前／後 30 秒採樣平均 render FPS 11.4 → 7.8，proxy 128.0 → 206.3ms。兩瀏覽器皆使用 headless SwiftShader、合成影像／landmarks、固定 100ms 假推論延遲與開啟的 Monitor；僅長測資料保留上限與功能連續性通過，**尚未證實整體卡頓改善幅度，沒有真人或相同長測條件的修正前後效能比較**。原始五秒採樣見 tracking-soak-Chrome.json／tracking-soak-Edge.json。

握拳世界座標位移／preview／張手原子提交核心 SHA256 保持 9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5，原生 preview 的節點／邊摘要確認與鍵盤流程也通過。清理函式僅操作監測 DTO，不改 domain、手部追蹤／捏合 FSM 或物件命令。本輪新增 trackingMetrics.ts、tracking-metrics.test.ts、兩項跨瀏覽器回歸與長測；沒有調整套件、模型、推論參數、物件操作或伺服器設定。

## 2026-12-12 主選單常駐與外側操作（最新）

使用者新要求取代原「選單外捏合／選工具自動收合」。主選單開啟時依區域分流 UI 與場景；只有手背維持 1000ms、可信滑鼠點擊關閉／切換入口、F2 會關閉。一般 Esc 僅取消操作，關閉入口不接受停留、捏合或合成 click；F2 repeat 不重複切換。一般控制項仍保留停留／原捏合。

外側可捏合編輯、Mark／Create／Move／Connect／Resize 及握拳搬動容器。UI 內不穿透，UI 內放開物件不提交，Resize 兩手須都在外側，握拳進入 UI 時取消回復。一般參數欄焦點不阻止外側抓取，抓取時清除其焦點；進行中的逐欄表單仍保護草稿，收合後沿用原暫存／版本驗證規則。

依本次授權調整握拳啟用條件與 UI 交界判定，因此不再宣稱整個握拳區段的舊 06ce… 雜湊不變。修改前已擷取「世界座標位移計算 → previewMove → 張手原子提交」核心，SHA256 為 9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5，修改後相同；另以實際合成姿勢驗證常駐選單時的抓取／提交／回復。

Chrome 七項定向測試通過：四項新增常駐／外側操作／UI 邊界案例，加上工具停留保持開啟、雙手控制交接、掌心／手背及草稿保留。舊有需完整場景的流程改成明確點擊關閉按鈕後操作，不假裝工具仍會自動關閉。

最終實際結果：typecheck PASS；unit 76 tests / 8 files PASS；完整 e2e 98 tests（Chrome 49 + Edge 49，0 skipped / unexpected / flaky）PASS；build PASS，測試後再建置且 dist/test-support 不存在；8 項資源 SHA256、git diff --check PASS。證據 checks.json、e2e-results.json。

標準 Vite.preview PASS：選工具及 Esc 保持選單，合成 click 不能關閉，原生滑鼠關閉與 F2 開啟正常；鍵盤表單／摘要、Tab 到 Undo、範例返回、區塊順序與無 pageerror 通過，見 dwell-preview-smoke.json 的 persistentMenuMouseAndKeyboard。原生節點／邊編輯及握拳位移／提交核心雜湊驗證通過，見 direct-object-edit-smoke.json 的 fistMoveKernelSha256。共用 Three.js chunk 約 568kB 的既有提示仍存在。

真人新互動、實體雙 OS 視窗與效能仍 **NOT RUN**；合成姿勢與原生瀏覽器輸入不冒充實體手勢驗收。未更換套件、模型或 WASM，未發布或 push。

## 2026-12-12 主選單全部控制項停留（最新）

依使用者取消物件懸浮選單後的要求，只擴充既有主選單。DwellMenu 由僅命中 button 擴充為 button／select／input／textarea／a[href]／summary，並支援欄位 label 命中；沿用原 DwellSelector 的 1000ms、單一控制手、離開取消、觸發後鎖定、低信心／逾期取消及捏合優先。握拳及背景操作判斷不改。

原生 select 仍為資料來源，DOM 選項清單僅提供手勢命中與鍵盤導航；開啟／取消不改值，選回同值不發出重設用 change，選定不同項目才同步 input／change。保留原 select 捏合輪換，包含其非 bubbling change 的捕捉同步。選項 Escape 不傳到表單或主選單；關閉、捲動、來源失效時取消進度／清單。輸入框聚焦，checkbox 沿用原切換，summary 原生展開，連結若受阻則聚焦供 Enter 開啟；file 僅聚焦並提示 Enter，不合成可信使用者啟動或假造系統選檔成功。

七項 Chrome 定向合成手勢 e2e 通過：分類與種類及同值保留、取消／停用／方向鍵、原捏合同步、文字／數字／checkbox、表單 select 與摘要、summary／受阻連結、檔案聚焦後可信 Enter 發出 chooser 事件。初測兩個表單定位錯誤（精確 label 包含 option 文字、將建立欄位誤寫為格位編輯欄名）已修正測試定位，未改正式欄位名稱。

| 最終實際檢查 | 結果／證據 |
|---|---|
| typecheck | PASS，exit 0 |
| unit | PASS，76 tests / 8 files |
| 完整 test:e2e | PASS，90 tests：Chrome 45 + Edge 45；0 skipped / unexpected / flaky，包含七項新增案例各跑兩個瀏覽器 |
| build | PASS；測試後再建置，dist/test-support 不存在 |
| 資源 SHA256 | PASS，8 項來源／dist 一致 |
| 標準 Vite.preview | PASS，原生鍵盤／滑鼠表單、摘要／確認／取消、Tab 到 Undo、區塊順序、進度圈圖層與 pointer-events、原生控制項保留、無 pageerror |
| 原編輯與握拳區段 | PASS，原生節點／邊編輯 smoke、ID 保留與摘要前不提交；握拳區段 SHA256 仍為 06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0 |
| git diff --check | PASS |

證據 checks.json、e2e-results.json、dwell-preview-smoke.json、direct-object-edit-smoke.json。已檢視 dwell-select-mock.png：選項在主選單範圍內，原選項值與勾選可見，骨架在清單上方；截圖明示 MOCK，不代表真人相機。系統選檔測試只驗證瀏覽器 filechooser 事件並以空檔案列表取消，未宣稱實體 OS 視窗已人工驗收。Three.js 共用 chunk 約 568kB 的既有建置提示仍存在。

真人新控制項、實體 OS 選檔視窗、筆電效能及雙 OS 視窗仍 **NOT RUN**。未新增套件、模型、外部 API 或常駐後端，未發布或 push；未實作已取消的物件懸浮選單。

## 2026-12-12 選單區塊順序（最新）

依使用者確認，維持一份單欄選單，上下順序為容器 → 手勢工具 → 物件操作 → 容器清單／選取 → 輸入與確認；手勢工具改編號 02，輸入與確認改為 03。原操作平面、inspector、教學及監控連結保留；追蹤／濾波與場景移至最底部。

以 append 移動既有 DOM 控制項，不重建按鈕，保留按鈕回呼、命令與手勢判斷；實際 DOM 與鍵盤 Tab 順序一致。標準 Vite.preview 核對全部八個 panel 的實際順序並檢視操作區／底部設定畫面。真人手勢／實體雙視窗／指定筆電效能仍 NOT RUN。

首次全套回歸 74/76 通過，Chrome／Edge 的純鍵盤 Undo 案例均揭露原 Tab 焦點循環漏列 summary：場景移到 inspector 後方後，Tab 走到容器摘要會因不在 available 清單而跳回選單開頭，無法到達底部 Undo。已將原生可聚焦 summary 納入 Tab 循環，不改捏合／停留／握拳判定。原始證據 menu-order-initial-checks.json／menu-order-initial-e2e.json；既有鍵盤案例維持原斷言，另在標準 preview 檢查從摘要以 Tab 到達 Undo。

最終實際結果：typecheck PASS；unit 76 tests / 8 files PASS；完整 e2e 76 tests（Chrome 38 + Edge 38，0 skipped / unexpected / flaky）PASS；build PASS，測試後再建置且 dist/test-support 不存在；8 項資源 SHA256 與 git diff --check PASS。證據 checks.json、e2e-results.json。

標準 Vite.preview PASS：八個 panel 的實際 DOM 順序符合要求，從 inspector 摘要以 Tab 可到達 Undo；原生鍵盤建立、摘要確認、範例返回均通過且無 pageerror，見 dwell-preview-smoke.json。已檢視 menu-operations-preview.png、menu-settings-preview.png，確認單欄與底部設定。原生節點／邊編輯 smoke 與握拳區段雜湊檢查通過，原捏合、停留與握拳操作程式保持原樣。Three.js 共用 chunk 約 567kB 的既有建置提示仍存在，未宣稱真人辨識／效能通過；未更換套件或模型、未發布或 push。

## 2026-12-12 預設範例返回選單（最新）

原因：預設範例以 review=true 啟動，step 指向摘要；原本返回函式一律 step--，因此逐一返回所有資料欄位。現在保留範例預覽身分，摘要按「返回選單（Esc）」或 Esc 直接取消整份預覽，清除 draft／輸入控制／確認狀態、還原正式場景、隱藏表單並將焦點回到選單建立按鈕。沒有派送建立或撤銷命令。

保留明確「編輯範例資料」入口，帶入範例內容從第一欄修改；自訂流程仍逐欄返回並保留值。新增原生瀏覽器回歸確認：按鈕與 Esc、選單收合／恢復、既有 inspector 與容器數不變、預覽圖像清除、自訂返回保留輸入；既有範例 BinaryTree 連接埠驗證改由明確編輯入口進入。

最終實際結果：typecheck PASS；unit 76 tests / 8 files PASS；完整 e2e 76 tests（Chrome 38 + Edge 38，0 skipped / unexpected / flaky）PASS；build PASS，測試後再次建置且 dist/test-support 不存在；8 項資源 SHA256、git diff --check 均 PASS。證據 checks.json、e2e-results.json。

標準 Vite.preview 原生鍵盤／滑鼠額外驗證返回按鈕與 Esc 都立即退出、清除預覽、不修改既有 inspector、恢復選單焦點；dwell-preview-smoke.json 的 presetButtonAndEscapeReturn=PASS，無 pageerror。原生節點／邊編輯與握拳區段雜湊 smoke 亦通過。Three.js 共用 chunk 約 567kB 的既有建置提示仍存在。

真人返回手勢仍 **NOT RUN**。原捏合、停留與握拳拖曳程式未修改，未更換相依套件或模型，未發布或 push。

## 2026-12-12 食指停留選單（最新）

依使用者確認的 1A／2B 及 1A／2A：選單內所有可用按鈕以食指指尖停留 1000ms 觸發一次，進度圈跟隨指尖，移開立即取消；先進入有效按鈕的手持有唯一控制權，同時進入以穩定手 ID 排序。控制手換按鈕保留控制權並重算進度，另一手接替不得繼承時間。

觸發後、表單換頁後或捏合結束後，必須離開原範圍才能重新操作；新確認按鈕若出現在另一隻等待手下方，也納入移開重選保護。刪除／清空仍經既有摘要確認，可重新停留、Enter 或捏合套用。只有選單按鈕納入，背景結構及輸入框不會自動被操作。捲動、內容／尺寸變動、失去焦點、追蹤遺失／歧義及逾期會取消；動畫／捲動後等待 250ms 穩定。停留時間完全依實際接收的有效影格，不以計時器補出追蹤或觸發。

原捏合流程與定位不變，偵測捏合時取消停留；抓取／連接／Resize 中暫停停留。握拳操作區段 SHA256 保持 `06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0`。沒有新增套件或外部服務。

首次完整回歸 72/74 通過，兩個瀏覽器均在同一新案例失敗：捏合前未完成張手武裝，或途中影格間隔逾期導致重新武裝。測試改為確認 armed，遇明確安全取消最多重新張手三次並記錄 annotation，不改正式門檻。後續亦發現該合成測試將食指與捏合中點混用：放開時指尖實際已離開狹窄按鈕，移回後再次停留屬合法的新操作。已調整測試座標，確保兩種定位都留在原按鈕內，再驗證不重複觸發。原始完整回歸證據保留 dwell-initial-checks.json／dwell-initial-e2e.json。此前初測少送出一個 FixedArray 空格欄位的 Enter 也已修正。未以測試重試或座標修正冒充真人成功率。

新增單元測試涵蓋 999／1000ms、區域內移動與移開、替代按鈕防連按、雙手先後／同時及交接、控制手換按鈕、捏合／忙碌取消、追蹤無效／遺失／逾期／逆序，以及等待手下新確認按鈕保護。新 e2e 七項／瀏覽器：建立與防連按、工具及停用按鈕、逐欄與摘要、刪除確認、捏合互斥、雙手控制、捲動及遲到影格取消。

第二次完整回歸 73/74 通過：新增七項在 Chrome／Edge 全部通過。剩餘原 Array 跨索引取消案例，實際先發生有效影格不連續並安全取消，沒有開表單或改錯格，但原測試只接受「同一索引」訊息而失敗。已接受這兩種合法取消原因，保留原本無表單、目標格未改變等狀態斷言；不改正式影格規則。證據 dwell-second-checks.json／dwell-second-e2e.json。停留時只突出目前計時按鈕的樣式亦加入實際 computed-style 單一高亮檢查。

| 最終實際檢查 | 結果／證據 |
|---|---|
| typecheck | PASS，完整回歸及追加防護後均 exit 0 |
| unit | PASS，最終 76 tests / 8 files；dwell-final-unit.txt |
| 完整 test:e2e | PASS，74 tests：Chrome 37 + Edge 37，0 skipped / unexpected / flaky；checks.json／e2e-results.json |
| 停留模組追加複測 | PASS，14 tests：Chrome 7 + Edge 7；dwell-final-e2e.txt |
| build | PASS，最後再次建置；dist/test-support 不存在 |
| check-assets | PASS，8 項來源／dist SHA256 一致 |
| 標準 Vite.preview | PASS，圈層級 140 > 骨架 120、pointer-events=none、未開相機時圈隱藏、69 個初始選單按鈕共用原 action、原生鍵盤摘要與確認、無 pageerror；dwell-preview-smoke.json |
| 原編輯備援與握拳區段 | PASS，原生節點／邊編輯 smoke 與原 ID／摘要確認；握拳區段雜湊相同，direct-object-edit-smoke.json |
| git diff --check | PASS |

驗證順序：完整 74 項回歸完成後，額外限制「只有有效追蹤的離開才能解除防連按鎖定」，避免低信心指尖跳出範圍後錯誤重新觸發。此單一控制器條件追加後，重跑完整 76 項 unit、typecheck／build，以及受影響停留模組 Chrome／Edge 各 7 項；建立案例實際注入低信心位置跳出、恢復後保持原按鈕，確認不會重複建立，最後有效移開再進入才可建立第二個容器。未宣稱在這個追加條件後重跑整套 74 項。

已檢視 dwell-menu-mock.png：進度圈可見、停留按鈕僅一個黃色高亮（亦以 computed-style 驗證）、骨架在選單上方。截圖明示 MOCK CAMERA / LANDMARKS，不是實際相機成果。Three.js 共用 chunk 約 567kB 的既有建置提示仍存在。真人停留、與原手勢交互的實機重測、指定筆電效能、真實雙 OS 視窗仍 **NOT RUN**；未更換套件、模型、WASM，未發布或 push。

## 2026-12-10 Select 直接編輯 Linked List／Tree／Graph（最新）

八種結構在 Select 下對原節點／邊捏合放開，開啟既有 ActionForm；節點依序輸入值、Label、備註，邊依序輸入 Label、備註。逐欄 Enter，摘要再 Enter 套用。既有值、ID、端點在摘要階段不改；BST 值套用仍遵守原 Domain 重插及整數／不重複驗證。跨物件放開取消，追蹤遺失後可重新張手恢復。Array、明確工具模式及握拳拖曳不改語義。

首次完整執行為 55/60 通過：四項新正向案例因軟體 WebGL 下影格不連續而安全取消，一項新案例的預設範例滑鼠點擊遇到選單捲動／動畫邊界。原始失敗證據保留 direct-edit-initial-checks.json／direct-edit-initial-e2e.json。修正測試的預設入口為原生鍵盤啟動；正向捏合遇到安全取消時，明確記錄 gesture-cancel-retry annotation 並最多重新張手三次，不改正式程式的逾時規則、不直接派送命令。這不代表一次捏合成功率或真人效能已通過。

標準 Vite.preview 原生 UI smoke 已實際完成節點／邊兩種編輯，檢查摘要前資料不變、套用後原 ID 保留及無 pageerror；證據 direct-object-edit-smoke.json，已檢視 direct-object-edit-preview.png。未啟動真實相機，此項不代表真人捏合驗收。

握拳操作區段 SHA256 仍為 `06ce379f4ea4d6ec56dcd01bd85da3b03bfa5f1fb4d51d2c560dcdbdcb4697c0`，與修改前相同；使用者先前實際成功的握拳操作未被改寫。真人新節點／邊捏合、指定筆電效能及兩個 OS 視窗仍 **NOT RUN**；原有未完成 SDD MUST 仍見文末。

| 最終實際命令／檢查 | 結果 |
|---|---|
| typecheck | PASS，exit 0 |
| test | PASS，65 tests / 7 files |
| test:e2e | PASS，60 tests（Chrome 30 + Edge 30），0 skipped / unexpected / flaky；本次 gesture-cancel-retry annotation 為 0 |
| build | PASS；e2e 後再建置，排除 dist/test-support |
| check-assets | PASS，8 項來源／dist SHA256 一致 |
| Vite.preview 原生 UI | PASS，節點／邊摘要與套用、ID 保留、握拳區段雜湊及無 pageerror |
| git diff --check | PASS |

最終證據為 checks.json、e2e-results.json、direct-object-edit-smoke.json。Three.js 共用 chunk 約 567kB 的既有建置提示仍存在；未以指定筆電測量載入／效能。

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
