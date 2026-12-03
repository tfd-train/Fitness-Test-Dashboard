# 體能測驗儀表板

臺北市政府消防局訓練中心「訓練管理整合平台」子系統。

- 線上版：https://tfd-train.github.io/Fitness-Test-Dashboard/
- 平台入口：https://tfd-train.github.io/Training-Management-Platform/
- 成績來源：[體能成績管理](https://tfd-train.github.io/Fitness-Record/)

## 資料來源

開啟時自動同步「體能成績管理」的各期成績：

1. 讀取 Fitness-Record 的 `react-migration/src/config/dataSources.js`（試算表清單）與 `lib/legacyTables.js`（單位對照）。
   先走 GitHub API，受限時改走 jsDelivr；兩者都失敗時使用頁面內建的備援清單。
2. 依清單讀取各 Google 試算表（需設為「知道連結的任何人可檢視」），每一期成為「測驗紀錄」中的一筆，預設顯示最新一期。

因此在體能成績管理新增期別後，本儀表板會自動跟上，不需修改。
仍可另行匯入 Excel／CSV，匯入的資料只存在使用者瀏覽器（localStorage）。
