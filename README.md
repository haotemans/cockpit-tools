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

**首次安装或切换到定制版**时，从[本仓库的发行页](https://github.com/haotemans/cockpit-tools/releases/latest)选择安装程序。原先使用 MSI 的继续安装 MSI，原先仅为当前用户安装的选择 `-setup.exe`。Windows 需要 Microsoft Edge WebView2 Runtime。

**后续更新**请打开「设置 → 关于 → 检查更新」，确认更新来源为 `haotemans/cockpit-tools`，按软件提示安装已签名的新版本。不要手动替换本机程序。

### 其他系统

macOS 和 Linux 可在[原项目发行页](https://github.com/jlcodes99/cockpit-tools/releases)下载官方版本，定制更新通道目前只提供 Windows x64。当前 Linux 版本主要在 Ubuntu 24.04 LTS 上验证。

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

桌面端安装包可能附带 `cockpit-cli`。也可以在设置的命令行工具页面安装，然后运行以下命令。

```bash
cockpit-cli list codex --json
cockpit-cli switch codex "账号 ID" --json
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

## 开发与发布

提交前请阅读 [AGENTS.md](AGENTS.md) 和[贡献指南](CONTRIBUTING.md)。

- **仅修改文档**时，核对内容和差异。确认整次推送只有文档改动后，在提交说明中加入 `[skip ci]`，正常提交和推送，不编译、不发布、不下载。
- **软件有改动**时，只在本仓库的 GitHub Actions 上编译，禁止本机编译。本机可以检查脚本、运行不触发编译的测试，例如 `node scripts/check_locales.cjs` 和 `node scripts/custom-updater/guard.cjs`。

### Windows 定制版签名发布

[定制版同步与发布](https://github.com/haotemans/cockpit-tools/actions/workflows/custom-updater.yml)每 4 小时检查一次上游正式版，也可在 `main` 上手动运行。同版本跳过编译和发布。发现新版本时，工作流先在独立 Git 索引中合并，再运行定制检查、Windows 构建和独立签名。遇到合并冲突时，先合并对应的官方标签并解决冲突，验证后推送到 `main`，再重新运行工作流。

跟踪工作流至结束。发布成功后，核对版本、签名及更新清单，用户即可在软件内更新。若云端受阻或同版本跳过，说明未发布的原因。

同步时保留本仓库的工作流、定制更新脚本、`README.md`、`AGENTS.md`、`HANDOFF.md` 和中文检查规则，已移除的语言包不会恢复。维护时单独审阅这些文件的上游改动。签名环境 `windows-updater` 仅允许 `main`，使用环境密钥 `COCKPIT_UPDATER_KEY`。不要随意更换公钥，已安装的客户端只接受对应密钥的签名。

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
