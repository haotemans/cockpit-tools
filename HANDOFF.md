# Windows 定制版更新交接

## 1. 当前总目标与验收标准

应用只由 `haotemans/cockpit-tools` 的 GitHub Actions 编译，手动编译按指定提交下载并校验 Windows x64 便携包，正式更新继续同步上游稳定版、签名并供软件内安装。

## 2. 已完成改动清单

- `558856404` 合并上游 `v1.7.2`（`1398996c2`）。用 `git diff --stat 558856404^1 558856404` 查看完整合并清单。保留自定义 `README.md`、`scripts/check_locales.cjs` 及已移除的语言包策略。保留 `src/locales/zh-CN.json`、`en.json`、`en-US.json`。
- 合并时适配了 `src/App.tsx`、`src/components/codex/CodexModelProviderManagerView.tsx`、`src/components/layout/{ClassicDashboard.tsx,ClassicSideNav.tsx,ClassicSideNav.css,useSideNavEntries.ts}`、`src/components/workspace/{WorkspaceHome.tsx,WorkspaceNav.tsx,WorkspaceRendering.test.ts}`、`src/pages/CodexAccountsOverviewPanel.tsx`。保留两个工作台的本地 Token 汇总及 Codex 总览，去掉经典布局中的推广入口。
- `40cda289b` 在 `src-tauri/tauri.conf.json` 配置独立更新公钥和两个清单地址。`src/utils/updaterReleaseNotes.ts` 的 `resolveUpdaterDownloadUrl` 限定本仓库，`src/pages/settings/SettingsAboutPanel.tsx` 标明来源，`tests/linuxUpdateProgress.test.ts` 校验手动链接，`README.md` 说明更新方式。
- `.github/workflows/custom-updater.yml` 每 4 小时检查正式发布，也可手动触发。`scripts/custom-updater/prepare.cjs` 的 `needsRelease` 与 `mergeCandidate` 检查版本并在临时索引合并。`guard.cjs` 验证定制项，`unsigned.json` 让编译任务无需签名凭据，`setup-signer.sh` 独立准备签名工具，`manifests.cjs` 生成更新清单，`publish.sh` 校验后发布。测试在同目录 `prepare.test.cjs` 和 `manifests.test.cjs`。
- `71b0f11d2` 优化上述工作流和准备脚本。调整 `.github/workflows/{build-matrix.yml,release.yml,warm-macos-release-cache.yml}`，保留推送预检，减少分叉仓库的重复构建。
- `3bfb46d1d` 修复 `scripts/release/build_windows_portable.cjs` 的 `collectPortableFiles`，并更新 `scripts/release/build_windows_portable.test.cjs`。便携包补齐 25 个映射资源。此提交对应已发布的定制版标签 `v1.7.2`。
- `AGENTS.md` 清理会话限制并明确只走云端。`scripts/custom-updater/prepare.cjs` 的 `protectedPaths` 和 `prepare.test.cjs` 保留本仓库的开发规则与交接文件。
- `.github/workflows/windows-portable.yml` 在 Windows 托管机上执行定制检查、中文检查、测试、编译和打包。`scripts/custom-updater/cloud-build.cmd` 和 `cloud-build.cjs` 提供手动触发、按运行编号续接和校验下载，使用方法见 `README.md`。测试在 `scripts/custom-updater/cloud-build.test.cjs`。

## 3. 已运行验证与真实结果

- 本次 `actionlint` 检查两个工作流通过。`node --test scripts/custom-updater/*.test.cjs scripts/check_locales.test.cjs` 的 9 项测试通过，含模拟触发、暂停和续接。中文文案和定制保护检查通过。用旧运行编号实测拒绝不匹配的提交。`--release` 已下载并核对既有 v1.7.2 的 MSI 及签名文件摘要。
- 本次手动触发 Windows 编译仍返回 `HTTP 422: Actions has been disabled for this repository.`，未产生新运行。曾误启动本机编译，已终止，未替换软件。下列本机编译记录仅说明历史版本来源。

### v1.7.2 历史验收

- `npm run typecheck`、`npm run build`、`node scripts/check_locales.cjs`、`node scripts/custom-updater/guard.cjs`、`actionlint` 和两份 shell 脚本的 `bash -n` 都通过。发布预检实际包含 `cargo check`，有警告但完成。相关前端测试 67 项通过，补充经典布局测试后单独重跑工作台渲染测试 24 项通过。`npm run test:release` 共 102 项，100 通过、2 跳过。
- 用独立浅克隆执行准备脚本，能识别官方版本。合并测试验证正常合并、已移除语言包、冲突停止。发布后再运行准备脚本，同版本跳过。
- 本机执行 `node scripts/tauri.cjs build --ci --bundles msi,nsis --config scripts/custom-updater/unsigned.json`，两种安装包构建成功。三个包都已签名，用更新器同款验签库验证成功并确认修改后拒绝。GitHub 发布页 10 个文件的摘要均匹配。公开下载三个清单和 MSI 成功。
- 已用公开 MSI 解出的文件切换桌面端和 CLI，所装 27 个文件均与 MSI 一致。桌面、开始菜单均指向同一程序。软件内「设置 → 关于 → 检查更新」实测返回「已是最新版本 v1.7.2」，来源为定制仓库。系统安装记录仍显示 1.7.0，原因是本次只替换了应用文件，未运行系统安装器。
- **未完成 GitHub 托管执行**。触发多次均返回 `HTTP 422: Actions has been disabled for this repository.`。仓库 Actions 权限显示开启且工作流为 active，网页另有分叉用量暂停提示，定制工作流运行记录仍为 0。本次首版由本机编译并发布。

## 4. 未完成事项与下一步第一条指令

1. 在项目根目录运行 `node scripts/custom-updater/cloud-build.cjs`。若返回 422，维护者登录 [Actions](https://github.com/haotemans/cockpit-tools/actions) 查看重新启用提示，若没有恢复入口，由仓库所有者联系 [GitHub Support](https://support.github.com/)。恢复后重试，不能改用本机编译。
2. 记录运行编号和提交，断线后在同一提交运行 `node scripts/custom-updater/cloud-build.cjs --run 运行编号`。核对 `target/cloud-build/runs/<运行编号>/` 中的 ZIP、SHA-256 和包内桌面程序、CLI、资源及便携标记。不要把旧版 MSI 或其他运行的文件作为本次交付。
3. 需要同步上游正式版时再检查 `custom-updater.yml`。同版本跳过，发布前核对合并结果、签名、远端标签与清单。合并冲突需人工解决，禁止强制覆盖。

## 5. 关键约束与已排雷结论

- 官方和定制仓库采用相同版本号但不同提交。准备脚本从上游仓库显式拉取正式标签，用 `FETCH_HEAD` 定位提交。勿将定制仓库自己的标签当作上游版本。
- 不要重建签名密钥或添加官方更新备用地址。签名环境仅允许 main。签名私钥备份由本机 Windows 用户保护，不能放进仓库、日志或对话。
- 当前自动检查与提醒开启，后台自动安装关闭。更新时保留用户的账号、配置和原程序备份。桌面端需要 MSI 更新清单，便携 ZIP 仅用于手动更新。
- 本次受限的是托管执行，代码推送、发布与下载均正常。不要重复切换普通 Actions 权限，也不要未经许可代用户提交支持工单。
