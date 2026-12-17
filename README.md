# configonlyme

个人代理客户端配置托管：私有仓库存源文件，GitHub Actions 同步到 Secret Gist，客户端拉 Gist raw 链接永远是最新版。

## 文件

- `Whisper-full.js` — Clash/Mihomo 覆写脚本（订阅只取节点 + 机场专用 DNS，其余配置脚本写全，IPv6 写死关闭）
- `shadowrocket.conf` — Shadowrocket 配置（rev8，MetaCubeX 规则集版，MagicRule 限流时的整包备份）

两文件均不含节点、密码、订阅链接，可安全同步到 Secret Gist（知道链接的人能看，别外传链接）。

## 更新流程

1. 改仓库里的文件并 push 到 main
2. Actions 自动把两文件同步到 Secret Gist
3. 客户端刷新：Clash 重新拉脚本/配置，Shadowrocket 重新下载配置

## 首次设置（一次性）

1. 建一个 Secret Gist，里面先放两个同名占位文件：`Whisper-full.js`、`shadowrocket.conf`
2. 仓库 Settings → Secrets and variables → Actions，加两个 secret：
   - `GIST_ID`：Gist 链接末尾的 ID
   - `GIST_TOKEN`：复用 testonlyme/rejectonlyme 那个有 gist 权限的 token
3. 把 `sync.yml` 放到 `.github/workflows/sync.yml`（手动粘贴）
4. Actions 页手动 Run workflow 一次，确认 Gist 内容被更新
5. 客户端改用 Gist raw 链接：
   - `https://gist.githubusercontent.com/liucainiao/<GIST_ID>/raw/Whisper-full.js`
   - `https://gist.githubusercontent.com/liucainiao/<GIST_ID>/raw/shadowrocket.conf`
