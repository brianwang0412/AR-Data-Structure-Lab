# 實機驗收表 — 全部 NOT RUN

## 新增相機快捷鍵、格位編輯及平面外觀

| 操作 | Chrome | Edge | 記錄欄 |
|---|---|---|---|
| 網頁聚焦時 Ctrl＋Alt＋C／X 啟動／停止，表單草稿保留 | NOT RUN | NOT RUN | 真實權限與裝置釋放 |
| Select 模式捏合指定 Array 格、同格放開，自動聚焦正確索引內容 | NOT RUN | NOT RUN | 索引／誤選次數 |
| Enter 摘要前不提交，再 Enter 套用；移出格位、追蹤遺失不誤寫 | NOT RUN | NOT RUN | 原值／新值／Node ID |
| Dynamic 只允許 size 追加、禁止跳格，既有值保留標記 | NOT RUN | NOT RUN | 連續性／容量 |
| 2D 矩形／圓形／箭頭與索引值清晰、各類型的握拳移動仍正常 | NOT RUN | NOT RUN | 視窗尺寸／DPR／光照 |

自動化已驗證的範圍與實際命令結果見 TEST-REPORT.md，不能代替本表真人操作。

目標：SDD 指定的 Windows 11、i7-13700H / RTX 4060 Laptop / Iris Xe、單一內建 Webcam，Chrome 與 Edge 各一輪。未推測 RAM。自動化使用本機瀏覽器，不代表硬體、Webcam 或真人手勢已通過。

| 操作 | Chrome | Edge | 記錄欄 |
|---|---|---|---|
| Tab 選 Start、Enter 啟動、鍵盤授權、確認沒有 audio | NOT RUN | NOT RUN | 解析度/實際裝置 |
| 兩手21點骨架、鏡像、左右手核對、letterbox/resize/DPR | NOT RUN | NOT RUN | 對齊誤差 |
| 快速捏合、交叉、遮住一手/兩手、不誤 release | NOT RUN | NOT RUN | 誤提交次數 |
| 自適應 150～300ms stale、恢復重新張手、Esc/輸入焦點/失焦取消 | NOT RUN | NOT RUN | resultTimeoutMs／恢復方法 |
| 同螢幕兩個 OS 視窗各自移動/縮放（不能以分頁代替） | NOT RUN | NOT RUN | screenshot 可選 |
| 三個 Array、獨立 row/index、雙手展開、token snap | NOT RUN | NOT RUN | 成功率/時間 |
| 十二種結構依 DEMO / T05–T14 操作 | NOT RUN | NOT RUN | 每結構結果 |
| Node/Edge 標註、點亮/熄滅、移動後箭頭端點 | NOT RUN | NOT RUN | 視覺檢查 |
| 空白手動建 A–F 樹並講解 DFS/BFS / Stack / Queue | NOT RUN | NOT RUN | Visit/log |
| Raw/Gamma/CLAHE 不同光照、Raw/EMA/OneEuro 靜態/動態 | NOT RUN | NOT RUN | 研究 CSV |
| 相機停止釋放、占用/拔除/權限復原、WebGL loss | NOT RUN | NOT RUN | 例外結果 |
| 長時間執行與記憶體趨勢、720p/20FPS、p95≤150ms proxy | NOT RUN | NOT RUN | 真實量測 |
| HTTPS 靜態網站核心 Webcam demo、popup blocker | NOT RUN | NOT RUN | HTTPS URL |

每條研究條件建議 20 次。記錄時填入 Experiments/trials.csv / jitter.csv 的真實數據；未量測欄位留空。沒有人工真值不計 F1。若未取得外部高速錄影，不宣稱光學端到端延遲。

## 2026-12-09 新操作，真人驗收仍為 NOT RUN

| 操作 | Chrome | Edge | 記錄欄 |
|---|---|---|---|
| 左／右自然張手，掌心各持續 1 秒才開選單；未達一秒不開 | NOT RUN | NOT RUN | 朝向標籤／誤開次數 |
| 手背持續 1 秒關閉；側掌、拳頭不啟動一秒計時 | NOT RUN | NOT RUN | 角度／距離／照明 |
| 選單寬 ≤1/3，選單覆蓋結構、骨架在選單上方可見且不擋操作；空白區不穿透 | NOT RUN | NOT RUN | 視窗尺寸／DPR |
| 選單外捏合只關閉，不能同時操作背景；輸入中亦有效 | NOT RUN | NOT RUN | 誤提交次數 |
| 選單開啟時握拳不移動；收合後對準、握拳抓整體、張手放置 | NOT RUN | NOT RUN | 含節點／邊／箭頭／標籤 |
| 兩手同時握拳只有一個持有者；移經其他容器不換目標 | NOT RUN | NOT RUN | 交叉歧義取消 |
| 移動中失去追蹤、切換視窗、Esc、Stop 均回復原位 | NOT RUN | NOT RUN | 不把遺失當張手 |
| 不使用滑鼠完成十二種自訂表單；Enter／中文輸入法／返回／摘要確認 | NOT RUN | NOT RUN | 每種類型輸入結果 |
| 表單收合再開，回到原欄位與草稿；重載不保存 | NOT RUN | NOT RUN | 無預覽資料匯出 |
| 真實相機下重測原 ms proxy 80–110ms 情境的 Resize | NOT RUN | NOT RUN | 抵達間隔／成功率／p95 |

F2 提供鍵盤開關選單；朝向標籤顛倒時先記錄實際手別，再於追蹤面板使用「朝向校正」，不得把未校對結果當真人通過。自動化的合成 landmarks 只驗證程式流程。
