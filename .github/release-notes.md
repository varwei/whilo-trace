## Whilo Trace 0.5.0 · 回看卡顿的一分钟

在桌面首页点「质量回看」，选择目标和本地时间。你可以同时查看该分钟的终点延迟、路径变化和 HTTPS 首字节耗时，再从 15 分钟趋势中选择相邻时段进行比较。

- **趋势和路由** 显示延迟中位数、波动范围、超时率和路径变化。只有探测到已知终点 TTL 且超时才计入终点超时率。缺少依据的历史记录显示为“终点未知”。
- **业务耗时** 可连续记录一个自有 HTTPS 服务的 DNS、TCP、TLS 和等待首字节耗时。使用系统 curl 直接请求根路径，离开首页时停止采集。
- **TCP / UDP 回显** 桌面设置和命令行支持单次测量，质量回看支持连续记录。需要能原样返回消息的 IPv4 回显服务。主动逐跳使用 ICMP，TCP / UDP 路径和 UDP 会话统计可通过 JSON 导入，回显超时与会话丢包分开统计。[数据格式和示例](https://github.com/varwei/whilo-trace/blob/v0.5.0/docs/quality.md)

## 下载和升级

| 平台 | 选择文件 |
| --- | --- |
| Windows x64 | 安装版 `setup.exe` 或含命令行工具的便携版 `portable.zip` |
| Linux x86_64 | Debian / Ubuntu 选 `.deb`，其他发行版可选 `.AppImage` 并赋予执行权限 |
| macOS | 通用版 `.dmg`，支持 Apple 芯片和 Intel |
| Linux / macOS 命令行 | 对应平台的 `whilo-trace-cli-*.tar.gz` |

文件校验值见 `SHA256SUMS.txt`。Windows 程序未签名，macOS 程序未公证。首次启动会自动升级本地历史库。便携版用户请保留原有的 `data` 目录。旧版用户请从本页手动升级，从本版开始，启用更新检查后会查询本仓库的新版本。

本仓库新增贡献采用 MITNC-1.1，上游代码保留 MIT / Apache-2.0 授权。[许可范围](https://github.com/varwei/whilo-trace/blob/v0.5.0/README.md#许可证)
