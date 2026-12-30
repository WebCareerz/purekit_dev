# PureKit 工具转化统计

按页面、来源和设备查看去重会话。测试访问使用 `utm_medium=qa` 并在业务统计中排除。工具自动更新、重试和多次下载都可能产生多个事件，事件次数不等于使用人数。

## 新增事件

| Plausible 事件 | 记录时机 | 统计口径 |
| --- | --- | --- |
| `Tool Search` | 输入停顿 700 毫秒或提前选中工具 | `placement` 区分首页和顶部。`outcome` 仅为 `matched` 或 `empty` |
| `Tool Select` | 点击首页卡片或从搜索结果进入 | `tool` 为目标工具，`placement` 为 `popular`、`more`、`home_search` 或 `header_search` |
| `Tool Start` | 主动执行一次操作、选择一批图片，或开始非空输入 | 实时工具在清空或切换输入来源后重新计数 |
| `Tool Complete` | 显示可用结果 | 按下表区分输入来源及结果。连续编辑只计第一次结果 |
| `Tool Error` | 处理失败、输入错误或复制失败 | 仅传预定义类别。实时工具的无效输入需持续一秒才计一次 |
| `Tool Copy` | 剪贴板写入成功 | 复制失败单独记录，用户手动选中文字不计 |
| `Tool Download` | 触发浏览器下载 | 只说明下载已发起，无法得知是否保存到磁盘 |
| `PHP Fallback` | 从网站结果切换到手动版本输入 | `reason` 为 `hidden`、`blocked` 或 `error` |

## 如何读结果

- 首页按 `/` 和 `/en/` 入口合并统计，分母为入口会话，分子为同一会话到达工具页。用 `Tool Select` 区分入口位置。
- PHP 的网站模式继续保留 `Site Check`。只有 `found` 才产生 `Tool Complete`。自动表单事件与网站检测不能相加。手动版本的 `source=fallback` 可用来衡量从网站检测转入的效果，`shortcut` 是选择预置版本。未知分支可排除 `outcome=unknown`。
- HTML 以预览框加载为准。HTML 和 PHP 代码示例带 `source=example`，计算用户自行输入的转化时单独排除。代码分析完成不代表代码可以执行。
- GZIP 的 `mode` 区分压缩和解压，`outcome` 标记预览类型。二进制、空文件和超过预览大小的结果都可下载。
- JSON 对比完成包含 `same` 和 `different`。JWT 的完成表示内容可解析，不表示签名已验证。UUID 的复制区分单条与全部。
- 图片按批次统计。至少一张成功时，按是否有图片发生修改区分 `applied` 和 `unchanged`。部分失败还会记录 `Tool Error` 的 `partial`。
- DNS 继续使用 `DNS Test Start`、`DNS Test Complete`、`DNS Test Stop` 和 `DNS Copy`。额外记录 CSV 下载和复制失败。

只允许工具标识和有限的分类字段。搜索词、被检测地址、代码、令牌、文件名、文件内容、剪贴板内容和原始异常不得写入自定义事件。上线时按上述名称核对目标，并用同一 QA 来源比对浏览器请求和统计后台。
