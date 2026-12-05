# 實機驗收表 — 全部 NOT RUN

目標：SDD 指定的 Windows 11、i7-13700H / RTX 4060 Laptop / Iris Xe、單一內建 Webcam，Chrome 與 Edge 各一輪。未推測 RAM。自動化使用本機瀏覽器，不代表硬體、Webcam 或真人手勢已通過。

| 操作 | Chrome | Edge | 記錄欄 |
|---|---|---|---|
| 真人實體點 Start、授權、確認沒有 audio | NOT RUN | NOT RUN | 解析度/實際裝置 |
| 兩手21點骨架、鏡像、左右手核對、letterbox/resize/DPR | NOT RUN | NOT RUN | 對齊誤差 |
| 快速捏合、交叉、遮住一手/兩手、不誤 release | NOT RUN | NOT RUN | 誤提交次數 |
| 150ms stale、恢復重新張手、Esc/輸入焦點/失焦取消 | NOT RUN | NOT RUN | 恢復方法 |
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
