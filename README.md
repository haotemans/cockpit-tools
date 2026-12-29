# Cockpit Tools

[English](README.en.md) · [Português (BR)](README.pt-br.md) · [한국어](README.ko.md)

Cockpit Tools 是一个面向 AI 开发工具的桌面账号管理器。它把账号、额度、客户端启动和本机服务集中到一个界面中，适合需要在多个账号或多个开发工具之间切换的个人用户。

## 主要能力

- 统一保存和管理多个平台账号，支持授权、令牌、文本和 JSON 等导入方式
- 查看额度、套餐、重置时间和近期用量，并按需刷新
- 切换账号后启动或重启目标客户端
- 为需要隔离配置的客户端创建多开实例
- 管理 Codex 本机 API 服务、账号池、模型供应商和请求记录
- 提供定时唤醒、额度趋势、账号标签和分组等辅助功能
- 提供 `cockpit-cli`、本机 MCP 和 `cockpit-local` 技能，方便脚本或 AI 客户端调用

## 支持的平台

平台能力取决于系统、客户端版本和平台自身的授权方式。部分平台需要先在本机安装官方客户端或 CLI。

| 类别 | 平台 |
| --- | --- |
| AI 开发客户端 | Antigravity IDE、Codex、Claude、GitHub Copilot、Windsurf、Kiro、Cursor、Zed、ZCode |
| 供应商和终端工具 | Grok CLI、CodeBuddy、CodeBuddy CN、Qoder、Qoder CN、Trae 系列、MiniMax Code |
| 桌面与聚合工具 | Gemini 桌面版、T3 Code、WorkBuddy AI、Orca |

## 安装

### Windows x64 定制版

