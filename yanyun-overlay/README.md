# 燕云兑换码助手 · 0.2.4
Tauri 2 + React，Windows 桌面窗口与置顶浮窗。自动兑换是首次校准的本地桌面 UI 循环实验，不是直连游戏 API，也不注入游戏。0.2.4 默认一键识别当前页面，不需要先手动校准。通过本地 OCR 识别唯一可确认的设置菜单、兑换入口、弹窗、输入与确认按钮，再逐码兑换；遇到无法识别的界面必须停止。公开流程参考 https://wwm.zone/wwm-autocode/ 。
- 启动时（距上次成功同步超过六小时或首次打开）从 codes.yar.gg 读取公开候选码。手动导入、去重、保留大小写。游戏确认之前不视为已领。
- 手动复制模式保留。自动流程使用普通桌面点击、剪贴板粘贴与 Windows 自带的 OCR；校验实际输入文字和窗口、固定视觉锚点后才点击兑换，识别新交易提示后才记录结果及继续。按住 Esc 或切换窗口可停止；未识别结果、焦点变化、验证码或错误等会停止，不盲目重试。无需管理员权限。不会绕过防护。
- 默认自动识别（仅限已获授权的目标）：目标应用已打开时点击“确认目标已获授权 · 开始自动兑换”，助手最小化并检查前台目标，根据可见文字识别页面。不会自动启动游戏，也不会对不认识的场景盲目按键；若未识别菜单/设置/兑换界面，会停止并显示原因。8 点手动校准仅保留为高级选项。
- 可选手动校准（仅限已获授权的目标）：打开设置 → 其他 → 账号信息，先在兑换弹窗关闭状态校准「入口中心」与「设置页固定标题」；再手动打开兑换弹窗，校准另外六点（输入框两角、确认按钮、弹窗专属固定标题、结果提示两角）。每点按钮有五秒倒计时，在目标窗口内将鼠标停到对应位置。选择不同、静止且有纹理的页面和弹窗标题；结果区域应在两种状态下都只覆盖瞬时提示，空闲时为空。输入区域需覆盖完整文字。回到设置页，点击一键自动兑换并切回校准窗口。每次只有识别到设置页时才打开弹窗，已有弹窗则不重复打开；识别不到两种状态、弹窗没有出现或上次提示未清空则停止，不猜测、不重复点击确认。新窗口或大小变化须重新校准。每轮至多 200 码。奖励仍需用户在游戏邮件中核对领取。
- 截图只在本机内存内处理；不上传 UID、截图、账号数据；不会读取游戏内存，不抓包，不绕过反作弊。自动输入覆盖剪贴板。不要在目标应用不允许自动化时运行。网易国际服 EULA §4.5 限制未经授权的自动化、模拟游戏操作；本功能未获得游戏方许可，不保证正式服可以或允许使用：https://store.steampowered.com/eula/3564740_eula_0
- 先使用独立离线测试：打包产物包含 `offline-redemption.html`，用浏览器打开，助手选择「离线测试」模式，队列固定为四个合成码（TESTSUCCESS、TESTALREADY、TESTEXPIRED、TESTUNKNOWN），不导入或更改真实领取记录，且原生操作仅接受离线测试页。默认自动识别无需校准，点击运行离线测试，预期页面显示 Opened: 4、Attempts: 4、助手确认三项并停在 TESTUNKNOWN；每次提交后模拟弹窗会关闭。如果之前进行了手动校准，打开弹窗会计入 Opened，先刷新页面再开始独立测试；不要以模拟结果推断正式服兼容性。只在确认有许可的目标上使用。云端 Windows 独立静态位图 OCR 已通过，交互桌面的原生 OCR、坐标与实际游戏行为尚未实测；不要把此原型当成已验证的实用 Windows 版本。
- 浮窗仅保证普通桌面合成路径；真正独占全屏与原生安装包仍需 Windows 实测。
## 运行和构建
需要 Node 24 和 Windows 上的 Tauri 2 构建环境（Rust、MSVC、WebView2）。
`npm ci` → `npm run test:all` → `npm run tauri dev` → `npm run tauri build`。
GitHub Actions Windows 工作流（Overlay 相关 PR 或手动触发）会检查 PowerShell 语法、运行自动识别合成数据与静态位图 OCR 测试，并尝试隔离的 Windows GUI 测试后产出 NSIS 安装包和可执行文件，不自动发布，无代码签名。Windows 原生实际运行需单独验证。
浏览器 UI 预览：`npm run dev`。浏览器仅支持导入与复制，桌面自动化按钮禁用。

## Monorepo integration
This directory is the new standalone Tauri desktop client; it does not restore the retired Electron app, and does not depend on deprecated product REST routes. Run npm commands from this directory (independent lockfile). CI is `.github/workflows/overlay-build.yml` at the repository root; existing web/mobile/backend/OG workflows are untouched. The unsigned Windows build is a test artifact, not a production release.
