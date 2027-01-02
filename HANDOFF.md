# Windows 定制版更新交接

## 1. 当前总目标与验收标准

仅在软件有改动时通过 `haotemans/cockpit-tools` 的 GitHub Actions 编译并签名发布，核对版本和更新清单后，由用户在「设置 → 关于 → 检查更新」完成更新。

## 2. 已完成改动清单

- `558856404` 合并上游 `v1.7.2`（`1398996c2`）。用 `git diff --stat 558856404^1 558856404` 查看完整合并清单。保留自定义 `README.md`、`scripts/check_locales.cjs` 及已移除的语言包策略。保留 `src/locales/zh-CN.json`、`en.json`、`en-US.json`。
- 合并时适配了 `src/App.tsx`、`src/components/codex/CodexModelProviderManagerView.tsx`、`src/components/layout/{ClassicDashboard.tsx,ClassicSideNav.tsx,ClassicSideNav.css,useSideNavEntries.ts}`、`src/components/workspace/{WorkspaceHome.tsx,WorkspaceNav.tsx,WorkspaceRendering.test.ts}`、`src/pages/CodexAccountsOverviewPanel.tsx`。保留两个工作台的本地 Token 汇总及 Codex 总览，去掉经典布局中的推广入口。
- `40cda289b` 在 `src-tauri/tauri.conf.json` 配置独立更新公钥和两个清单地址。`src/utils/updaterReleaseNotes.ts` 的 `resolveUpdaterDownloadUrl` 限定本仓库，`src/pages/settings/SettingsAboutPanel.tsx` 标明来源，`tests/linuxUpdateProgress.test.ts` 校验手动链接，`README.md` 说明更新方式。
- `.github/workflows/custom-updater.yml` 每 4 小时检查正式发布，也可手动触发。`scripts/custom-updater/prepare.cjs` 的 `needsRelease` 与 `mergeCandidate` 检查版本并在临时索引合并。`guard.cjs` 验证定制项，`unsigned.json` 让编译任务无需签名凭据，`setup-signer.sh` 独立准备签名工具，`manifests.cjs` 生成更新清单，`publish.sh` 校验后发布。测试在同目录 `prepare.test.cjs` 和 `manifests.test.cjs`。
- `71b0f11d2` 优化上述工作流和准备脚本。调整 `.github/workflows/{build-matrix.yml,release.yml,warm-macos-release-cache.yml}`，保留推送预检，减少分叉仓库的重复构建。
- `AGENTS.md` 第 2.2 节规定了文档提交和软件更新流程。`README.md` 区分首次安装和后续更新。`scripts/custom-updater/prepare.cjs` 的 `protectedPaths` 保护这两份文档和 `HANDOFF.md`，相关测试见同目录的 `prepare.test.cjs`。

## 3. 已运行验证与真实结果

本次仅清理文档。已用 Node.js 核对两份文档的更新规则、旧指令清理结果、本地链接和交接章节。`git diff --check`、`node scripts/custom-updater/guard.cjs` 和 `node scripts/check_locales.cjs` 均通过。未编译、发布或下载。

### 历史云端验证

- [云端回归测试](https://github.com/haotemans/cockpit-tools/actions/runs/52664827356)通过。Linux 1,437 项、发布脚本 106 项通过，Windows 1,436 项通过、1 项 WSL 测试跳过。[CodeQL 分析](https://github.com/haotemans/cockpit-tools/actions/runs/52664827355)运行成功。
- 重新启用分叉仓库的 Actions 后，`HTTP 422` 已解决。[定制版同步检查](https://github.com/haotemans/cockpit-tools/actions/runs/52638537669)识别到相同版本，按预期跳过编译和发布。

### v1.7.2 历史验收

- `node scripts/check_locales.cjs`、`node scripts/custom-updater/guard.cjs` 和 `actionlint` 通过。相关前端测试 67 项通过，补充经典布局测试后单独重跑工作台渲染测试 24 项通过。`npm run test:release` 共 102 项，100 通过、2 跳过。
- 用独立浅克隆执行准备脚本，能识别官方版本。合并测试验证正常合并、已移除语言包、冲突停止。发布后再运行准备脚本，同版本跳过。
- 已核对 v1.7.2 的签名、发布文件摘要和更新清单。软件内「设置 → 关于 → 检查更新」实测返回「已是最新版本 v1.7.2」，来源为 `haotemans/cockpit-tools`。当时系统安装记录仍显示 1.7.0，桌面和开始菜单快捷方式均指向同一程序。

## 4. 未完成事项与下一步第一条指令

本次没有待发布的软件改动。下次按 [AGENTS.md 第 2.2 节](AGENTS.md#22-文档修改与软件内更新)处理。

1. 用 `git status -sb` 和 `git diff` 检查工作区，核对待推送的全部提交。若整次推送仅涉及文档，在提交说明中加入 `[skip ci]`，正常提交、推送并核对远端后结束。不编译、不发布、不下载。
2. 软件有改动时，完成相关检查并推送到 `main`，只通过本仓库的[定制版同步与发布](.github/workflows/custom-updater.yml)工作流在 GitHub Actions 编译和签名。跟踪运行至结束，遇到合并冲突先解决并验证，禁止强制覆盖。云端受阻或同版本跳过时，如实说明未发布的原因。
3. 发布成功后核对远端标签、版本、签名和更新清单，确认更新指向本仓库。由用户在「设置 → 关于 → 检查更新」安装，不手动替换本机程序。

## 5. 关键约束与已排雷结论

- 官方和定制仓库采用相同版本号但不同提交。准备脚本从上游仓库显式拉取正式标签，用 `FETCH_HEAD` 定位提交。勿将定制仓库自己的标签当作上游版本。
- 不要重建签名密钥或添加官方更新备用地址。签名环境仅允许 main。签名私钥备份由本机 Windows 用户保护，不能放进仓库、日志或对话。
- 禁止本机编译。本机只做脚本检查和不触发编译的测试。保留用户的账号、配置和原程序备份。
- 如果再次出现分叉用量暂停，在登录维护者账号的 Actions 首页查看专用恢复按钮，普通权限开关无效。不要未经许可代用户提交支持工单。
