# 桃連區模考落點分析（GitHub Pages 版）

純靜態網站，不需要伺服器，也不需要 API 金鑰。照片與 PDF 在使用者的瀏覽器辨識。

## 檔案
| 檔案 | 用途 |
|---|---|
| index.html | 頁面 |
| style.css | 版面（手機、電腦） |
| app.js | 四步驟、分析、比較、下載 |
| ocr.js | 本機辨識 |
| config.js | 選用後端網址（預設空白） |
| worker/worker.js | 選用的雲端辨識後端 |

## 部署到 GitHub Pages（建議用電腦）
1. 解壓縮下載的 zip。
2. 登入 github.com，右上角「+」→「New repository」，取名（例如 `exam`），選 Public，按「Create repository」。
3. 在新儲存庫頁面點「uploading an existing file」。
4. 把資料夾**裡面的**檔案與 `worker` 資料夾拖進去（index.html 要在最上層），按「Commit changes」。
5. 進「Settings」→ 左側「Pages」。
6. Source 選「Deploy from a branch」，Branch 選 `main`、資料夾 `/ (root)`，按「Save」。
7. 等幾分鐘，網址是 `https://你的帳號.github.io/exam/`。

原本已有儲存庫：上傳同名檔案覆蓋即可，再重新整理網頁（必要時清除快取）。

公開儲存庫只放程式，**不要上傳任何成績單、備份檔或 CSV**。

## 使用方式
1. **上傳**：選考次，拍照、上傳圖片、PDF、Excel、CSV，或貼上文字。
2. **核對**：逐格檢查，按「確認無誤」才會加入。
3. **個人分析**：落點、志願、加強方向、兩次比較。
4. **全班與下載**：下載個人 PDF（zip）或合併 PDF。

## 讓辨識更準
- 拍「全班總表」，表頭要有座號、姓名、國文、數學、英語、社會、自然、寫作。
- 正面拍、填滿畫面、光線均勻、不要反光。
- 學校若有 Excel 檔，直接上傳最準。
- **中文姓名較容易認錯**，請務必核對。手寫成績單不適用本機辨識。
- 第一次辨識要下載模型，需連網；舊手機速度較慢。

## 常見問題
- **LINE、FB 內建瀏覽器無法下載或拍照**：改用 Safari 或 Chrome 開啟。
- **HEIC 開不了**：電腦瀏覽器通常不支援，請改存 JPG。
- **換裝置資料不見**：先在舊裝置「下載備份」，再到新裝置「還原備份」。Claude 版的備份檔也能還原到這裡。
- 網頁會從 cdnjs 與 jsDelivr 載入程式庫，學校網路若封鎖這兩個網域會無法運作。

## 選用：雲端 AI 辨識
本機辨識不夠用時才需要。**會產生 API 費用，照片（含學生姓名與成績）會傳到 Cloudflare 與 Anthropic，請先確認符合學校個資規定。**

1. 在 console.anthropic.com 建立 API 金鑰，並設定用量上限。
2. 登入 dash.cloudflare.com →「Workers & Pages」→ 建立 Worker（選 Hello World 範本）→ Deploy。
3. 「Edit code」，貼上 `worker/worker.js` 全部內容 → Deploy。
4. Worker 的「Settings」→「Variables and Secrets」新增：
   - `ANTHROPIC_API_KEY`（Secret）
   - `ACCESS_CODE`（Secret，自訂一組長密碼）
   - `ALLOWED_ORIGIN`（`https://你的帳號.github.io`，不含路徑與結尾斜線）
   - `MODEL`（選填）
5. 把 Worker 網址填入 `config.js` 的 `BACKEND_URL` 並提交。
6. 網頁「上傳」頁勾選雲端辨識，輸入存取碼。

API 金鑰只能放在 Worker，**絕不可寫進 config.js 或其他前端檔案**。

## 注意
落點門檻是補教業者的參考值，不是官方標準，請用輔導室資料在「門檻設定」修正。
