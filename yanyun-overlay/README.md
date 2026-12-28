# 燕云兑换码助手 · 0.2.2
Tauri 2 + React，Windows 桌面窗口与置顶浮窗。0.2.2 默认是国际服**真实游戏内兑换引导**，不是模拟网页，也不是网易官方客户端。
## 国际服实际兑换流程
1. 玩家完成角色创建和新手流程后，在游戏中按 Esc，打开设置 → 其他（Other）→ 账号信息 → 兑换码（Exchange Code）。
2. 浮窗同步、去重公开候选码，点击复制当前码。在游戏中打开兑换弹窗，粘贴并确认。根据实际结果，在浮窗选择兑换成功、已用过、失效或跳过；助手记录结果并复制下一码。若弹窗关闭，重新打开再操作。没有读取到实际游戏结果，不应标记成功。
3. 所有码兑换完成后，回到游戏主菜单打开邮件，核对/领取奖励。兑换成功与领取邮件附件是两件事；0.2.2 单独保存“未核对邮件”的成功兑换记录，即使码从社区列表消失也保留。只有用户确认“已核对邮件”才清除提醒；这不代表应用读过邮件或领取过任何奖励。
4. 当前兑换记录属于本地助手的单份历史；不要混用多个游戏账号的领取记录。公开社区候选码可能已过期、有地区或角色限制，最终以游戏实际结果为准。

流程参考独立工具作者公开说明 https://wwm.zone/wwm-autocode/ ；网易官方活动公告确认兑换码在游戏内使用：https://www.wherewindsmeetgame.com/202607/bjsjm2/en/ 。本工具没有获取网易自动化授权，因此正式服默认只复制、引导和由用户确认结果。实验自动化仍在单独折叠面板内，**只用于明确允许自动化的目标或隔离离线测试**；勿在未授权的正式服运行。
## 功能与测试
- 启动时（距上次成功同步超过六小时或首次打开）从 codes.yar.gg 读取公开候选码。手动导入、去重、保留大小写。游戏确认之前不视为已领。
- 手动复制模式保留。自动流程使用普通桌面点击、剪贴板粘贴与 Windows 自带的 OCR；校验实际输入文字和窗口、固定视觉锚点后才点击兑换，识别新交易提示后才记录结果及继续。按住 Esc 或切换窗口可停止；未识别结果、焦点变化、验证码或错误等会停止，不盲目重试。无需管理员权限。不会绕过防护。
- 界面校准：打开允许自动操作的兑换界面，分别选中六点并在倒计时内把鼠标停到相应位置。输入区域应覆盖完整文字；固定视觉锚点选静止标题/图标，远离按钮；结果区域只覆盖提示。点击自动兑换并切回窗口，处理时助手最小化。新窗口、大小变化须重新校准。每一轮至多 200 个公开候选码。
- 截图只在本机内存内处理；不上传 UID、截图、账号数据；不会读取游戏内存，不抓包，不绕过反作弊。自动输入覆盖剪贴板。不要在目标应用不允许自动化时运行。网易国际服 EULA §4.5 限制未经授权的自动化、模拟游戏操作；本功能未获得游戏方许可，不保证正式服可以或允许使用：https://store.steampowered.com/eula/3564740_eula_0
- 先使用独立离线测试：打包产物包含 `offline-redemption.html`，用浏览器打开，助手选择「离线测试」模式，队列固定为四个合成码（TESTSUCCESS、TESTALREADY、TESTEXPIRED、TESTUNKNOWN），不导入或更改真实领取记录，且原生操作仅接受离线测试页。校准后运行，预期页面显示 Attempts: 4、助手确认三项并停在 TESTUNKNOWN；不要以模拟结果推断正式服兼容性。只在确认有许可的目标上使用。云端 Windows PowerShell 5.1 的独立静态位图 OCR 已验证（仅英文合成测试码），实际交互桌面 OCR、坐标与游戏行为仍未实测；不要把此实验功能当成正式服验证结果。
- 浮窗仅保证普通桌面合成路径；真正独占全屏与原生安装包仍需 Windows 实测。
## 运行和构建
需要 Node 24 和 Windows 上的 Tauri 2 构建环境（Rust、MSVC、WebView2）。
`npm ci` → `npm run test:all` → `npm run tauri dev` → `npm run tauri build`。
GitHub Actions Windows 工作流（Overlay 相关 PR 或手动触发）会检查 PowerShell 语法、运行测试并产出 NSIS 安装包和可执行文件，不自动发布，无代码签名。Windows 原生实际运行需单独验证。
浏览器 UI 预览：`npm run dev`。浏览器仅支持导入与复制，桌面自动化按钮禁用。

## Monorepo integration
This directory is the new standalone Tauri desktop client; it does not restore the retired Electron app, and does not depend on deprecated product REST routes. Run npm commands from this directory (independent lockfile). CI is `.github/workflows/overlay-build.yml` at the repository root; existing web/mobile/backend/OG workflows are untouched. The unsigned Windows build is a test artifact, not a production release.
