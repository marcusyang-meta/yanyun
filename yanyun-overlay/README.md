# 燕云兑换码助手 · 0.2.1
Tauri 2 + React，Windows 桌面窗口与置顶浮窗。自动兑换是一个首次校准的本地桌面 UI 实验功能，不是直连游戏 API，也不注入游戏。
- 启动时（距上次成功同步超过六小时或首次打开）从 codes.yar.gg 读取公开候选码。手动导入、去重、保留大小写。游戏确认之前不视为已领。
- 手动复制模式保留。自动流程使用普通桌面点击、剪贴板粘贴与 Windows 自带的 OCR；校验实际输入文字和窗口、固定视觉锚点后才点击兑换，识别新交易提示后才记录结果及继续。按住 Esc 或切换窗口可停止；未识别结果、焦点变化、验证码或错误等会停止，不盲目重试。无需管理员权限。不会绕过防护。
- 界面校准：打开允许自动操作的兑换界面，分别选中六点并在倒计时内把鼠标停到相应位置。输入区域应覆盖完整文字；固定视觉锚点选静止标题/图标，远离按钮；结果区域只覆盖提示。点击自动兑换并切回窗口，处理时助手最小化。新窗口、大小变化须重新校准。每一轮至多 200 个公开候选码。
- 截图只在本机内存内处理；不上传 UID、截图、账号数据；不会读取游戏内存，不抓包，不绕过反作弊。自动输入覆盖剪贴板。不要在目标应用不允许自动化时运行。网易国际服 EULA §4.5 限制未经授权的自动化、模拟游戏操作；本功能未获得游戏方许可，不保证正式服可以或允许使用：https://store.steampowered.com/eula/3564740_eula_0
- 先使用独立离线测试：打包产物包含 `offline-redemption.html`，用浏览器打开，助手选择「离线测试」模式，队列固定为四个合成码（TESTSUCCESS、TESTALREADY、TESTEXPIRED、TESTUNKNOWN），不导入或更改真实领取记录，且原生操作仅接受离线测试页。校准后运行，预期页面显示 Attempts: 4、助手确认三项并停在 TESTUNKNOWN；不要以模拟结果推断正式服兼容性。只在确认有许可的目标上使用。原生 OCR、坐标与实际游戏行为尚未实测；不要把此原型当成已验证的实用 Windows 版本。
- 浮窗仅保证普通桌面合成路径；真正独占全屏与原生安装包仍需 Windows 实测。
## 运行和构建
需要 Node 24 和 Windows 上的 Tauri 2 构建环境（Rust、MSVC、WebView2）。
`npm ci` → `npm run test:all` → `npm run tauri dev` → `npm run tauri build`。
GitHub Actions Windows 工作流（Overlay 相关 PR 或手动触发）会检查 PowerShell 语法、运行测试并产出 NSIS 安装包和可执行文件，不自动发布，无代码签名。Windows 原生实际运行需单独验证。
浏览器 UI 预览：`npm run dev`。浏览器仅支持导入与复制，桌面自动化按钮禁用。

## Monorepo integration
This directory is the new standalone Tauri desktop client; it does not restore the retired Electron app, and does not depend on deprecated product REST routes. Run npm commands from this directory (independent lockfile). CI is `.github/workflows/overlay-build.yml` at the repository root; existing web/mobile/backend/OG workflows are untouched. The unsigned Windows build is a test artifact, not a production release.
