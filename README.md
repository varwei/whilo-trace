# <img src="app/icons/icon.png" width="32" height="32" alt=""> Whilo Trace

[![CI](https://github.com/varwei/whilo-trace/actions/workflows/ci.yml/badge.svg)](https://github.com/varwei/whilo-trace/actions/workflows/ci.yml)
[![发布构建](https://github.com/varwei/whilo-trace/actions/workflows/release.yml/badge.svg)](https://github.com/varwei/whilo-trace/actions/workflows/release.yml)
[![版本](https://img.shields.io/github/v/release/varwei/whilo-trace?label=版本)](https://github.com/varwei/whilo-trace/releases/latest)
[![下载次数](https://img.shields.io/github/downloads/varwei/whilo-trace/total)](https://github.com/varwei/whilo-trace/releases)
[![许可证](https://img.shields.io/badge/license-MITNC--1.1-red)](#许可证)
![支持平台](https://img.shields.io/badge/platforms-Windows%20%7C%20Linux%20%7C%20macOS-555)

## 简体中文版

Whilo Trace 可以同时监测多个目标的丢包和延迟。点开目标就能查看每一跳的统计数据和路由地图，选中异常时段后还可以导出报告，发给网络运营商。

本仓库基于 [Whilo Labs 的原版](https://github.com/Whilo-Labs/whilo-trace) 增加了简体中文。**启动后点击顶部的「中文」**，或在设置里选择「简体中文」。应用会保存选择，下次启动时自动使用中文。

[下载](#下载) · [功能](#功能) · [界面截图](#界面截图) · [工作原理](#工作原理) · [路由地图](#路由地图) · [从源码构建](#从源码构建) · [命令行](#命令行) · [常见问题](#常见问题) · [隐私](#隐私)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/map-packet-dark.gif">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/map-packet-light.gif">
  <img alt="路由地图演示：探测包沿路径到达 8.8.8.8 并收到响应，下一轮从第 7 跳开始丢包" src="docs/screenshots/map-packet-dark.gif">
</picture>

## 为什么选择 Whilo Trace

- **定位丢包起点。** 路由器有时会限制自身的响应频率，却仍能正常转发流量。Whilo Trace 会检查丢包是否持续到目标，并标出丢包开始的那一跳。
- **对齐多个目标的时间线。** 所有目标和固定的跳点共用一条时间轴。如果多个目标同时丢包，可以优先排查它们共用的那段路径。
- **普通用户即可运行。** Windows 版使用系统 ICMP 接口，安装和使用都无需管理员权限。

## 功能

| 功能 | 说明 |
| --- | --- |
| 多目标监测 | 每个目标可单独暂停、恢复和设置探测间隔，范围为 0.5 至 60 秒，默认 2.5 秒。每轮对每个 TTL 发送一个探测包，多个探测包可同时在途。各轮可以重叠，即使部分跳点保持沉默，也能维持较短的探测间隔。 |
| 时间线 | 延迟曲线的背景按阈值分色，默认分界为 100 和 200 毫秒。红色实柱表示丢包，琥珀色标记表示部分响应，斜线表示该跳忽略此类探测。还可查看抖动条、悬停提示，或拖选时段查看统计。 |
| 路由详情 | 文字摘要列出当前时间窗口内的路由变化，并提示多个目标是否从同一路由器开始丢包。逐跳表展示状态、延迟区间、位置和所属网络。跳点时间线下方显示目标时间线，方便对照。可逐跳对比一天前或一周前的相同时段，也可把任意一跳固定到首页。 |
| 路由地图 | 在世界地图上查看路径。位置查询使用随应用分发的 DB-IP Lite 本地数据库，光速校验会标出与实测往返时间不符的位置。支持缩放、平移、全屏和探测包动画。跨洋等长距离路由会优先展示主要部分，并指示其余路径的方向。可导出隐藏本地和运营商前几跳信息的图片。 |
| 历史记录 | 数据保存在本地 SQLite 数据库，默认保留 30 天，可设置为 7 天至永久。通过标有丢包位置的日、周、月历史栏回看任意时刻，每屏最多显示 24 小时。 |
| 运营商诊断报告 | 任意时段都可导出 HTML、PNG、CSV 和 JSON。报告包含时区、分析结果、路由变化及跳点的位置和网络信息，展示文案跟随界面语言。CSV 对可能被电子表格识别为公式的文本做了转义。 |
| 后台监测 | 默认关闭窗口后缩至系统托盘并继续探测，可设置开机启动。目标连续一分钟无响应或丢包率达到阈值时，通知会指出丢包起点，恢复时会再次提醒。阈值默认为 10%，可在 5% 至 20% 之间调整。 |
| 界面 | 支持简体中文、英语和俄语，主题可选浅色、深色或跟随系统。拖动目标可调整顺序，应用会记住排序。按 `Ctrl+N` 新建目标，`Ctrl+1` 至 `Ctrl+6` 切换时间窗口，`Ctrl+,` 打开设置。 |

## 界面截图

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/main-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/main-light.png">
  <img alt="全部目标：概览、时间线和最近一天的历史栏" src="docs/screenshots/main-dark.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/trace-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/trace-light.png">
  <img alt="目标路由：分析结果、逐跳表和丢包起点的时间线" src="docs/screenshots/trace-light.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/map-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/map-light.png">
  <img alt="路由地图：通往 8.8.8.8 的路径、丢包起点和光速校验" src="docs/screenshots/map-dark.png">
</picture>

<sub>动画和截图均使用演示数据。除公共 DNS 解析器外，地址均来自文档示例、运营商级 NAT（CGNAT）共享地址段或私有地址段。路由器名称和位置均为虚构。</sub>

## 下载

从 [最新中文版](https://github.com/varwei/whilo-trace/releases/latest) 或 [全部发布版本](https://github.com/varwei/whilo-trace/releases) 下载。文件名中的 `*` 表示版本号。

| 系统 | 文件 | 安装方式 |
| --- | --- | --- |
| Windows 10 / 11（x64） | `whilo-trace-*-windows-x64-setup.exe` | 为当前用户安装，无需管理员权限 |
| Windows 便携版（x64） | `whilo-trace-*-windows-x64-portable.zip` | 完整解压后运行 `whilo-trace.exe` |
| Linux（x86_64） | `whilo-trace-*-linux-x86_64.AppImage` | 赋予文件执行权限后运行 |
| Debian、Ubuntu 及其衍生发行版 | `whilo-trace_*_amd64.deb` | 使用系统软件包安装器打开 |
| macOS（Apple 芯片和 Intel） | `whilo-trace-*-macos-universal.dmg` | 将应用拖到「应用程序」文件夹 |
| Linux 和 macOS 命令行工具 | `whilo-trace-cli-*.tar.gz` | 解压后运行。Windows 命令行工具包含在便携版中 |

每个版本的 `SHA256SUMS.txt` 列出了各文件的校验值。Windows 便携版把历史记录和设置保存在程序旁的 `data` 文件夹中。

桌面版附带[路由地图](#路由地图)所需的 DB-IP Lite 数据库，解压后约 130 MB。Windows 安装包约 47 MB，便携版、deb 和 dmg 约 74 至 77 MB，AppImage 约 143 MB。单独下载的命令行工具不含数据库。

> [!NOTE]
> 当前文件尚未签名，详见[代码签名政策](#代码签名政策)。
>
> **Windows** 上如果 SmartScreen 提示「Windows 已保护你的电脑」，选择「更多信息」，然后选择「仍要运行」。
>
> **macOS** 版尚未公证。首次尝试打开后，在「系统设置 → 隐私与安全性」中选择「仍要打开」。macOS 14 及更早版本可右键单击应用并选择「打开」。也可在移入「应用程序」后，在终端运行 `xattr -dr com.apple.quarantine "/Applications/Whilo Trace.app"`。命令行工具可在所在目录运行 `xattr -d com.apple.quarantine whilo-trace-cli`。
>
> **Linux** 需要允许普通用户使用 ICMP 套接字。若应用提示无法探测，请运行 `sudo sysctl -w net.ipv4.ping_group_range="0 2147483647"`。

### 中文使用指南

1. 按 `Ctrl+N` 添加域名或 IP 地址，在首页查看延迟和丢包时间线。
2. 点开目标查看路由。中间节点显示「部分响应」时，先看后续节点和目标是否也丢包，再判断故障位置。
3. 选中要分析的时段，打开「运营商诊断报告」，选择 HTML 并点击「保存报告」。浏览器可直接打开导出的中文报告。

地图优先显示数据库中的中文国家名，缺少中文时显示英文。Linux 若显示方块，请安装中文字体（如 Ubuntu 的 `fonts-noto-cjk`）后重新登录桌面。

## 平台支持

| 平台 | 验证情况 |
| --- | --- |
| Windows 11 | 原作者已在真机上测试 |
| Windows 10 | 使用与 Windows 11 相同的系统 ICMP 接口，预计可用，尚未实测 |
| Linux | 自动构建，探测引擎、历史记录、地理位置数据库和命令行均通过自动化测试。中文版另在 Linux 模拟网络下验证了桌面端语言切换、重启和报告导出 |
| macOS | 自动构建，探测引擎、历史记录、地理位置数据库和命令行均通过自动化测试，桌面界面尚未在真机上验证 |

持续集成中的桌面应用测试在 Windows 上运行。路由地图从 0.2.0 版开始提供，当前使用模拟位置验证，尚未用真实路由验证定位结果。

如果在 Linux 或 macOS 上遇到原版也能复现的问题，欢迎[向上游提交问题](https://github.com/Whilo-Labs/whilo-trace/issues/new/choose)。

逐跳路由监测使用 IPv4 ICMP。对自有回显服务，可单次或连续测量 TCP 和 UDP 的端到端往返时间。

### 回看卡顿的一分钟

在桌面首页点「质量回看」，选择目标和本地时间。趋势展示截至该分钟的 15 分钟数据。点击图中某一分钟，顶部会同时显示该分钟的 ICMP 终点延迟中位数、ICMP 路径变化次数和 HTTPS 首字节耗时中位数。切换数据来源、路由和业务页时保留所选分钟。横线表示缺少数据。

展开「记录自有服务或导入数据」后，可对已添加的自有目标开启 HTTPS 或 TCP / UDP 回显记录。每次只记录一个服务，关闭面板后继续，离开首页或重启后停止。HTTPS 通过系统 curl 请求根路径。UDP 会话丢包率来自应用导入的收发统计，回显超时单独显示。TCP / UDP 路径使用导入记录。[数据格式和平台说明](docs/quality.md)

### TCP 和 UDP 回显测量

打开设置中的「TCP / UDP 回显测量」，填写按原样返回请求内容的 IPv4 回显服务地址和端口（RFC 862），点击 TCP 或 UDP。也可使用命令行。以下示例假设本机已在 7007 端口运行相应协议的回显服务。

```bash
whilo-trace-cli echo tcp 127.0.0.1:7007
whilo-trace-cli echo udp 127.0.0.1:7007
```

每次测量发送一条包含时间戳的短消息，等待与请求一致的回显，时限为 2 秒。TCP 耗时包含建立连接。普通网站和 DNS 服务通常不会原样返回消息，回显失败无法据此判定网络丢包。此结果单独显示，不写入逐跳历史。模拟网络下禁用桌面回显测量。

## 工作原理

1. 每轮从 TTL 1 开始，直至路径末端，按每个 TTL 一个包发送 ICMP 回显请求。相邻请求间隔 25 毫秒，多个请求可以同时在途。沿途路由器返回「生存时间超时」，目标返回回显应答。
2. 每轮记录各跳的响应地址和响应时间，并写入 SQLite。界面中的统计值均按当前查看的时间窗口计算。
3. 每一跳根据观测结果标记状态。**正常**表示响应正常。**丢包**表示丢包持续到目标。**部分响应**表示路由器限制自身响应，后续跳点仍有响应。**未响应 ICMP** 表示该跳忽略这类探测，但后续跳点有响应。**返回目标不可达**表示路由器报告无法到达目标，路径在这里终止。其余未收到响应的情况标为**无响应**。
4. 从某一跳起，丢包持续到目标，最早出现这种情况的一跳就是丢包起点。向运营商反馈时，可重点说明这一行的数据。

## 路由地图

在路由详情页将跳点卡片从「表格」切换到「地图」。地图与表格使用相同的跳点编号。点击跳点可查看位置、所属自治系统（AS）和光速校验结果。

每轮探测结束后，地图上的探测包沿路径移动到目标或该轮的丢包起点。画面中一次只显示一个包。动画播放期间若有多轮探测完成，下一次只播放最新一轮。暂停动画、选中时段或暂停目标时，地图会隐藏探测包。系统若开启了减少动态效果，地图默认暂停播放。选择「全屏」后，地图以深色主题铺满窗口，桌面应用也会进入全屏模式。

### 调整视图

页面位于顶部时，地图向下延伸至窗口底部，最高 694 像素。选中跳点的详情和跳点栏位于地图旁。卡片宽度小于 1100 像素时，地图占满整行，详情和跳点栏移至下方。

- 点击右下角的 **+** 和 **−**、按住 Ctrl 滚动鼠标滚轮或双击地图即可缩放。除全屏模式外，直接滚动滚轮会滚动页面。拖动地图可平移，点击「适应路由范围」可还原视图。地图有焦点时也可用 `+`、`−` 和 `0` 操作。
- 最远可缩至显示整条路径，最近可放大到初始视图的 6 倍或横跨约 300 公里的范围。视图始终保留部分路径。新数据到达时保留当前视图，路径上的位置变化时恢复初始视图。从跳点栏或表格选中视野外的跳点时，地图会自动将它移入视野。
- 如果相邻两地距离超过 4,500 公里（如跨洋路由），从本地到长距离跳转前的最后一站至少有三个位置，且显示整条路由会使这一段过小，地图会优先展示这一段。边缘虚线箭头指向后续路径，标注跳点编号、目的地和大致距离。使用「主要部分」和「完整路由」可切换视图。

### 保存和分享图片

「保存图片」会生成适合公开分享的深色 PNG。图片为 2400×1350 或 2160×2160 像素，由 1200×675 或 1080×1080 的布局按两倍分辨率绘制。

- 图片隐藏本地网络和运营商前几跳的地址、名称及位置，包括其中的特殊用途地址。本地位置统一绘制在所在国家的代表点上，并省略从本地出发的距离。
- 如果目标位于运营商网络内或是路由中的首个公网跳点，图片保留地址，位置只显示国家，标题仅显示用户输入的内容。
- 对于其他跳点或目标，如果数据库将其定位在本地城市或距本地 50 公里以内，图片保留地址，隐藏名称，位置只显示国家。城市匹配会考虑数据库中的不同写法，例如带括号的区名或省略重音符号的名称。50 公里的范围也有助于覆盖其他拼写。
- 本地网络中的目标与本地其他跳点一样会被隐藏。如果输入的是地址，标题也会隐藏地址，文件名使用 `route`。

从路由详情页保存的运营商诊断报告也包含地图。报告根据保存时页面上的数据绘制浅色地图，**保留全部地址和位置**。分享图片和报告中的地图都采用初始视图，长距离路径会显示主要部分和方向箭头。手动缩放不会影响导出效果。

### 位置来源与精度

- **离线查询。** 桌面安装包和便携版附带免费的 DB-IP IP to City Lite 和 IP to ASN Lite 数据库。位置和网络查询只读取本地文件。特殊用途地址跳过查询。私有地址、运营商级 NAT 地址、回环地址和链路本地地址统一画在本地位置，其他特殊地址段不标注位置。
- **光速校验。** 默认以目标以外首个能定位到城市的跳点作为本地位置。也可右键点击地图，选择「将此处设为本地位置」。对每个已定位到城市的跳点，系统根据它与本地的距离，分别按光在光纤中的速度（真空光速的三分之二）和真空光速计算最短往返时间，再与当前窗口内的最快响应比较。若实测速度超过光纤中的光速，标为「存疑」，超过真空光速则标为「不可能」。校验允许 1 毫秒误差。
- **数据库更新。** DB-IP 每月发布新版 Lite 数据库。应用首次询问时同意检查后，路由详情页首次展示地图时会检查新版本。只有当前数据库早于当月或没有可打开的数据库时才会检查。每天最多一次，失败也计入次数，次日重试。下载前会再次征求同意，可在「地理位置数据库」设置中调整。模拟网络使用虚构位置，不检查或下载数据库。
- **定位精度。** 按 DB-IP 公布的精度指数，City Lite 为 77，商业版为 96。路由器定位常有偏差。光速校验只能识别距离过远、与实测往返时间明显矛盾的位置。通过校验仅表示位置在物理上可能成立。

## 从源码构建

需要 Rust 稳定版。Windows 还需安装 Visual Studio 生成工具，勾选「使用 C++ 的桌面开发」（包括 MSVC 和 Windows SDK）。Linux 请先安装 [Tauri 所需的依赖](https://v2.tauri.app/start/prerequisites/)。

```bash
cargo build --release -p whilo-trace       # 桌面应用
cargo build --release -p whilo-trace-cli   # 命令行工具
```

构建产物位于 `.target/`，配置见 `.cargo/config.toml`。按[发布工作流](.github/workflows/release.yml)的方式制作安装包时，先用 Python 将地理位置数据库下载到 `.target/geo`，再用 Tauri CLI 将其打入安装包。

```bash
python tools/fetch_geo.py
cd app && npx @tauri-apps/cli@2 build --config tauri.geo.conf.json
```

未指定该配置时，构建产物不含地理位置数据库，地图会提示下载。要使用本地副本，可将 `WHILO_TRACE_GEO_DIR` 设为数据库所在文件夹的绝对路径，例如运行 `python tools/fetch_geo.py` 后生成的 `.target/geo` 目录。相对路径以应用启动时的工作目录为基准。

<details>
<summary>独立开发前端界面</summary>

前端位于 `app/ui`，使用原生 HTML、CSS 和 JavaScript，无需打包工具。用任意静态文件服务器托管该目录并打开 `index.html`。在桌面应用之外运行时，前端使用内置模拟核心（`app/ui/base/mock.js`）。可在网址中添加以下参数。

| 参数 | 效果 |
| --- | --- |
| `?mock=live` | 每 2.5 秒完成一轮探测，实时更新数据 |
| `?mock=empty` | 模拟首次启动，目标列表为空 |
| `?mock=strict` | 与桌面应用一致，首页不提供路由详情数据 |
| `?mock=down` | 模拟核心无响应 |
| `?mock=geo-new` | 数据库落后一个月，地图提示更新 |
| `?mock=geo-none` | 缺少数据库，地图没有位置数据并提示下载 |
| `?mock=geo-broken` | 数据库无法读取，地图提示下载 |
| `?mock=calm` | 模拟系统要求减少动态效果，地图初始不播放探测包动画 |
| `?theme=dark`、`?lang=en`、`?lang=zh-CN` | 检查主题或语言 |

多个模拟选项可用逗号组合，例如 `?mock=live,geo-new`。

前端与核心之间的命令和数据格式见[界面通信协议](docs/ui-contract.md)。

</details>

<details>
<summary>在模拟网络中试用桌面应用</summary>

将环境变量 `WHILO_TRACE_SIMULATE` 设为 `0`、`false`、`no`、`off` 以外的值再启动桌面应用，即可使用[引擎内置的模拟网络](crates/engine/src/sim.rs)。应用不会发送探测包或 DNS 查询。模拟历史单独保存在真实历史数据库旁的 `history-sim.db` 中，窗口标题和导出的报告都会注明「模拟网络」。命令行工具始终使用真实网络。

主机名中的关键词决定模拟路径的行为。

| 关键词 | 路径表现 |
| --- | --- |
| `loss` | 从第 7 跳起，四分之一的探测轮次丢包 |
| `flaky` | 每 5 分钟有 70 秒从第 3 跳开始丢包，期间丢包率为 35% |
| `down` | 目标始终无响应 |
| `unreachable` | 路由器报告目标不可达 |
| `silent` | 途中一台路由器始终无响应 |
| `limit` | 一台路由器只响应部分发给它的探测包 |
| `far` | 路径长，延迟高 |
| `jitter` | 从某一跳开始出现延迟尖峰 |
| `offline` | 本机每 2 分钟断网 40 秒，期间无法发出探测包 |
| `outage` | 目标起初有响应，随后每 3 分钟有 70 秒无法通过第 3 跳 |

关键词须为以点或连字符分隔的完整片段。例如 `loss.example`、`down.example` 和 `my-flaky-host.test` 可以触发对应行为，`lossless.example` 则不会。其他名称或地址会生成各自固定的组合，每次运行结果一致。本地网络地址只需一跳即可到达，`192.0.2.0/24` 内的地址表现为 `down`，以 `.invalid` 结尾的名称无法解析。

执行 `cargo build --release -p whilo-trace` 后，在仓库根目录按所用终端执行对应命令。

```
$env:WHILO_TRACE_SIMULATE = 1; .target\release\whilo-trace.exe; Remove-Item Env:WHILO_TRACE_SIMULATE   # PowerShell
WHILO_TRACE_SIMULATE=1 .target/release/whilo-trace   # bash
```

</details>

## 命令行

依次为监测多个目标、追踪单个目标的路由，以及导出最近 6 小时的报告。

```bash
whilo-trace-cli watch 1.1.1.1 8.8.8.8 example.com
whilo-trace-cli trace 1.1.1.1
whilo-trace-cli report 1.1.1.1 --last 6h --tz-offset 240 --out reports
```

桌面应用和命令行工具共用历史记录，模拟网络使用独立的历史数据库。

## 常见问题

<details>
<summary><b>某一跳显示「未响应 ICMP」，说明它在丢包吗？</b></summary>

仅凭这一点无法判断。许多路由器会忽略发给自身的探测包，同时正常转发其他流量，这时后续跳点仍会响应。路径上的实际丢包用红色标出，并持续到目标。

</details>

<details>
<summary><b>为什么某一跳呈琥珀色，显示「部分响应」？</b></summary>

路由器限制了自身的响应频率。如果后续跳点响应了每一次探测，说明经过该路由器的转发正常。

</details>

<details>
<summary><b>探测会产生多少流量？</b></summary>

每轮向每一跳发送一个小探测包。目标相距 10 跳，使用默认 2.5 秒间隔时，平均每秒发送 4 个包。目标无响应时，常规探测只会比最后一个有响应的路由器多探测几跳，每分钟再完整探测 30 跳。

所有目标合计默认每秒最多发送 50 个包，设置范围为 25 至 200 个。超过上限的轮次会跳过，在时间线上显示为空白，不计入丢包。这样可避免探测流量压垮家用路由器而产生误报。状态栏显示实际发送量。

</details>

<details>
<summary><b>关闭窗口后还会继续运行吗？</b></summary>

默认会。窗口缩至系统托盘后继续探测，历史记录保持连续。点击图标可重新打开窗口，也可从图标菜单选择「退出」。设置中可以改为关闭窗口时退出，还可启用开机启动。在 Windows 上，隐藏或最小化的窗口会暂停重绘，恢复时同步最新数据。

</details>

<details>
<summary><b>电脑断网或进入睡眠会怎样？</b></summary>

如果整轮都无法发出探测包，时间线会留空，目标显示「网络不可用」。睡眠中断的轮次也会丢弃。两种情况都不计入丢包，避免电脑唤醒后在运营商报告里产生误报。

</details>

<details>
<summary><b>历史记录保存在哪里？</b></summary>

桌面应用和命令行共用一个 SQLite 文件 `history.db`。

- Windows 默认路径为 `%LOCALAPPDATA%\Whilo Trace\history.db`。
- Linux 默认目录为 `~/.local/share/whilo-trace`，也可使用 `$XDG_DATA_HOME/whilo-trace`。
- macOS 默认目录为 `~/Library/Application Support/Whilo Trace`。
- Windows 便携版保存在 `whilo-trace.exe` 旁的 `data` 文件夹。

默认保留 30 天，可在设置中选择 7 天至永久、查看文件大小或清空历史。按 2.5 秒间隔监测一个目标，每天约占用 10 至 15 MB。历史文件旁的 `error.log` 会记录错误，反馈问题时可以一并附上。

</details>

<details>
<summary><b>应用会检查更新吗？</b></summary>

征得同意后才会检查。状态栏会将应用版本和地图数据库的更新检查合并为一次询问。同意后，应用每天向 GitHub 查询一次最新版本，发现新版时显示版本号和发布页链接。应用不会自动下载或安装更新。可随时在设置中更改选项。

应用内版本检查指向 Whilo Labs 上游项目。要更新简体中文版，请查看[本仓库的发布页](https://github.com/varwei/whilo-trace/releases/latest)。

</details>

<details>
<summary><b>地理位置数据库在哪里？</b></summary>

随应用分发的数据库位于程序文件中的 `geo` 文件夹。Windows 版在安装目录或便携目录的 `whilo-trace.exe` 旁，Linux 和 macOS 版在软件包内。`NOTICE.txt` 和 `manifest.json` 标明了数据月份。

从地图下载的新版数据库保存在历史记录目录下的 `geo-update` 文件夹。在设置中选择「删除已下载的数据」即可恢复使用内置数据库。

</details>

<details>
<summary><b>路由地图会把我的 IP 地址发送到其他地方吗？</b></summary>

地图在本机数据库里查询位置，不会把目标或跳点地址发给地图服务。跳点名称来自反向 DNS 查询，系统会向 DNS 服务器查询各跳地址对应的名称。

地图仅为更新数据库访问 `download.db-ip.com`。同意检查后，路由详情页首次显示地图时，会查询当月数据库文件的大小来判断是否有更新。每天最多检查一次，失败也计入次数。实际下载前会再次询问。此选项位于「地理位置数据库」设置中，模拟网络下不会检查。

</details>

## 开发文档

- [设计文档（俄语）](docs/design.md)介绍架构、探测引擎、跳点分类、存储、导出和路由地图。
- [界面通信协议](docs/ui-contract.md)说明前端与核心之间的命令和数据格式。

## 同类工具

同类工具包括 mtr、WinMTR、Trippy、NextTrace 和商业软件 PingPlotter。Whilo Trace 从零开发，未复用这些工具的代码。

## 代码签名政策

当前中文版发布文件尚未签名。以下是上游项目公布的签名政策。

免费代码签名服务由 [SignPath.io](https://about.signpath.io) 提供，证书由 [SignPath Foundation](https://signpath.org) 提供。待 SignPath Foundation 接纳项目后，上游将从下一个版本开始为 Windows 文件签名。已签名文件显示的发布者为 SignPath Foundation。

- 提交和审查人员为 [Firat Baghirli](https://github.com/tensX)。
- 审批人员为 [Firat Baghirli](https://github.com/tensX)。

上游仅为 GitHub Actions 从项目源代码构建的文件签名。每个版本在签名前都须经过人工审批。

隐私政策详见[隐私](#隐私)。

## 隐私

除非用户、安装人员或操作人员明确要求，本程序不会向其他联网系统传输任何信息。

Whilo Trace 无需账号，不收集遥测或分析数据，也不向作者发送数据。目标、历史记录和设置保留在本机。应用仅在以下场景使用网络。

- **探测。** 向用户添加的目标发送 ICMP 回显请求，沿途路由器会对此作出响应。手动运行回显测量时，应用会向指定的回显服务发送一条 TCP 或 UDP 消息。开启业务记录后，应用会重复发送所选回显消息或 HTTPS HEAD 请求，直到停止记录或离开首页。记录和导入数据保存在本地历史库。
- **名称解析。** 通过系统配置的 DNS 服务器查询目标域名，并对跳点地址进行反向查询。
- **版本检查。** 用户同意后，每天向 GitHub API 请求一次最新版本信息，不自动下载文件。参见 [GitHub 隐私声明](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)。
- **地图数据库更新。** 用户同意后，当地图打开且数据库早于当月时，应用每天最多向 `download.db-ip.com` 查询一次最新免费数据库的文件大小。下载前会再次征求同意。参见 [DB-IP 隐私政策](https://db-ip.com/privacy.php)。

应用将后两项合并询问一次，之后可以在设置中分别启用或关闭。发送给 GitHub 和 DB-IP 的请求不含目标或跳点地址。服务器能看到请求来源的 IP 地址、应用名称和版本号。命令行工具只发送探测请求和 DNS 查询。

## 许可证

本分支自本次许可变更起采用 [MIT + No Capture 许可证 1.1](LICENSE)（`LicenseRef-MITNC-1.1`），适用于本仓库有权授权的新增和修改部分。NC 指 No Capture。该许可证允许符合条款的商业使用，并对特定主体设有限制，属于源码可用许可证。完整条件以[许可证原文](LICENSE)为准，另见 [MITNC 项目说明](https://github.com/the-shop/mitnc/tree/v1.1)。

上游 [Whilo Trace](https://github.com/Whilo-Labs/whilo-trace) 的版权归 Firat Baghirli 所有，其原有代码仍可按 [Apache 许可证 2.0 版](LICENSE-APACHE) 或 [MIT 许可证](LICENSE-MIT) 使用。此前发布的版本（包括 v0.4.1）保留发布时的许可。

路由地图使用的第三方数据和代码受各自许可证约束，详见[第三方声明](THIRD-PARTY-NOTICES.txt)。地理位置数据库为 DB-IP City Lite 和 ASN Lite（[IP Geolocation by DB-IP](https://db-ip.com)），依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权，不在上述项目许可证范围内。陆地轮廓来自公共领域的 Natural Earth。d3-array、d3-geo、topojson-client 和 world-atlas 使用 ISC 许可证。

<div align="center">
<sub>本项目基于 Firat Baghirli 开发的 <b>Whilo Labs</b> 系列工具 Whilo Trace。</sub>
</div>
