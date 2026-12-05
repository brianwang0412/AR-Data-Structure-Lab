# 實驗資料

目前只有空白欄位範本，沒有實機實驗數據。不可將自動化測試數字當成真人結果。

依 SDD §11：明亮/昏暗/複雜背景 × None/Gamma/CLAHE；Raw/EMA/OneEuro 各靜止 10 秒；固定/正規化捏合；snap 開/關，每條件建議 20 次。

記錄 browser/解析度/距離/照明/threshold，手動標記成功與誤觸。沒有人工真值不計 F1。延遲是 capture→render 同 performance.now 時基的軟體 proxy，不是光學端到端。
