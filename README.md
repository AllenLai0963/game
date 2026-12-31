# game

Allen 的遊戲網站：https://allenlai0963.github.io/game/

| 位置 | 內容 |
| --- | --- |
| `index.html`、`sw.js`、`manifest.webmanifest`、`icon-*.png`、`img/` | 首頁「Allen官方發佈頁面」，左右滑動選遊戲 |
| `wuxia/` | 《歸雲劍影錄》（原始碼在 guiyun-wuxia） |
| `shixing/` | 《噬星》離線版（原始碼在 devourer-star，用 `build_offline.py` 打包） |
| `guitar/` | 吉他譜編輯器離線版（公開版不含任何現成歌曲） |
| `moxing/` | 《墨行者》水墨動作遊戲（字型已內嵌，離線可玩） |
| `wheatkeep/` | 《麥穗堡守城記》離線版（原始碼在 wheatkeep-3d，用 `build_offline.py` 打包） |
| `gomoku/` | 《雙人五子棋》；同一台可離線玩，連線對戰走公共 MQTT 轉送站（`mqtt.min.js`），不需要後台 |
| `atom/` | 《原子人》第 1 關（原始碼在 atom-human，用 `build.py --site` 打包） |
| `api/`、`vercel.json` | 後台，目前只有《歸雲劍影錄》使用 |

**更新遊戲時，檔案要放進各自的資料夾，不要放在根目錄**，否則會蓋掉首頁。

玩家的紀錄存在瀏覽器的 localStorage，同一個網域共用，所以遊戲換資料夾不會影響紀錄。

每個遊戲資料夾都有自己的 `sw.js`，打開首頁一次就會把所有遊戲（外部連結的除外）存進裝置，之後沒有網路也能玩。
