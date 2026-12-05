# 測試輸入

測試透過公開命令逐筆建立容器與 A–F 節點，沒有預先填入走訪結果供產品播放。

`tests/e2e/gesture.spec.ts` 明確標示 MOCK：Canvas captureStream 與合成 landmarks 只在 Playwright 的 addInitScript 中替換輸入，產品原始碼沒有測試後門。
`worker.spec.ts` 與模型 API smoke 使用真正本地模型、CPU/WASM 與 OpenCV，但影像是明確合成的空白影格，不能用來驗收真人追蹤品質。`fallback.spec.ts` 明確合成相機並故意讓 Worker 失敗，主執行緒 fallback 仍執行真正模型。

真人錄影、手部資料與實機研究 CSV 目前均不存在；不可把這些測試輸入當成真人資料。
