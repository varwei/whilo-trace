# 按分钟回看网络质量

## 第一轮兼容性评估

| 平台 | 现有 ICMP | TCP / UDP 逐跳可行性 |
| --- | --- | --- |
| Windows | 系统 ICMP API，普通用户 | Trippy 要求管理员权限。PingPlotter 文档也提示 UDP 逐跳在新版 Windows 的可靠性限制。 |
| Linux | 依赖 ping_group_range | Trippy 涉及原始套接字权限，现有 ICMP 权限不足。 |
| macOS | 普通用户 ICMP | Trippy 支持普通用户模式，部分 ECMP 策略受限。 |

本轮保持普通用户安装。TCP / UDP 实时采集使用现有回显接口，路径来自用户导入的诊断记录。独立显示 ICMP、TCP、UDP 的观察结果，因为相同主机经不同协议可能走不同路径。无响应跳点用 * 表示，只有明确的终点状态参与终点统计。路径变化代表观察到的差异，多路径负载均衡也会影响结果。

参考 Trippy 的权限模型与 PingPlotter 的协议选择。Trippy 采用 Apache-2.0，PingPlotter 是商业软件。趋势图借鉴 SmokePing 的中位线和延迟分布表达，使用每分钟最小值到最大值的范围。SmokePing 采用 GPL-2.0。本项目独立实现界面和统计，未引入三者的代码或资源。

- [Trippy 权限](https://trippy.rs/guides/privileges/) · [许可](https://github.com/fujiapple852/trippy/blob/master/Cargo.toml)
- [PingPlotter 引擎选项](https://www.pingplotter.com/manual/packetoptions.html) · [商业授权](https://www.pingplotter.com/)
- [SmokePing 图表](https://oss.oetiker.ch/smokeping/doc/reading.en.html) · [源码和许可](https://github.com/oetiker/SmokePing)

若每 2.5 秒记录 30 跳，单目标单协议每天最多产生 1,036,800 条跳点记录，三种协议同时采集会使现有探测预算和写入压力显著增加。第一轮沿用原 ICMP 调度和历史，其他数据单独存储，沿用保留天数和清空历史设置。

## 回看和采集

已移除的目标可回看历史。要重新记录，请先在首页添加该目标。打开回看面板时会检查系统 curl 的 HTTPS 支持。Linux 的 deb 和 AppImage 用户如缺少此命令，可通过系统包管理器安装 curl（Debian / Ubuntu 可用 `sudo apt install curl`），然后重新打开面板。TCP 和 UDP 回显无需 curl。

ICMP 探测只在已知终点 TTL 确实发出探测并超时时记录终点超时。短轮次未到达已知 TTL、尚未发现终点或旧记录缺少依据时，静默跳点对应的终点状态显示为未知，排除在超时率分母之外。

每分钟按本地时间分桶，取成功计时的中位数，偶数个样本取中间两项的平均值。趋势图的蓝线和色带分别表示中位数和最小值至最大值。超时率的分母是有明确结果的尝试次数，排除未发送、终点未知和回显 DNS 失败。Δ 表示相邻观测中同一 TTL 的已知地址发生变化、目标 IP 变化或两次成功到达的路径长度发生变化。图表额外读取前一分钟以比较左端点。

每轮服务采集完成后等待 10 秒，持续运行每天最多约 8640 次。采集依赖首页的计时器，系统休眠、后台节流可能产生空档。停止时已发出的请求仍可完成。模拟网络禁用主动业务采集和导入。

- HTTPS 以系统 curl 直连目标的 443 端口，执行 HEAD /，校验证书，关闭配置文件、代理和跳转，最长 8 秒。使用 Windows 系统目录中的 curl.exe 或 Linux、macOS 的 /usr/bin/curl。每轮使用新连接。DNS、TCP、TLS、等待首字节依次对累计时间作差，TTFB 是从请求开始至收到首字节的总时间。HTTP 失败状态仍有计时，传输错误显示 curl 错误码。该数据反映检测请求，应用可能使用不同的地址、代理或缓存。[curl 计时字段](https://curl.se/docs/manpage.html)
- 回显使用目标解析出的 IPv4 和指定端口，复用单次回显的 2 秒超时。每个协议和端口独立保存。回显消息可能因服务端未处理等原因超时。

## 导入应用或诊断工具导出的 JSON

选择目标、来源及一个 UTF-8 JSON 数组文件，每次 1 至 1000 行，最大 2 MB。时间 ts 是 Unix 毫秒，不能晚于当前时间。同一目标、来源和时间戳重复导入时，以最后一条为准。单来源 16 分钟内最多读取 10000 条，建议应用先按秒汇总。

UDP 会话使用应用按区间上报的包数，sent 是发送总数，lost 是同一批包中由应用确认丢失的数量，ms 是可选的 RTT 毫秒。分钟丢包率为该分钟合计 lost 除以合计 sent。导入前应把累计计数转换为分段增量。

```json
[{"ts":1735689600000,"sent":200,"lost":3,"ms":19.5}]
```

TCP 路径和 UDP 路径分别导入。path 按 TTL 从 1 开始，最多 64 跳，未响应填 null。status 由数据源提供，ok 必须携带终点 RTT 毫秒，timeout、unreachable 和 unknown 省略 ms。每个目标和协议使用一条路径序列。

```json
[
  {"ts":1735689600000,"status":"ok","ms":22,"path":["192.0.2.1",null,"192.0.2.3"]},
  {"ts":1735689605000,"status":"timeout","path":["192.0.2.1",null,null]}
]
```
