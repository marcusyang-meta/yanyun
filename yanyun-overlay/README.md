# 0.6.2 source review

See [local handover and validation status](PACKET_MONITOR.md). This branch does not replace the signed release.

# Yanyun Overlay / Companion 0.4.9

同一便携版现包含只读游戏 Companion 和原有兑换码助手。解压运行 `yanyun-code-overlay.exe`，首页点击「开启游戏 Companion」，设置窗最小化。在已获准使用外部屏幕辅助的游戏环境中，将燕云切到前台即可等待识别；无边框全屏推荐。独占全屏、捕获内容受保护时不能保证可用。切走游戏立即停止采集并隐藏 HUD，重新回到游戏自动重连；在设置界面点击停止可完全关闭。

## 0.4.8 · Astryx 统一界面

- 网页和桌面共享 `packages/theme/src/modern-theme.ts` 的 Astryx Core 0.7.25 主题定义，统一暖灰浅色、深灰深色、靛蓝强调色、字体、卡片和导航。桌面使用 Astryx SideNav、Button、Card 和 SegmentedControl；可切换浅色、深色和跟随系统，偏好保存在本机。
- 侧栏在较窄窗口自动转换为顶栏，原生游戏 HUD 保持独立且不抢焦点。便携 EXE 无安装器；已签名的 OTA 渠道启用后方可接收自动更新。
- CSP 保持原有严格限制，仅允许固定版本 Astryx 内置 anchor-positioning CSS 的精确哈希。升级 Astryx 时需重新验证哈希与主题生成。