从[本仓库的发行页](https://github.com/haotemans/cockpit-tools/releases/latest)下载。首次切换时，原先用 MSI 的继续安装 MSI，原先用当前用户安装程序的选择 `-setup.exe`。进入「设置 → 关于」确认显示 `haotemans/cockpit-tools`，以后点「检查更新」即可。便携版需要手动解压 ZIP。

[同步与发布](https://github.com/haotemans/cockpit-tools/actions/workflows/custom-updater.yml)每 4 小时检查一次上游正式版，也可手动运行。同版本跳过。工作流先在独立 Git 索引中合并，再运行定制检查、Windows 构建和独立签名。合并冲突时请在本地合并对应官方标签并解决冲突，测试后推送到 `main`，重新运行工作流。新的发行包通过核对后才会成为最新版。

同步保留本仓库的工作流、发布脚本、此说明、`AGENTS.md`、`HANDOFF.md`、中文检查和已经移除的语言包。维护时单独审阅这些文件的上游改动。签名环境 `windows-updater` 仅允许 `main`，使用环境密钥 `COCKPIT_UPDATER_KEY`。不要随意更换公钥，已安装的客户端只接受对应密钥的签名。

#### 手动云端编译并下载

在本机准备好 Git、Node.js 和已登录的 GitHub CLI，推送要编译的提交到本仓库 `main`。双击 [cloud-build.cmd](scripts/custom-updater/cloud-build.cmd)，或在项目根目录运行以下命令。

```powershell
node scripts/custom-updater/cloud-build.cjs
```

脚本核对工作区和远端提交，触发 [Windows x64 云端编译](https://github.com/haotemans/cockpit-tools/actions/workflows/windows-portable.yml)，等待指定运行完成。下载后核对 SHA-256，文件保存在 `target/cloud-build/runs/<运行编号>/`。同版本也能编译。便携 ZIP 保留 7 天，不发布、不安装，也不会在本机编译。

- 连接中断时，在同一提交上给命令加 `--run 运行编号`，可继续跟踪并下载。
- 只需最新正式版 MSI 和签名时，加 `--release`，文件保存在 `target/cloud-build/releases/<版本>/`。此选项不启动编译。
- 如果 GitHub 返回 `Actions has been disabled for this repository`，请维护者登录 [Actions 页](https://github.com/haotemans/cockpit-tools/actions)查看恢复提示，恢复后重新执行。

### 其他系统

macOS 和 Linux 可在[原项目发行页](https://github.com/jlcodes99/cockpit-tools/releases)下载官方版本，定制更新通道目前只提供 Windows x64。

Windows 需要 Microsoft Edge WebView2 Runtime。便携版更新时，请退出旧版本后完整解压新压缩包，再从新目录启动。

当前 Linux 构建主要按 Ubuntu 24.04 LTS 验证。需要自行构建时，参阅 [Ubuntu 24.04 编译指南](docs/build-wsl2-ubuntu24.md)。

### macOS 使用 Homebrew

```bash
brew tap jlcodes99/cockpit-tools https://github.com/jlcodes99/cockpit-tools
brew install --cask cockpit-tools
```

## 快速开始

1. 启动 Cockpit Tools，在平台目录中选择需要管理的客户端。
2. 添加账号或导入已有账号资料。首次授权按平台页面完成登录。
3. 打开账号详情确认套餐和额度，再执行刷新、切换或启动操作。
4. 需要 Codex 本机服务时，进入 API 服务页面添加成员和访问 Key，再把客户端连接到本机地址。
5. 需要脚本或 AI 客户端调用时，在设置的命令行工具页面安装 `cockpit-cli`，或复制 MCP 配置和技能文件。

Codex 的高级用法可以从 [文档索引](docs/README.md) 进入，包括本机 API 服务、原生下一步预测、远程服务和 Windows 沙箱恢复说明。

## 命令行

桌面端安装包可能附带 `cockpit-cli`。也可以在仓库中直接运行：

```bash
cargo run --locked --package cockpit-cli -- list codex --json
cargo run --locked --package cockpit-cli -- switch codex "账号 ID" --json
```

启动桌面端后，可以使用 CLI 查询平台和账号、刷新额度、切换账号、管理 Codex API 服务成员，以及运行支持的诊断任务。命令输出使用 JSON 时便于脚本处理，失败会通过非零退出码和标准错误返回。

本机 MCP 使用 CLI 的 `mcp` 子命令。安装 CLI 后，可以在 AI 客户端中配置：

```bash
codex mcp add cockpit-tools -- "/绝对路径/cockpit-cli" mcp
```

完整命令和技能说明见 [cockpit-local 技能](skills/cockpit-local/SKILL.md)。

## 项目结构

```text
src/                  React 前端和界面组件
src-tauri/            Tauri 宿主、桌面能力和本机服务
crates/cockpit-core/  前后端共享的 Rust 业务逻辑
crates/cockpit-cli/   命令行工具
resources/            模型目录、价格和第三方许可证
scripts/              开发、测试和发布脚本
tests/                前端、集成和回归测试
docs/                 使用指南、设计记录、发布资料和历史文档
```

根目录中的 `announcements.json` 和 `remote-config.json` 会被桌面端和构建流程直接读取，请保留在根目录。`dist/`、`target/` 和 `node_modules/` 属于生成或依赖目录，不纳入版本控制。

## 本地开发

### 环境要求

- Node.js 18 或更高版本
- npm 9 或更高版本
- Rust stable 以及 Tauri 对当前操作系统的依赖

### 安装依赖与启动

```bash
npm install
npm run tauri:dev
```

仅调试前端时，可以使用：

```bash
npm run dev
```

### 常用检查

```bash
npm run typecheck
npm test
npm run test:release
npm run test:rust
npm run build
```

发布流程和打包注意事项见 [发布流程](docs/release-process.md) 与 [Tauri 编译与打包规范](docs/TAURI_BUILD_GUIDE.md)。提交代码前请阅读 [贡献指南](CONTRIBUTING.md)。

## 数据与安全

Cockpit Tools 会读取和写入本机客户端配置、账号资料、授权状态以及服务日志。实际网络请求由对应的官方服务、用户配置的供应商或本机网关发起。使用前请确认相关服务条款和账号权限。

请注意以下事项：

- 不要把 OAuth 回调、Refresh Token、API Key、Cookie 或完整账号导出文件发到公开 issue 或聊天中
- 分享日志和截图前先删除邮箱、路径、IP、令牌和请求正文
- 使用多开、代理或本机 API 服务前，先为重要配置建立备份
- 漏洞请按 [安全策略](SECURITY.md) 私下报告

## 文档与变更记录

- [文档索引](docs/README.md)
- [中文变更记录](CHANGELOG.zh-CN.md)
- [English changelog](CHANGELOG.md)
- [贡献指南](CONTRIBUTING.md)
- [安全策略](SECURITY.md)

## 致谢

项目参考并使用了多个开源项目，包括 [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI)、[CC Switch](https://github.com/farion1231/cc-switch)、[Mihomo](https://github.com/MetaCubeX/mihomo) 和 [Electron](https://github.com/electron/electron)。各组件的许可证和归属信息保存在 `resources/licenses/` 与相关文档中。

## 许可证与免责声明

项目默认采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 许可协议。个人学习、研究和非商业使用需要保留署名，并按相同许可分享修改内容。商业使用需要取得作者的书面授权。

本项目用于个人学习和研究。使用者需要自行承担账号、数据、客户端和网络请求相关风险，并遵守适用的服务条款和法律法规。项目作者不对使用本项目产生的直接或间接损失承担责任。
