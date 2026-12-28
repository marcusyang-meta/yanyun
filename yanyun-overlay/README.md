# Yanyun Overlay / Companion 0.3.0

同一安装包现包含只读游戏 Companion 和原有兑换码助手。解压运行 `yanyun-code-overlay.exe`，首页点击「开启游戏 Companion」，设置窗最小化。在已获准使用外部屏幕辅助的游戏环境中，将燕云切到前台即可等待识别；无边框全屏推荐。独占全屏、捕获内容受保护时不能保证可用。切走游戏立即停止采集并隐藏 HUD，重新回到游戏自动重连；在设置界面点击停止可完全关闭。

## Companion

- 独立 Rust Win32 HUD 使用 `WS_EX_NOACTIVATE`, `WS_EX_TRANSPARENT`, `WS_EX_LAYERED` 和 `SWP_NOACTIVATE`。没有输入注入、点击或键盘模拟。
- 仅匹配已知燕云产品标题和可执行文件名，在目标前台时使用 Windows Graphics Capture，默认保留系统捕获指示。被拒绝时停止，不绕过。尚未验证全球服所有进程名与 UI 标签。
- 采集线程从 GPU 纹理裁剪最多 4 个局部矩形，每个不超过 960×300，再使用系统 OCR。约 0.83 Hz，检测到战斗标签以后约 1.3 Hz，上限不是实际速度；Windows 11 24H2+ 支持系统采集间隔，旧系统仅在应用层节流。没有视频录制、保存截图、上传画面或后台 AI 请求。
- 仅从多个连续可靠场景标签推断装备、战斗、任务探索或活动界面，无法识别时显示未知。本次会话内存记录最近 50 次分类变更（可复制），不会把场景标签、观察时间或模糊数字冒充精确战斗事件、Boss HP 或 DPS。网站 yanyun.app 提供完整工具，兑换码仍在同一 App 中。真实 HUD/Font/性能需在目标系统验证。
- 性能验收目标（非已测结果）：同一 4K 场景用 PresentMon 比对无 HUD/有 HUD/有识别三组，平均 FPS 损失 ≤2%，1% low 损失 ≤3%，零意外焦点切换。CI GUI 测试只捕获自建窗口。

## 原有兑换码功能

从首页打开「兑换码助手」可访问 0.2.4 的候选码、个人领取记录与离线测试。旧自动化路径与 Companion 互斥，开始兑换先关闭 Companion。只在目标明确允许模拟操作时使用；真实游戏自动兑换仍未验证。附带 `offline-redemption.html` 是四码离线测试，无需游戏账号。

## Development

`npm ci && npm run test:all && npm run tauri build`；`cargo test --manifest-path src-tauri/companion/Cargo.toml --locked`。CI 的 `actual_window_capture_and_focus` 测试仅在 GitHub 托管 Windows 环境运行，创建独立合成窗口，不连接游戏。
