# 0.6.2 source review

Local validation summary: Node 78, Vitest/jsdom 32, and Rust 72 passed (3 desktop-only tests ignored); 18 packet-monitor unit tests passed independently. See [the source review notes](PACKET_MONITOR.md) for the remaining validation gates. Real capture replay evidence stays in local private materials and is not included in this repository.

# 0.2.0 测试记录（2026-12-27）
- Node: 17 项通过（原 11 项 + 6 项自动流程：状态分类、混合窗口/边界校验、队列去重及顺序、未知/旧提示停止、停止后的已确认结果、原生报错时停止）。
- Vitest/jsdom: 3 项原有 UI 交互通过（导入、复制、手动确认、持久化、浮窗切换、失败处理）。
- Vite 生产构建成功，JS/CSS 压缩约 82 KB；不是 EXE 体积。
- 0.1.0 真实公开码表解析曾得到 97 个候选码，不是已领码。此前浏览器实际检查了主窗口与紧凑浮窗。
- 0.2.0 Windows [CI 52102084376](https://github.com/marcusyang-meta/yanyun/actions/runs/52102084376) 已通过 npm 测试、PowerShell 5.1 语法检查、Tauri/MSVC 编译与 NSIS 打包；产物 ZIP SHA-256 和两个 PE 文件头已核验。Win32 输入、Windows OCR、窗口捕获及真实游戏行为仍未在交互桌面验证。
- 提供本地独立模拟兑换页用于进一步 Windows 测试。没有对游戏账户进行任何提交或兑换。

## 0.2.1 离线隔离改进
- 新增两项测试（18 Node + 4 Vitest = 22 项）：即使真实缓存中有正式码，离线队列始终仅四个固定合成码；前三个记录结果、第四个未知停止；真实记录不写入、不混入。窗口模式不匹配在原生模块中拒绝，仍待 Windows 实际 GUI 验证。
- CI 产物同时包含模拟 HTML 与说明，便于离线 Windows 验收。原生 OCR、窗口捕获和正式服行为未声称已通过实测。

## 0.2.3 自动打开兑换弹窗循环
- 本地 Node 20 项、Vitest/jsdom 4 项通过，Vite 构建通过。新增与弹窗关闭/打开生命周期一致的离线合成页面、批处理走四个测试码的端到端 DOM 检查；三个明确结果记账，第四个验证提示停止。
- Windows CI 增加直接测试实际 PowerShell EnsureDialog 函数的五项合成状态用例（首次打开、已经打开、未知画面、弹窗未开、焦点丢失）；不用真实桌面、截图或输入。这不代表平台原生 UI 已经实际操作过。
- Windows Server 2025 独立静态 OCR 探针 [52168819577](https://github.com/marcusyang-meta/yanyun/actions/runs/52168819577) 通过 PowerShell 5.1 en-US 合成文字识别。
- 未执行真实游戏或用户 Windows 桌面测试，不能保证正式服允许或兼容。

## 0.2.4 免手动校准的一键模式
- 本地 22 Node + 4 Vitest 共 26 项通过、Vite 构建通过。默认自动模式无 8 点校准/额外确认框的启动条件，手动高级模式保留。
- Windows CI 新增实际 PowerShell 的合成 OCR 行定位、静态位图 OCR、模拟自动循环与未知画面零输入检查；另外尝试隔离 hosted-runner GUI fixture，结果以 CI 实际日志为准。
- 未操作用户游戏账号或桌面，网易自动化许可和真实游戏 GUI 兼容性未获确认。
