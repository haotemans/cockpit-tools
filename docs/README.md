# 文档索引

这里集中放置 Cockpit Tools 的使用说明、开发规范、设计记录和历史资料。

## 快速入口

| 主题 | 文档 |
| --- | --- |
| 安装与本地构建 | [Ubuntu 24.04 编译指南](build-wsl2-ubuntu24.md)、[Tauri 编译与打包规范](TAURI_BUILD_GUIDE.md) |
| Codex 使用 | [原生下一步预测](codex-native-predictions.md)、[Windows 沙箱恢复](codex-windows-sandbox-recovery.md)、[远程服务与 Key 预算](codex-remote-service.md) |
| 平台联动 | [WorkBuddy 与 Antigravity 接入 Codex](workbuddy-codex-native-tools.md)、[Qoder CN](QODER_CN.md) |
| 发布维护 | [发布流程](release-process.md)、[发布模板](release-template.md)、[升级检查](codex-api-upgrade-checks.md) |
| 安全与隐私 | [WorkBuddy 原生桥安全记录](workbuddy-codex-native-security.md)、[误报记录模板](false-positive-template.md) |

## 使用指南

- [Codex 本机 API 服务启动](codex-proxy-launch.md)
- [Codex Windows 沙箱临时恢复](codex-windows-sandbox-recovery.md)
- [本地数据性能记录](local-data-performance.md)
- [平台排序规则](PLATFORM_SORTING.md)
- [CodeBuddy 终端跟随](codebuddy-terminal-follow.md)
- [MiniMax Code 手工验收清单](minimax-code-manual-test-checklist.md)
- [应用滚动条说明](APP_SCROLLBARS.md)

## 参考资料

- [APIKEY.FUN 路由说明](apikey-fun-routes.md)
- [Codex API 服务交接记录](CODEX_API_SERVICE_HANDOFF.md)
- [Codex 历史索引恢复](CODEX_HISTORY_INDEX_RECOVERY.md)
- [Codex 供应商网关与平台账号](CODEX_PROVIDER_GATEWAY_PLATFORM_ACCOUNTS.md)
- [Codex 备用兼容性](CODEX_RESERVE_COMPATIBILITY.md)
- [Codex 上游对照记录](codex-gpt-upstream-2026-11-17.md)
- [Codex 本地项目恢复](codex-local-project-recovery.md)
- [Codex 模型官方来源](codex-model-official-sources-2026-11-18.md)
- [查询与迁移规则](query-and-migration-rules.md)

## 设计记录

- [Codex 账号代理设计](codex-account-proxy-design.md)
- [Codex 混合模型路由设计](CODEX_MIXED_MODEL_ROUTING_DESIGN.md)
- [Codex 代理参考方案](codex-proxy-reference-plan.md)
- [CPA 多 Agent 兼容性](cpa-multi-agent-parity.md)
- [界面设计规范](ui-design-guidelines.md)
- [ADR](adr/0001-use-native-responses-for-deepseek-codex.md)

## 维护与归档

- [捐赠说明](DONATE.md) · [English](DONATE.en.md) · [Português](DONATE.pt-br.md)
- [第三方组件记录](third-party/)
- [修复记录](fixes/)
- [Superpowers 设计草案](superpowers/)
- [历史升级报告](archive/UPGRADE-REPORT-v1.6.5.md)

文档中的实现细节以当前代码和发布脚本为准。若说明与代码、工作流或测试结果不一致，请优先修正文档，或在提交说明中标注差异。
