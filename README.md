# 親情重量測量系統｜2026《無人簽收 UNCLAIMED》

## 檔案
index.html／style.css／script.js（主程式）、manifest.json（主畫面設定）、sw.js（離線快取）、icons/（圖示）

## 常用修改（script.js 最上方 CONFIG）
- lifespan：情境模擬基準（目前 85）
- specialYears：年齡已達基準時的換算年數（目前 1，即「接下來的一年」）
- idleResetSec／idleWarnSec：閒置自動返回秒數（90）／提示提前秒數（10）
- mealOptions：共餐頻率選項與「一年約吃幾頓」；mealNA：「尚未計量」
- 配色與字體：style.css 最上方 :root
- ★ 修改任何檔案後，請把 sw.js 的 VERSION 改成新版本號（如 v1.0.1），否則 iPad 可能繼續使用舊快取

## 本機測試
VS Code 安裝 Live Server → 對 index.html 按右鍵 → Open with Live Server。（離線功能需 http://localhost 或 https 才會啟用）

## 部署到 GitHub Pages（Organization 底下的 Repository）
1. 在 Organization 建立 Repository（例如 unclaimed-scale），Public（若為私有 repo 需付費方案才能啟用 Pages）。
2. 解壓縮 ZIP，把「資料夾裡的所有檔案」上傳到 Repository 根目錄（index.html 必須在根目錄，不要多包一層資料夾）。
3. Settings → Pages → Source：Deploy from a branch → Branch：main、資料夾 /(root) → Save。
4. 約 1–2 分鐘後網址為 https://組織名稱.github.io/Repository名稱/ （必須是 https，離線功能才會運作）。
5. 更新網站：修改檔案 → 更新 sw.js 的 VERSION → 上傳覆蓋 → 展場 iPad 連網開啟一次即可更新（回到待機首頁時會自動載入新版）。

## iPad 加入主畫面與離線使用
1. 展場 iPad 連上網路，用 Safari 開啟上述網址，等待約 5 秒讓快取完成。
2. 點分享按鈕 → 加入主畫面 → 加入。之後從主畫面圖示開啟，即為無網址列的全螢幕模式。
3. 從主畫面圖示開啟一次，確認可完整操作。
4. 設定 → 顯示與亮度 → 自動鎖定：永不。設定 → 輔助使用 → 引導取用，鎖定單一 App。
5. 關閉「通知」與「勿擾」以外的干擾（建議開啟勿擾模式）。

## 離線測試步驟
1. 連網開啟網頁一次（確認已完成上述步驟）。
2. 開啟 iPad 飛航模式（並確認 Wi‑Fi 已關閉）。
3. 完全關閉 App（上滑關閉），再從主畫面圖示重新開啟。
4. 完整操作一遍：輸入 → 測量 → 結果 → 「如果，我們再多吃幾頓飯呢？」→ 結束測量。
5. 全部正常即可。若白畫面，代表尚未成功快取，請連網重新開啟一次再試。
（電腦上可用 Chrome 開發者工具 → Application → Service Workers → 勾選 Offline 測試。）

## 隱私
不蒐集、不儲存、不傳送任何輸入資料；所有資料只存在記憶體，結束測量或自動重置即清除。

## 響應式排版（v1.0.9）
- 手機（寬度 600px 以下）：內容依序直向排列，允許垂直捲動；按鈕皆 ≥ 44px。
- 平板／電腦：維持單一畫面；報告頁兩個數據區塊並排。
- 切換頁面時自動回到頂端；使用動態視窗高度（dvh）與 Safe Area。
- v1.0.9：登記頁新增「返回首頁 / BACK TO HOME」次要按鈕，點擊後清空輸入並回到待機首頁（不重新載入網頁）。