## 0.4.1 · 国际服 5 人剑试 / 10 人侠境优先
- 机制模块按组队副本覆盖，重点包括 5 人 Rouge & Rite、Compass & Chime、Pincer Paws；10 人 Horizon's Chart、Liminal Ascension、Gilded Wolf；另含 Dream Jinming Pool 两种人数与旧剑试。新增 Halcyon、Bai Chuyu、Lodestar Swordmaster、Bell Toller、Cat Emperor、Inkpincer Scorpion、Murong Yuan 的部分特定提示。
- 模块名称是已识别 Boss 对应的攻略类别，不等于已自动判断当前游戏副本或难度。不会将单人录像时间当作组队固定时间轴；所有估算仅由当前会话重复出现的提示学习。
- 参考新增：[Halcyon](https://www.whereguildsmeet.org/bosses/halcyon)、[Bai Chuyu](https://www.whereguildsmeet.org/bosses/bai-chuyu)、[Lodestar Swordmaster](https://www.whereguildsmeet.org/bosses/lodestar-swordmaster)、[Bell Toller](https://www.whereguildsmeet.org/bosses/bell-toller)、[Cat Emperor](https://www.whereguildsmeet.org/bosses/cat-emperor)、[Inkpincer Scorpion](https://www.whereguildsmeet.org/bosses/inkpincer-scorpion)、[Murong Yuan](https://www.whereguildsmeet.org/bosses/murong-yuan)。这些是社区攻略参考，实际团本 OCR 与完整机制覆盖仍需验收。

## 0.4.0 · DBM 型机制助手
- 已识别 Boss 后，仅对该 Boss 或通用机制的明确可见名称触发即时预警；原生 HUD 显示特殊警报、战斗观察计时和最多三条预计倒计时。一次明确匹配可预警，日志原有两次确认策略保持不变。
- 相同机制至少三次独立、稳定的重复观察后自动估算下一次出现时间；提前约 5 秒提醒，错过估算后停止该计时。无已验证的固定时轴时不会虚构倒计时。换 Boss、持续丢失画面或切焦点清空估算。
- 本机 Windows SAPI 异步英文语音，可静音，无声音可用时仍有视觉提醒。未修改游戏或注入输入。攻略参考 [Sleeping Daoist](https://www.whereguildsmeet.org/bosses/sleeping-daoist)、[Wayfarer](https://www.whereguildsmeet.org/bosses/wayfarer)、[Peng](https://www.whereguildsmeet.org/bosses/peng)、[Rosy-Faced Swordsworn](https://www.whereguildsmeet.org/bosses/rosy-faced-swordsworn)、[Yelu A'buli](https://www.whereguildsmeet.org/bosses/yelu-abuli) 、[Gilded Lament](https://www.whereguildsmeet.org/bosses/gilded-lament)、[Xiao Han](https://www.whereguildsmeet.org/bosses/xiao-han) 和 [挑战机制](https://www.whereguildsmeet.org/heros-realm-sword-trial)。游戏不同模式存在差异，机制内容为简明提示，仍需真实团本逐个验收；旧 Boss 和未覆盖机制默认不猜测。

## Companion 0.3.3 · 连续血条追踪与漏帧恢复

- 0.3.3 修复连续战斗中单次血条不可见导致时间轴错误拆分：保留已确认血条几何的短期锚点，仅从当前像素重新估算；漏帧不沿用旧血量，真实长间隔、两次丢失、尺寸变化或焦点中断后重新确认。较暗底条与低血量可借助锚点识别，但冷启动低血量与复杂场景仍可能漏报。
- 真实录像抽帧对比（Linux 运行相同 Rust detector，不是 Windows 实窗）：睡道人原稳定 25/112；新追踪按帧顺序 106/112，按实际采样长间隔重置 71/112。独立叶万山 7/54→36/54（保持实际长间隔则 23/54）。29 个无血条样本没有误报。两者均为野外/剧情 Boss，不能保证团本覆盖或真实 4K FPS。
- 生产采集先对窗口上方中央狭长区域做 GPU 局部拷贝，再用 Rust BGRA 几何检测红色 Boss 血条与深色底条。连续稳定轮廓后才输出**视觉填充比例估算**，区别于明确显示的 HP 数值；遮挡、空条、多个疑似底条时返回未知，不推断击杀。若画面明确显示准确百分比，优先记录文字值以免混用估算。
- 确认视觉血条后，仅 OCR 上方中央及右上区域；无视觉证据时回退既有四区标签识别。已知 Boss 名称、可见机制提示及右上明确时间经独立确认后加入 HUD 与时间轴；画面计时方向未知，观察时长不是实际战斗总时长。机制仅表示可见提示，不推断技能释放。未知 Boss 不会凭空命名。
- 继续保存本地历史、CSV/JSON、焦点暂停/恢复，不保存截图或原始文字，不注入或模拟输入。Boss 血条图中估算与实测类型分段，识别中断处断开。
- 实战适配证据：先前公开国际服睡道人视频 60.6 秒相邻两帧显示无数值标签的红条，实验像素填充约 65.6%；新实现覆盖其几何及多分辨率、暗色背景、歧义和低血量。另用公开英文睡道人单帧（Dexerto boss guide）离线真实 Rust detector 得到约 97.4% 可见填充，5 张公开攻略裁剪/非有效血条截图均未知。仅用于本地分析、未把第三方图像提交仓库。完整动态副本、实际 Windows OCR 对这些真实帧及 4K FPS 仍需实际验证。添加测试专用本地画面回放入口，不改变正式版目标窗口规则。CI 使用自建游戏形状测试窗口（不访问真实游戏）。

## Companion 基础功能

- 独立 Rust Win32 HUD 使用 `WS_EX_NOACTIVATE`, `WS_EX_TRANSPARENT`, `WS_EX_LAYERED` 和 `SWP_NOACTIVATE`。没有输入注入、点击或键盘模拟。
- 仅匹配已知燕云产品标题和可执行文件名，在目标前台时使用 Windows Graphics Capture，默认保留系统捕获指示。被拒绝时停止，不绕过。尚未验证全球服所有进程名与 UI 标签。
- 采集线程从 GPU 纹理裁剪最多 1 个血条局部区域及 4 个 OCR 局部矩形（OCR 每个不超过 960×300），再使用系统 OCR。约 0.83 Hz，检测到战斗标签以后约 1.3 Hz，上限不是实际速度；Windows 11 24H2+ 支持系统采集间隔，旧系统仅在应用层节流。没有视频录制、保存截图、上传画面或后台 AI 请求。 Time line 仅持久化结构化数值和时间戳。
- 仅从多个连续可靠场景标签推断装备、战斗、任务探索或活动界面，无法识别时显示未知。按单次会话记录场景进入/离开、采集中断与恢复、明确标注的 Boss HP 百分比/总伤害/战斗计时；本地原子保存并提供历史会话、事件筛选、血量观察图和 CSV/JSON 导出，不会把场景标签、观察时间或模糊数字冒充精确战斗事件、Boss HP 或 DPS。网站 yanyun.app 提供完整工具，兑换码仍在同一 App 中。真实 HUD/Font/性能需在目标系统验证。
- 性能验收目标（非已测结果）：同一 4K 场景用 PresentMon 比对无 HUD/有 HUD/有识别三组，平均 FPS 损失 ≤2%，1% low 损失 ≤3%，零意外焦点切换。CI GUI 测试只捕获自建窗口。

## 原有兑换码功能

从首页打开「兑换码助手」可访问 0.2.4 的候选码、个人领取记录与离线测试。旧自动化路径与 Companion 互斥，开始兑换先关闭 Companion。只在目标明确允许模拟操作时使用；真实游戏自动兑换仍未验证。附带 `offline-redemption.html` 是四码离线测试，无需游戏账号。

## Development

`npm ci && npm run test:all && npm run tauri build`；`cargo test --manifest-path src-tauri/companion/Cargo.toml --locked`。CI 的 `actual_window_capture_and_focus` 测试仅在 GitHub 托管 Windows 环境运行，创建独立合成窗口，不连接游戏。

### 0.3.1 复盘时间轴

- 每次启动 Companion 产生一个会话；退出或停止时结算。每 5 秒最多保存一次变化（结束时立即保存）；崩溃留下最近保存版本，可查看未正常结束的记录。最近 100 个会话在历史列表中，每会话最多保留最近 20,000 条事件，超限计数明确显示，未自动删除历史文件。
- 连续两次一致场景才确认，只有明确同一行标签数值才提取指标。5 秒无新画面或失去焦点时明确中断，重新采样重新确认；不把中断等同 Boss 结束，离开时只记录观察区间。
- CSV 和 JSON 在用户点击导出时写入 Downloads，不覆盖已有文件；本地记录目录为应用数据目录下 companion/timeline。血量图在中断/指标消失或长间隔时断开。
- 实际国际服标签、游戏 HUD、帧率未验证；合成 Windows fixture 不涉及正式游戏。

## 0.4.3 · 小燕中文语音包优化
- 原生 HUD 触发内置普通话 PCM 语音（原创短句，离线合成），不依赖系统中文语音库，不联网。
- 默认热血小燕（20 段带情绪指令的 Qwen3-TTS 语音），可选软萌小燕（20 段 Kokoro 清晰语音）、系统英文或静音。管理页「试听小燕」直接使用战斗播放路径；找不到默认音频输出时提示错误。
- 精确可见机制与估算预警用不同语音；只在游戏前台、识别新机制时播放，离开/静音停止。仍需真实游戏及实际扬声器验证。
- 原始台词、模型来源与 Apache-2.0 许可见 `src-tauri/companion/voices/`。

## 0.4.4 · 血量、时间、阶段三源机制助手
- 已识别机制可作为阶段锚点，15 个已配置 Boss 均可从本地战斗记录校准。Wayfarer 挡枪阶段显示下一步放伞提示；首次 Artifice Umbrella 的约 20 秒碰伞窗口基于国际服 2.4 社区攻略，按可见提示启动，仅视觉估算，下一机制出现即取消，不推断成功/失败。
- 血量触发与时间触发并非臆造固定阈值：从至少三个独立、开局接近满血且观测到低血量后正常离开战斗的本机拉怪记录学习，同一阶段同一机制仅出现一次才参与。仅在不同 DPS 节奏的历史中血量接近而时间差异较大（血量触发），或时间接近而血量差异较大（时间触发）才生成候选。两者同时稳定、缺少样本、缺失读数、切焦点、不同 Boss、明确矛盾时不猜测。精确 HP 与视觉填充估算不能混用。历史模式/难度未自动确认，候选仍是本机估算，不是权威触发条件。
- 进入战斗时若不是高血量开局，禁止从开怪计时推断；阶段可由明确可见提示重新锚定。HP 逼近预测阈值前用相邻同类型新鲜读数、连续下降二次确认；显示当前血量→估算阈值，并与预计时间条区分。当前可见机制优先于估算；切 Boss/脱战/捕获暂停清空当前阶段与预测。重复技能仍用当前战斗内的稳定间隔估算。新完整战斗结束自动更新候选，不要求重启。相同 Boss 名称与明确专属机制同时可见时允许保持已确认的护盾阶段，不猜测缺失 HP。新增精确机制观测记录（含同一帧可用血量），避免短暂提示只出现一次时丢失学习样本。
- 来源：[Horizon's Chart 国际服 2.4 机制攻略](https://www.wherewindsmeetgame.org/guides/where-winds-meet-horizons-chart)、[Rouge & Rite 国际服攻略](https://www.wherewindsmeetgame.org/guides/where-winds-meet-rouge-and-rite)、[Liminal Ascension 攻略及游戏提示](https://www.whereguildsmeet.org/guides/bai-chuyu-halcyon)、各 Boss 的上述机制页。攻略未提供全 15 Boss 的可核实固定触发百分比/开怪时间，不移植国服阈值、不把挑战目标计时误当机制本身。实战仍待验收。


## 双十组队助手
- 复用现有 yanyun.app 的 GraphQL 后端，使用已有公开 SharedGrouping 查询及 /c 或 /s 分享链接；不新建服务、数据库或账号。仅读取公开报名题目、状态、计划时间、总人数和座位占用，不读取成员身份、UID、流派。10 人 ACTIVITY 分享支持双十车，草稿、无效链接、异常人数拒绝；离线手填可明确生成非实时信息。
- 从桌面主界面的「双十组队」导入公开分享链接，生成招募和入队申请，一键复制；支持复制报名链接以及打开现有网站报名。关闭或满车不生成招募/申请。网站报名人数并非游戏实际进组人数。应用不自动发送聊天、不自动加入队伍。
- 当前公开端点连通性已检查，无真实用户分享码/真实账户登录与 Windows 浏览器打开实测；本地模拟响应、复制和 tab 切换测试覆盖核心流程。

## 0.4.5 · 原生快捷 HUD
- Windows 已确认燕云游戏窗口前台时，注册 Ctrl+Alt+F9 隐藏/显示 HUD、Ctrl+Alt+F10 静音/开启语音，不激活窗口；切走游戏或退出立即解除注册。已有快捷键冲突明确保持未注册，不覆写其他应用。隐藏 HUD 不中断只读记录。
- 同一百业账号同步后，如果存在已报名的未来车队，下一车的计划开车时间通过内存中的只读摘要显示于游戏 HUD；五分钟内高亮，计划时间到达后短暂显示，不把计划当实际进组。刷新、登出、过期和数据超时清空。没有额外后端、账号库或游戏输入，未安装/未授权或没有已报名计划时不显示。

## 我的百业帐户调度（0.4.5）
- 生产 OAuth discovery 与公开服务文档确认：直接将既有只读 OAuth 2.1 token 用于同一个 `https://yanyun.app/graphql`；旧 /mcp 路径已退役，无新后端。使用系统浏览器现有 Discord 登录，由玩家主动授权 read scope、PKCE S256 与短期本机回调（仅监听 127.0.0.1）。不读取浏览器 Cookie、不截取密码、不持久化令牌；关闭软件后需重新授权。未获授权时保留原公开分享链接及离线入口。
- 每分钟刷新已授权百业的双十（ACTIVITY 10 人）报名，显示已报和空位、已报名自己的车、计划开车时间及职责；平台有满车至少 1 奶规则，未知职责不猜测。满车、关闭、取消、过期或旧数据不生成招募；切换百业、退出登录、错误、重新排期立即清理旧提醒。报名不是实际游戏进组；只复制招募喊话与打开报名，不发游戏消息。系统语音车队提醒可选；原生 HUD 预告不依赖语音。
- 正式站身份和真实车队数据必须由玩家在本机明确授权后才能验证，本版只验证了公开 OAuth/GraphQL 合约、模拟授权、只读数据、改期/满车/切换/注销和实际 loopback 接收行为。没有生产账户访问或额外部署。

## 战斗复盘与准确性隔离（0.4.5）
- 本地历史会话提供逐 Boss 拉怪观察区间、分段血条 / 可见 HP 图、阶段锚点耗时、可见机制时间点、预计警报与其后画面确认的对照。可复制复盘 JSON / CSV；原始本地时间轴仍可导出，不上传截图、战斗或账号物料。新日志保留显式预计事件及观察、到期未确认、采集中断等结果；旧 v2 记录仍可复盘。没有证据不能称为实际漏报或语音已被玩家听见。
- 历史跨场校准以**明确可见的副本名称、5/10 人模式、难度**为前提（同一组合连续两帧确认），另一场必须完全相同才可用其历史规律。对于混合不同人数/难度、无法确认或标签矛盾的拉怪，保留复盘和本场可见机制 / 稳定重复间隔，不向后续场次学习触发。未知难度不会根据 Boss 名称猜测。OCR 使用原有小裁剪，无法保证真实国际服 HUD 有完整标签，因此跨场预测可能暂不启用，绝不把未知场次的经验硬套在不同模式上。
- 历史校准数与预测记录均仅表示本机观察；阶段观察时间不等于服务器精准时间，未观察 cue 不等于实际未释放。实际国际服 5/10 人本的 HUD、各模式名称、帧率和出声仍需玩家实战检验。


## 0.4.6 · 国际服副本攻略库
- 现有 Companion 增加「副本攻略」入口；5 人 / 10 人筛选，按副本及 Boss / 英文技能搜索，支持全队、坦克、治疗、输出分工与开荒速查。战斗助手中可从当前可见 Boss 跳转。
- 内置 15 个已有 DBM 模块的攻略，离线可读；提供开场准备、重点机制、翻车点、来源。阶段条目按机制组织，不承诺固定出招顺序、血量阈值或覆盖所有难度。
- 前端 DBM 规则表由原生 `assistant.rs`、`raid_triggers.rs` 直接生成（`npm run sync:raids`）；测试/构建检查一致性。攻略补充与自动提醒分开标记，攻略本身不触发预警。无新后端、无新增权限。
- 社区资料截至 2026-12-28，各 Boss 内有直接参考链接；实际难度与机制以游戏为准。当前覆盖为已配置 15 Boss，不代表所有国际服副本，未逐一实战确认。


## 0.4.8 · 实机中文名称识别
- 真实国际服 2560×1440 游戏界面中，天涯客名字位于顶部 2–3%，原 OCR 截取范围从下方开始；改为顶部小区域独立 OCR。支持已知 Boss 的中文简体/繁体与英文名，显式选择系统已安装的中文识别器；缺失时明确提示，不自动安装系统组件。
- 连续两次独立可见名称匹配后显示 Boss，并标出对应攻略。直接可见的副本名称与按 Boss 匹配的攻略分开。未确认人数、难度时仍不启用跨场校准；名字出现不等于开怪，不从单独名称开始计时。
- 首次 OAuth 仍经系统浏览器；可主动勾选记住登录，Windows 凭据管理器保存只读刷新凭据；退出清除，无新后端。

## 0.4.9 · 原生副本速查
- 游戏窗口内识别到已有攻略的 Boss 后，原生 HUD 自动显示开场准备与三条重点机制，开怪后仍保留机制处理速查，警报、时间条优先显示。攻略和桌面攻略库同源生成；不是固定顺序，不新增推测或自动触发。离开游戏、名称丢失或采集过期后清除对应攻略。
 - 机制识别：已有 Boss 名称时，原有上方 OCR 未命中才检查两段有界屏幕中央提示区；明确规则命中即展示处理动作，不依赖战斗计时。只有已确认战斗才产生原有警报、语音和历史学习。真实游戏窗口的机制位置及识别率仍须实战确认。

- 真实录像离线回归：720p 国际服单人睡道人 27 个画面样本，保留严格检测并增加受限半透明条候选后，Rust 稳定血条样本由 12/27 提升至 26/27。缩小文字识别区及战斗中的单次漏读容忍仅改善少量低清 OCR 样本（替代 OCR 方案，非 Windows OCR）；完整国际服团本与所有机制尚未验收。依据 [视频攻略的逐机制索引](https://www.whereguildsmeet.org/guides/wayfarer-peng-onion) 及 [中文机制名](https://news.17173.com/content/02092026/102455999.shtml) 补齐天涯客三项明确即时提示，不导入录像时间轴。
