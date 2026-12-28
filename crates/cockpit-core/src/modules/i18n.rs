use std::sync::LazyLock;

use serde_json::Value;

static ZH_CN: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../../../src/locales/zh-CN.json"))
        .expect("解析简体中文语言文件失败")
});

fn lookup_key<'a>(value: &'a Value, key: &str) -> Option<&'a str> {
    let mut current = value;
    for segment in key.split('.') {
        current = current.get(segment)?;
    }
    current.as_str()
}

pub fn translate(_locale: &str, key: &str, replacements: &[(&str, &str)]) -> String {
    let template = lookup_key(&ZH_CN, key).unwrap_or(key);
    let mut output = template.to_string();
    for (name, value) in replacements {
        output = output.replace(&format!("{{{{{}}}}}", name), value);
    }
    output
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_strings_always_use_simplified_chinese() {
        for locale in ["zh_CN", "zh-tw", "zh_HK", "en-US", "missing", ""] {
            assert_eq!(translate(locale, "common.refresh", &[]), "刷新");
        }
        assert_eq!(
            translate("en", "common.activeFilters", &[("count", "2")]),
            "筛选 · 2"
        );
        assert_eq!(
            translate("missing", "unknown.{{key}}", &[("key", "name")]),
            "unknown.name"
        );
    }
}
