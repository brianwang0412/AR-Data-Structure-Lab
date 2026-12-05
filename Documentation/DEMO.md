# 從空白手動展示

所有步驟可用食指移動、捏合按鈕或物件、有效張開釋放完成；欄位用實體鍵盤輸入後 Enter 離開焦點。原生選單可用捏合逐項切換。側欄頂部有捲動鍵。滑鼠只作排錯；不算核心手勢驗收。

## 三個 Array

選 FixedArray、填容量與名稱，建立空容器三次；標題是拖動容器的命中區。使用容器清單選取，各自保有 A1/A2/A3、Row、Column。將值填入欄位，Set 空格；Access 讀指定 index。使用 Move 把自由 token 拖向空格，ghost 吸附後釋放；占用格不覆蓋，須明確 Replace/Swap。Resize 模式：先張開雙手，再雙手捏合，分開/靠攏，兩手都有效釋放才提交。失去任一手會取消。Fixed 提示配置新儲存與 copy；縮減仍有資料的尾格會拒絕。Dynamic append 超容量倍增；size 和 capacity 分開。

## List / Stack / Queue

建立三種 List，使用新增頭/尾或 Insert Before/After。Select 節點後 Connect 到另一節點代表合法插入/重排；Doubly 箭頭雙向，Circular 回頭；斷邊需確認並把指定節點移至 staging。Move 節點只改位置。

建立容量 3 的 Stack，依序 Push 10、20、30，Pop 結果應 30、20、10；第四次 Underflow。Queue 同步驟 Enqueue/Dequeue 應 10、20、30；先移出兩筆後再加入可觀察 head/rear wrap。取出可保留為自由 token。不可任意取中間節點。

## Tree / BST / Graph

General/Binary：建立 Root A，新增 staging B、C、D、E、F。Select A，Connect 模式捏合來源，拖向 B，釋放；也可在目標選單選 B 後明確 Connect。依同樣步驟建立 A→C、B→D、B→E、C→F。Binary 在新增每邊前明確選 L/R；占用 port 或 cycle 應紅色提示並拒絕。AutoLayout 是拓撲的視覺排列。確認刪 B 會刪 B/D/E；確認 Disconnect A→B 則把 B/D/E 與內部邊保留於新容器。

BST 依序輸入 50,30,70,20,40,60,80；新增會顯示比較路徑。刪 50 後 Root 應為 successor 60，中序嚴格遞增；重複 key 拒絕。手動 staging 接邊也檢查祖先界。

Graph 建立 A、B、C，Connect 可建立任意 cycle；Undirected A—B 與 B—A 重複，Directed 可同時 A→B / B→A。反向邊分別可選取並改 label/note、Mark/Unmark；Reverse 遇已存在反向邊拒絕。Monitor 檢查 adjacency 的 source row / target column。

## 手動 DFS / BFS

用前述 A-B/A-C/B-D/B-E/C-F 樹，Select A → DFS。依講者決定逐次 Discover、Push、Current、Visit、Pop、Backtrack；示例首次 Visit A B D E C F。Reset Teaching 後選 A → BFS，逐次 Discover、Enqueue、Dequeue、Current、Visit；示例 A B C D E F。這些序列只寫於操作手冊與測試，沒有內建播放按鈕。加入 frontier 不等於 Visit，Mark 不等於 Visit。Reset Teaching 保留一般 marks；Reset Marks 不改拓撲。教學 session 存在時不能改拓撲。

## 雙視窗實機驗收

由真人實體點擊 Open Monitor，確認開成兩個 OS 視窗，放在同一螢幕各自移動縮放。若成分頁，拖出成視窗。Monitor 不開相機、不接受資料命令；視角與 Orbit 是本地。檢查 revision、age、索引、指標、矩陣、教學 Stack/Queue/Visit/log。關主頁應顯 STALE；重載主頁產生新 session，需由新主頁再次配對。
