/// 托盘与主窗口使用相同的简体中文界面。
#[cfg(not(target_os = "macos"))]
fn get_text(key: &str, _lang: &str) -> String {
    match key {
        "show_window" => "显示主窗口",
        "show_floating_card" => "显示悬浮卡片",
        "refresh_quota" => "🔄 刷新配额",
        "settings" => "⚙️ 设置...",
        "quit" => "❌ 退出",
        "not_logged_in" => "未登录",
        "loading" => "加载中...",
        "reset" => "重置",
        "reset_done" => "已重置",
        "reset_unknown" => "重置时间未知",
        "left" => "剩余",
        "usage_status" => "用量状态",
        "plan" => "订阅",
        "claude_current_session" => "当前会话",
        "claude_current_week_all_models" => "本周（全部模型）",
        "token_spend" => "Token 消耗",
        "edit_predictions" => "编辑预测",
        "overdue_field" => "是否欠费",
        "overdue_yes" => "是",
        "overdue_no" => "否",
        "status_normal_short" => "正常",
        "included" => "包含",
        "ghcp_inline" => "行内补全",
        "ghcp_chat" => "聊天",
        "ghcp_premium" => "高级请求",
        "windsurf_daily_quota_usage" => "每日额度用量",
        "windsurf_weekly_quota_usage" => "每周额度用量",
        "windsurf_extra_usage_balance" => "额外用量余额",
        "windsurf_credits_left" => "剩余积分",
        "windsurf_prompt_credits_left" => "剩余提示积分",
        "windsurf_addon_credits_available" => "附加积分",
        "subscription_reset" => "订阅重置",
        "more_platforms" => "更多平台",
        "no_platform_selected" => "未选择托盘平台",
        _ => key,
    }
    .to_string()
}

#[cfg(all(test, not(target_os = "macos")))]
#[test]
fn tray_uses_chinese_even_with_legacy_language_codes() {
    assert_eq!(get_text("show_window", "en"), "显示主窗口");
    assert_eq!(get_text("claude_current_session", "zh-cn"), "当前会话");
    assert_eq!(get_text("unknown", "zh-cn"), "unknown");
}
