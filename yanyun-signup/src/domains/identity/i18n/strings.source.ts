/* fbtee declaration surface for the identity domain (hand-maintained): this
 * domain's UI-copy declarations, one section (area) = one
 * XxxFbtUtils abstract class, one string = one static method on it,
 * one method = one fbs call. A string's identity is the declaration
 * itself (domain + export name <section>_<method>); the desc
 * is a natural-language note FOR TRANSLATORS -- what the string is,
 * where it appears, what its parameters mean -- never a key.
 * Descriptions follow the role-first paradigm: '<Role> for
 * <surface>, used for <purpose>' — the copy's role first (Title
 * text, Button label, Hint text, Error message, ...), then the
 * feature surface it belongs to, then what it is used for,
 * written from the real call site; parameters are explained in
 * the used-for part. Source
 * locale zh-CN; translations live in platform/i18n/translations/*.json
 * and hang off the id codegen stamps into each of their entries.
 * scripts/i18n-codegen.mjs collects the per-domain declaration files
 * into the compiled strings.ts / catalogs / CATALOG projection; after
 * editing copy, rerun it (--check runs in CI). Shared copy (common,
 * errors, legal, ...) is declared by the platform domain and reached
 * through its text util, never duplicated here. The StringParams/pv
 * prelude is repeated per file so each file typechecks standalone;
 * codegen extracts the class blocks only.
 */
import type { FbsAPI } from 'fbtee/server';

export type StringParams = Record<string, unknown>;

function pv(p: StringParams | undefined, name: string): string {
  const v = p ? p[name] : undefined;
  return v === undefined ? '{' + name + '}' : String(v);
}

export abstract class SiteFbtUtils {
  static title(fbs: FbsAPI) { return fbs("百业集结", "Site name for the app, used as the main title in the page header and the browser tab across all pages."); }
  static subtitle(fbs: FbsAPI) { return fbs("燕云十六声 · 国际服百业车队与攻略集散地 —— 择一业而入，共赴双十。", "Tagline for the landing page, used under the site name to describe the site as a guild squad and strategy hub for the global server of Where Winds Meet."); }
  static heroAlt(fbs: FbsAPI) { return fbs("水墨山水", "Alt text for the ink-wash mountain hero illustration, used by screen readers and shown when the landing page hero image cannot load."); }
  static seal(fbs: FbsAPI) { return fbs("燕", "Seal character for the site logo mark, used as the compact brand glyph in the header."); }
}

export abstract class LoginFbtUtils {
  static cardTitle(fbs: FbsAPI) { return fbs("先登录，再入江湖", "Title text for the login card, used as the heading shown to signed-out visitors before they authenticate."); }
  static cardBody1(fbs: FbsAPI) { return fbs("本站需用 Discord 账号认证后使用。", "Body text for the login card, used to state that the site requires Discord account authentication."); }
  static cardBody2(fbs: FbsAPI) { return fbs("登录后将按你所在的 Discord 服务器，展示你有权限访问的百业。", "Body text for the login card, used to explain that the guilds shown after login are determined by the Discord servers the user belongs to."); }
  static button(fbs: FbsAPI) { return fbs("用 Discord 登录", "Button label for the login card, used to start the Discord OAuth sign-in flow."); }
  static privacy(fbs: FbsAPI) { return fbs("我们会读取并保存你的 Discord 昵称、头像、服务器列表与登录授权，用于成员校验与提醒功能，详见隐私政策", "Privacy notice for the login card, used under the login button to summarize which Discord data is read and stored and to point to the privacy policy."); }
  static sessionExpiredTitle(fbs: FbsAPI) { return fbs("登录已过期", "Title text for the session-expired dialog, used as the heading shown when a page that was signed in discovers its session is no longer valid."); }
  static sessionExpiredBody(fbs: FbsAPI) { return fbs("你的登录状态已失效。在新窗口重新登录后，回到本页重试即可——本页未提交的内容会保留。", "Body text for the session-expired dialog, used to explain that signing in again in a new window restores the session while unsubmitted content stays on the current page."); }
  static sessionExpiredStayLabel(fbs: FbsAPI) { return fbs("稍后再说", "Button label for the session-expired dialog, used to dismiss the prompt and stay on the current page without signing in again yet."); }
}

export abstract class UserBarFbtUtils {
  static logout(fbs: FbsAPI) { return fbs("退出登录", "Button label for the top user bar, used to sign the current user out."); }
  static loggingOut(fbs: FbsAPI) { return fbs("退出中…", "Button label for the top user bar, used while a sign-out request is in progress."); }
  static settings(fbs: FbsAPI) { return fbs("个人资料", "Button label for the top user bar, used to open the personal profile settings dialog."); }
}

export abstract class SettingsFbtUtils {
  static title(fbs: FbsAPI) { return fbs("个人资料", "Title text for the profile settings dialog, used as the dialog heading."); }
  static discordLabel(fbs: FbsAPI) { return fbs("Discord 账号", "Field label for the profile settings dialog, used for the read-only row that shows the signed-in Discord account."); }
  static languageLabel(fbs: FbsAPI) { return fbs("语言", "Field label for the profile settings dialog, used for the interface language selector."); }
  static languageHint(fbs: FbsAPI) { return fbs("选择「自动」时，App 跟随系统语言，网页版跟随浏览器语言。手动选择的语言会保存到账号，在两端生效。", "Hint text for the profile language selector, used to explain automatic language detection in the app and browser and how a manual choice applies across devices."); }
  static autoLabel(fbs: FbsAPI) { return fbs("自动", "Option label for the profile language selector, used to follow the system language in the app or the browser language on the web."); }
  static langZhCn(fbs: FbsAPI) { return fbs("简体中文", "Option label for the language selector, used for the Simplified Chinese choice."); }
  static langZhTw(fbs: FbsAPI) { return fbs("繁體中文", "Option label for the language selector, used for the Traditional Chinese choice."); }
  static langEn(fbs: FbsAPI) { return fbs("English", "Option label for the language selector, used for the English choice."); }
  static langEs(fbs: FbsAPI) { return fbs("Español", "Option label for the language selector, used for the Spanish choice."); }
  static langFr(fbs: FbsAPI) { return fbs("Français", "Option label for the language selector, used for the French choice."); }
  static savedText(fbs: FbsAPI) { return fbs("已保存", "Confirmation text for profile settings, used as a transient notice after a change is saved."); }
  static themeLabel(fbs: FbsAPI) { return fbs("主题", "Field label for the profile settings dialog, used for the UI theme (chrome variant) selector."); }
  static themeHint(fbs: FbsAPI) { return fbs("只改变顶栏、页签与弹窗等界面框架的质感，内容本身不变；保存在你的账号里，网页与手机同步生效。", "Hint text for the theme selector in profile settings, used to explain that the theme only changes the control-layer chrome (bars, tabs, dialogs) while content stays the same, and that the choice is stored on the account and applies on web and mobile alike."); }
  static themeClassicLabel(fbs: FbsAPI) { return fbs("经典", "Option label for the theme selector, used for the classic ink-and-gold chrome theme."); }
  static appearanceLabel(fbs: FbsAPI) { return fbs("外观", "Field label for the profile settings dialog, used for the light / dark / system appearance selector."); }
  static appearanceHint(fbs: FbsAPI) { return fbs("浅色、深色或跟随系统；保存在这台设备上，与网页同一口径。", "Hint text for the appearance selector in profile settings, used to explain that light, dark, or follow-system is stored on this device, matching the web appearance rule."); }
  static appearanceLightLabel(fbs: FbsAPI) { return fbs("浅色", "Option label for the appearance selector, used for the light appearance."); }
  static appearanceDarkLabel(fbs: FbsAPI) { return fbs("深色", "Option label for the appearance selector, used for the dark appearance."); }
  static appearanceSystemLabel(fbs: FbsAPI) { return fbs("跟随系统", "Option label for the appearance selector, used for following the system appearance."); }
  static themeGlassLabel(fbs: FbsAPI) { return fbs("玻璃", "Option label for the theme selector, used for the Liquid Glass chrome theme (translucent, blurred control layer in the iOS 27 style)."); }
  static calendarSectionTitle(fbs: FbsAPI) { return fbs("日历订阅", "Section title in profile settings for the personal calendar subscription (an iCalendar feed of the cars the member has signed up for)."); }
  static calendarHint(fbs: FbsAPI) { return fbs("把这个链接粘贴到日历应用的「订阅日历」里，你报名的车队会自动同步过去。链接包含你的专属凭证，请勿外传；怀疑泄露时可重置链接，旧链接会立即失效。", "Hint text in profile settings explaining the calendar subscription link: pasting it into a calendar app's subscribe feature syncs the member's signed-up cars automatically, the link carries a personal credential that must not be shared, and resetting the link invalidates the old one immediately."); }
  static calendarCopyLabel(fbs: FbsAPI) { return fbs("复制订阅链接", "Button label in profile settings, used to copy the personal calendar subscription link to the clipboard."); }
  static calendarCopiedText(fbs: FbsAPI) { return fbs("订阅链接已复制", "Confirmation text in profile settings, used as a transient notice after the calendar subscription link is copied."); }
  static calendarResetLabel(fbs: FbsAPI) { return fbs("重置订阅链接", "Button label in profile settings, used to reset the personal calendar subscription link (a new token is minted and the old link stops working)."); }
  static calendarResetDoneText(fbs: FbsAPI) { return fbs("订阅链接已重置，旧链接已失效", "Confirmation text in profile settings, used as a transient notice after the calendar subscription link has been reset."); }
  static calendarName(fbs: FbsAPI) { return fbs("我的车队", "Calendar display name written into the personal iCalendar feed (X-WR-CALNAME), shown by calendar apps as the subscribed calendar's name."); }
  static calendarDurationNote(fbs: FbsAPI) { return fbs("时长为预估：车队未设结束时间，按 2 小时计。", "Note written into every event description of the personal iCalendar feed, stating that the duration is an estimate: cars have no set end time, so the feed counts two hours from the start."); }
}

export abstract class PickerFbtUtils {
  static myGuilds(fbs: FbsAPI) { return fbs("我的百业", "Section heading for the guild picker, used above the list of guilds the signed-in user can access."); }
  static myGuildsEn(fbs: FbsAPI) { return fbs("My Guilds", "English companion text for the guild picker, used next to the my-guilds heading as a decorative subtitle."); }
  static emptyTitle(fbs: FbsAPI) { return fbs("你还没有可用的百业", "Empty-state title for the guild picker, used when the signed-in user has no guilds available."); }
  static emptyBody(fbs: FbsAPI) { return fbs("百业按 Discord 服务器划分：你所在的服务器若已绑定百业，它会出现在这里。若还没有，你可以把自己管理的服务器绑成一个新百业。", "Empty-state body for the guild picker, used to explain that guilds are scoped to Discord servers, that bound guilds of the user's servers appear here, and that the user can bind a server they manage as a new guild."); }
  static createGuild(fbs: FbsAPI) { return fbs("创建百业", "Button label for the guild picker, used to start creating a new guild."); }
  static createGuildMore(fbs: FbsAPI) { return fbs("+ 创建新百业", "Button label for the guild picker, used to create another guild when the user already has guilds listed."); }
  static joinOtherGuild(fbs: FbsAPI) { return fbs("加入其他百业", "Menu item label in the guild switcher dropdown, used to open the recruit directory and apply to join another guild."); }
}

export abstract class CreateFbtUtils {
  static backLink(fbs: FbsAPI) { return fbs("我的百业", "Back link for the create-guild page, used at the top of the page to return to the user's guild list."); }
  static title(fbs: FbsAPI) { return fbs("创建百业", "Title text for the create-guild page, used as the page heading."); }
  static subtitle(fbs: FbsAPI) { return fbs("绑定一个你管理的 Discord 服务器 —— 之后只有该服务器的成员能看到并使用这个百业。", "Subtitle for the create-guild page, used to explain that a Discord server the user manages gets bound and only its members can see and use the guild."); }
  static nameLabel(fbs: FbsAPI) { return fbs("百业名", "Field label for the create-guild form, used for the guild name input."); }
  static namePlaceholder(fbs: FbsAPI) { return fbs("如：叽哩呱啦", "Placeholder text for the create-guild form, used in the guild name input as an example name."); }
  static slugLabel(fbs: FbsAPI) { return fbs("访问标识 slug（网址后缀，只能小写字母 / 数字 / 连字符）", "Field label for the create-guild form, used for the slug input and to state the allowed characters for the URL suffix."); }
  static slugPlaceholder(fbs: FbsAPI) { return fbs("如：my-guild", "Placeholder text for the create-guild form, used in the slug input as an example slug."); }
  static slugChecking(fbs: FbsAPI) { return fbs("检查中…", "Status text for the slug field on the create-guild form, used while the slug availability check is running."); }
  static slugAvailable(fbs: FbsAPI, p?: StringParams) { return fbs(["✓ yanyun.app/", fbs.param("slug", pv(p, "slug")), " 可用"], "Status text for the slug field on the create-guild form, used to confirm the slug can be used, where {slug} is the full public URL of the new guild."); }
  static slugTaken(fbs: FbsAPI) { return fbs("✗ 已被占用或不符合规则", "Status text for the slug field on the create-guild form, used when the slug is taken or does not meet the format rules."); }
  static slugNote(fbs: FbsAPI) { return fbs("创建后不可更改", "Note for the slug field on the create-guild form, used to warn that the slug cannot be changed after creation."); }
  static serverLabel(fbs: FbsAPI) { return fbs("绑定 Discord 服务器（仅列出你有管理权限的）", "Field label for the create-guild form, used for the Discord server selector, which lists only servers the user can manage."); }
  static noServers1(fbs: FbsAPI) { return fbs("你还没有任何可管理的 Discord 服务器。", "Empty-state text for the create-guild form, used as the first line when the user manages no Discord servers."); }
  static noServers2(fbs: FbsAPI) { return fbs("先在 Discord 里建一个服务器（或拿到管理员权限），重新登录刷新列表后再来创建。", "Empty-state text for the create-guild form, used as the second line to tell the user to create a server or obtain admin rights in Discord and then sign in again to refresh the list."); }
  static submit(fbs: FbsAPI) { return fbs("创建百业", "Button label for the create-guild form, used to submit the form and create the guild."); }
  static submitting(fbs: FbsAPI) { return fbs("创建中…", "Button label for the create-guild form, used while guild creation is in progress."); }
  static toastNameShort(fbs: FbsAPI) { return fbs("百业名至少 2 个字", "Toast message for the create-guild form, used when the entered guild name is shorter than two characters."); }
  static toastSlugRequired(fbs: FbsAPI) { return fbs("请填写访问标识 slug", "Toast message for the create-guild form, used when the form is submitted without a slug."); }
  static toastSlugBad(fbs: FbsAPI) { return fbs("这个 slug 不可用，换一个", "Toast message for the create-guild form, used when the entered slug is unavailable and another one must be chosen."); }
  static toastServerRequired(fbs: FbsAPI) { return fbs("请选择要绑定的 Discord 服务器", "Toast message for the create-guild form, used when the form is submitted without choosing a Discord server to bind."); }
  static toastCreated(fbs: FbsAPI) { return fbs("百业创建成功", "Toast message for the create-guild flow, used after a guild is created successfully."); }
  static toastFailed(fbs: FbsAPI) { return fbs("创建失败，请稍后再试", "Toast message for the create-guild flow, used when guild creation fails."); }
}

export abstract class AccountFbtUtils {
  static sectionTitle(fbs: FbsAPI) { return fbs("我的数据", "Section heading for profile settings, used as the title of the my-data section that holds data export and account deletion."); }
  static exportLabel(fbs: FbsAPI) { return fbs("导出我的数据", "Action label for the my-data section in profile settings, used for the control that exports the user's data."); }
  static exportHint(fbs: FbsAPI) { return fbs("把你账号的全部数据下载为一个 JSON 文件：账号资料、百业名册、你创建的车队、你的报名座位、装备库与方案。登录凭据与推送令牌出于安全不会包含在内。", "Hint text for the data export action, used to explain that the download is a JSON file with account data, rosters, created squads, signups, the gear library and builds, excluding credentials and push tokens."); }
  static deleteLabel(fbs: FbsAPI) { return fbs("删除账号", "Action label for the my-data section in profile settings, used for the control that starts account deletion."); }
  static deleteHint(fbs: FbsAPI) { return fbs("删除不可恢复。提交后有 7 天冷静期，期间可随时撤销；到期后你的个人数据会被删除或匿名化。", "Hint text for the account deletion action, used to warn that deletion is irreversible and takes effect after a seven-day cooling-off period."); }
  static reauthLabel(fbs: FbsAPI) { return fbs("通过 Discord 重新验证", "Step label for sensitive account operations, used for the Discord re-verification step required before export or deletion."); }
  static reauthHint(fbs: FbsAPI) { return fbs("导出与删除属于敏感操作，继续前需要一次新鲜的 Discord 授权验证。", "Hint text for the re-verification step, used to explain that export and deletion are sensitive operations that require a fresh Discord authorization first."); }
  static confirmTitle(fbs: FbsAPI) { return fbs("确认删除账号", "Title text for the account deletion confirmation page, used as the page heading."); }
  static confirmIntro(fbs: FbsAPI) { return fbs("请仔细阅读删除后果。提交后进入 7 天冷静期，到期自动执行：", "Intro text for the account deletion confirmation page, used to ask the user to read the consequences and to note the seven-day cooling-off period before execution."); }
  static consequenceCars(fbs: FbsAPI) { return fbs("你创建的车队不会被删除：车头会解绑为无主车队，创建者显示名替换为「已注销用户」；你在他人车队里的座位会被原地匿名化。", "Consequence text for the account deletion confirmation page, used to explain that created squads are kept as ownerless squads, the creator name is replaced, and the user's seats in other squads are anonymized in place."); }
  static consequenceData(fbs: FbsAPI) { return fbs("你的装备库与方案、推送令牌、昵称快照、百业名册行会被彻底删除；执行后你在所有设备上的登录会立即失效。", "Consequence text for the account deletion confirmation page, used to explain that the gear library, builds, push tokens, nickname snapshots and roster rows are permanently deleted and all sessions are invalidated."); }
  static consequenceGuilds(fbs: FbsAPI) { return fbs("百业本身与百业管理密码不受影响：百业不属于任何个人账号，不会因你删除账号而解散或变更。", "Consequence text for the account deletion confirmation page, used to explain that guilds themselves and their admin passwords are unaffected because a guild does not belong to a personal account."); }
  static consequenceResidual(fbs: FbsAPI) { return fbs("少数记录无法按个人清除：已经发到 Discord 的消息、成绩榜里的自由文本名单会保留；备份中的副本最迟在 14 天内随每日备份轮换清除。", "Consequence text for the account deletion confirmation page, used to explain that Discord messages already sent and free-text leaderboard names cannot be scrubbed per person, and that backup copies rotate out within fourteen days."); }
  static consequenceReregister(fbs: FbsAPI) { return fbs("删除不是封禁：之后用同一个 Discord 账号重新登录，就会注册成一个全新的账号。", "Consequence text for the account deletion confirmation page, used to explain that deletion is not a ban and signing in again with the same Discord account registers a fresh account."); }
  static exportFirstHint(fbs: FbsAPI) { return fbs("建议先导出一份你的数据，再提交删除。", "Advice text for the account deletion confirmation page, used to recommend exporting a copy of the data before submitting the deletion."); }
  static usernameLabel(fbs: FbsAPI) { return fbs("输入你的 Discord 显示名以确认", "Field label for the account deletion confirmation page, used for the input where the user types their Discord display name to confirm."); }
  static submitLabel(fbs: FbsAPI) { return fbs("提交删除申请", "Button label for the account deletion confirmation page, used to submit the deletion request."); }
  static backLabel(fbs: FbsAPI) { return fbs("返回", "Button label for the account deletion pages, used to return to profile settings."); }
  static pendingTitle(fbs: FbsAPI) { return fbs("账号删除已排期", "Title text for the pending account deletion state, used as the heading when a deletion is scheduled and awaiting execution."); }
  static pendingBody(fbs: FbsAPI, p?: StringParams) { return fbs(["你的账号将于 ", fbs.param("date", pv(p, "date")), " 执行删除。到期前你可以随时撤销；用新设备重新登录也会自动撤销（到期后除外）。"], "Body text for the pending account deletion state, used to give the execution date in {date} and to explain how the deletion can be cancelled before then."); }
  static cancelDeletionLabel(fbs: FbsAPI) { return fbs("撤销删除", "Button label for the pending deletion state, used to cancel a scheduled account deletion."); }
  static deletionRequestedText(fbs: FbsAPI) { return fbs("删除申请已提交，7 天冷静期开始。", "Confirmation text for the account deletion flow, used after a deletion request is submitted and the cooling-off period starts."); }
  static deletionCancelledText(fbs: FbsAPI) { return fbs("删除申请已撤销，你的账号不会被删除。", "Confirmation text for the account deletion flow, used after a scheduled deletion is cancelled."); }
  static exportAbout(fbs: FbsAPI) { return fbs("这是你账号数据的导出副本。account 是账号资料（oauth 只记录授权范围与最近刷新时间，凭据本身不导出）；guilds 是你在各百业的名册行；serverNicks 是你在各 Discord 服务器的昵称快照；carsLed 是你创建的车队；seats 是你的报名座位；gearItems 是装备库；gearBuilds 是已保存方案；heirloom 是传家宝推送的去重状态。推送令牌属于设备凭据，只记录数量与平台，令牌本身不导出。", "Readme text for the exported account data file, used at the top of the export to explain each top-level section and what is deliberately not exported."); }
  static deletedUser(fbs: FbsAPI) { return fbs("已注销用户", "Replacement name for deleted accounts, used wherever a deleted user's display name used to appear, such as on ownerless squads."); }
}

export abstract class LandingFbtUtils {
  static featuresTitle(fbs: FbsAPI) { return fbs("为百业同道而备", "Heading text for the landing page, used as the title of the feature overview section shown to public visitors."); }
  static groupingTitle(fbs: FbsAPI) { return fbs("组队报名", "Title text for the grouping feature card on the landing page, used to name the squad signup feature."); }
  static groupingBody(fbs: FbsAPI) { return fbs("双十、天赋、竞速、爬塔四类车队一键成行，席位名册一目了然，短链分享直达车队页。", "Body text for the grouping feature card on the landing page, used to describe the four squad types, one-tap forming, the visible seat roster and short-link sharing."); }
  static reminderTitle(fbs: FbsAPI) { return fbs("发车提醒", "Title text for the reminder feature card on the landing page, used to name the departure reminder feature."); }
  static reminderBody(fbs: FbsAPI) { return fbs("发车前自动提醒到 Discord 频道与手机 App，全车人一个不落。", "Body text for the reminder feature card on the landing page, used to describe reminders sent to Discord and the mobile app reaching everyone seated."); }
  static dexTitle(fbs: FbsAPI) { return fbs("图鉴与攻略", "Title text for the compendium feature card on the landing page, used to name the dungeon and boss guides feature."); }
  static dexBody(fbs: FbsAPI) { return fbs("副本、首领图鉴与机制攻略，十一流派毕业词缀与配装参考，随国际服版本更新。", "Body text for the compendium feature card on the landing page, used to describe the dungeon and boss compendium, mechanics guides and graduation affix references that track the global server version."); }
  static gearTitle(fbs: FbsAPI) { return fbs("装备规划", "Title text for the gear planning feature card on the landing page, used to name the gear library and planner feature."); }
  static gearBody(fbs: FbsAPI) { return fbs("个人装备库与搭配筹谋：粘贴、截图识别或手动录入，承音调律与毕业度测算，离毕业还差多少一眼看清。", "Body text for the gear planning feature card on the landing page, used to describe paste, screenshot and manual gear entry together with tuning and graduation calculations."); }
}

export abstract class FeedbackFbtUtils {
  static entryLabel(fbs: FbsAPI) { return fbs("意见反馈", "Entry label for the feedback feature, used on the button or menu item that opens the feedback dialog."); }
  static title(fbs: FbsAPI) { return fbs("意见反馈", "Title text for the feedback dialog, used as the dialog heading."); }
  static categoryLabel(fbs: FbsAPI) { return fbs("类别", "Field label for the feedback dialog, used for the category selector."); }
  static catProblem(fbs: FbsAPI) { return fbs("问题", "Option label for the feedback category selector, used for reporting a problem."); }
  static catSuggestion(fbs: FbsAPI) { return fbs("建议", "Option label for the feedback category selector, used for making a suggestion."); }
  static catOther(fbs: FbsAPI) { return fbs("其他", "Option label for the feedback category selector, used for feedback that is neither a problem nor a suggestion."); }
  static placeholder(fbs: FbsAPI) { return fbs("请描述遇到的问题，或写下你的建议…", "Placeholder text for the feedback dialog, used in the body textarea to prompt for a problem description or a suggestion."); }
  static submit(fbs: FbsAPI) { return fbs("提交反馈", "Button label for the feedback dialog, used to submit the feedback."); }
  static submitting(fbs: FbsAPI) { return fbs("提交中…", "Button label for the feedback dialog, used while the feedback is being sent."); }
  static success(fbs: FbsAPI) { return fbs("已收到，感谢你的反馈。", "Confirmation message for the feedback dialog, used after feedback is submitted successfully."); }
}


export abstract class AgentFbtUtils {
  static consentTitle(fbs: FbsAPI) { return fbs("授权 Agent 访问", "Title text for the agent OAuth consent page, used as the heading when a member is asked to authorize an agent client."); }
  static consentIntro(fbs: FbsAPI, p?: StringParams) { return fbs([fbs.param("clientName", pv(p, "clientName")), " 希望以你的身份连接燕云百业。"], "Intro text for the agent OAuth consent page, used to name the client asking for authorization, where {clientName} is the registered client name."); }
  static consentIdentity(fbs: FbsAPI, p?: StringParams) { return fbs(["授权将绑定到你的 Discord 账号：", fbs.param("name", pv(p, "name"))], "Identity line for the agent OAuth consent page, used to state which Discord account the grant will belong to, where {name} is the member's platform display name."); }
  static consentScopeTitle(fbs: FbsAPI) { return fbs("同意后，该 Agent 将能够：", "Lead-in text for the agent OAuth consent page, used above the list of things the authorized agent can do."); }
  static consentScopeRead(fbs: FbsAPI) { return fbs("查看你能看到的百业车队、名册与图鉴，并使用调律、毕业率计算", "Scope bullet for the agent OAuth consent page, used to describe the read tier: viewing groupings, rosters and the compendium, and using the tuning and graduation calculators."); }
  static consentScopeSignup(fbs: FbsAPI) { return fbs("以你的身份报名、退报——只能操作你自己的座位，不能代他人报名，也不能管理车队", "Scope bullet for the agent OAuth consent page, used to describe the signup tier: signing up and withdrawing as the member, limited to the member's own seats."); }
  static consentScopeProxy(fbs: FbsAPI) { return fbs("代本百业成员报名——座位落在对方身份上，你是代报名者", "Scope bullet for the agent OAuth consent page, used to describe the proxy tier: signing fellow guild members up, with the seat landing on their identity and the member recorded as the proxy signer."); }
  static consentScopeCreate(fbs: FbsAPI) { return fbs("以你的身份创建由你带队的车队——只能新建你自己的车，不能编辑、合并、解散或完成他人的车队", "Scope bullet for the agent OAuth consent page, used to describe the create tier: creating new squads led by the member; existing squads of other members cannot be edited or managed."); }
  static consentApprove(fbs: FbsAPI) { return fbs("同意授权", "Button label for the agent OAuth consent page, used to approve the authorization request."); }
  static consentDeny(fbs: FbsAPI) { return fbs("拒绝", "Button label for the agent OAuth consent page, used to deny the authorization request."); }
  static consentErrorTitle(fbs: FbsAPI) { return fbs("授权请求无效", "Title text for the agent OAuth error page, used when an authorization request is malformed or expired."); }
  static consentErrorBody(fbs: FbsAPI) { return fbs("这个授权请求缺少必要参数或已失效，请回到你的 Agent 重新发起。", "Body text for the agent OAuth error page, used to tell the member to restart the authorization from their agent."); }
  static sectionTitle(fbs: FbsAPI) { return fbs("我的 Agent 授权", "Title text for the agent grants section in personal settings, used as the heading above the member's authorized agent clients."); }
  static hint(fbs: FbsAPI) { return fbs("通过 OAuth 授权给 Agent（如 Muse）的访问权会列在这里。吊销后，该 Agent 的访问与刷新令牌立即失效。", "Hint text for the agent grants section in personal settings, used to explain that revoking a grant immediately invalidates the agent's access and refresh tokens."); }
  static emptyText(fbs: FbsAPI) { return fbs("还没有授权任何 Agent。", "Empty-state text for the agent grants section in personal settings, used when the member has no active agent grants."); }
  static scopesReadLabel(fbs: FbsAPI) { return fbs("只读", "Scope label for the agent grants section in personal settings, used for a grant that can only read."); }
  static scopesSignupLabel(fbs: FbsAPI) { return fbs("只读 + 报名", "Scope label for the agent grants section in personal settings, used for a grant that can read and sign up."); }
  static scopesCreateLabel(fbs: FbsAPI) { return fbs("只读 + 建车", "Scope label for the agent grants section in personal settings, used for a grant that can read and create squads."); }
  static scopesSignupCreateLabel(fbs: FbsAPI) { return fbs("只读 + 报名 + 建车", "Scope label for the agent grants section in personal settings, used for a grant that can read, sign up and create squads."); }
  static scopesProxyLabel(fbs: FbsAPI) { return fbs("只读 + 报名 + 代报", "Scope label for the agent grants section in personal settings, used for a grant that can read, sign up and proxy sign up."); }
  static scopesProxyCreateLabel(fbs: FbsAPI) { return fbs("只读 + 报名 + 代报 + 建车", "Scope label for the agent grants section in personal settings, used for a grant that can read, sign up, proxy sign up and create squads."); }
  static sourceOauthLabel(fbs: FbsAPI) { return fbs("OAuth 授权", "Source label for the agent grants section in personal settings, used for grants issued through the OAuth authorization flow."); }
  static createdTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["授权于 ", fbs.param("date", pv(p, "date"))], "Created line for the agent grants section in personal settings, used to show when a grant was authorized, where {date} is the formatted authorization date."); }
  static lastUsedTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["最近使用：", fbs.param("date", pv(p, "date"))], "Last-used line for the agent grants section in personal settings, used to show when a grant was last used, where {date} is the formatted date."); }
  static neverUsedText(fbs: FbsAPI) { return fbs("尚未使用", "Last-used line for the agent grants section in personal settings, used when a grant has never been used."); }
  static revokeLabel(fbs: FbsAPI) { return fbs("吊销", "Button label for the agent grants section in personal settings, used to revoke one agent grant."); }
  static revokeDoneText(fbs: FbsAPI) { return fbs("已吊销。", "Confirmation text for the agent grants section in personal settings, used after a grant is revoked."); }
}

export abstract class PersonalHomeFbtUtils {
  static modePersonalLabel(fbs: FbsAPI) { return fbs("个人", "Mode label for the shell top-left switcher, used to name the personal mode (own home, cars and logs) against guild mode."); }
  static modeGuildLabel(fbs: FbsAPI) { return fbs("百业", "Mode label for the shell top-left switcher, used to name guild mode (one guild's pages) against personal mode."); }
  static navLabel(fbs: FbsAPI) { return fbs("主页", "Navigation label for the personal home, used in the shell sidebar and mobile tab bar to return to the member's own home page."); }
  static titleTemplate(fbs: FbsAPI, p?: StringParams) { return fbs([fbs.param("name", pv(p, "name")), " 的主页"], "Title text for the personal home page, used as the page heading, where {name} is the signed-in member's display name."); }
  static subtitle(fbs: FbsAPI) { return fbs("找车队、看过去的战斗记录；百业在下面。", "Subtitle text for the personal home page, used under the heading to state that finding squads and past combat logs come first and guilds follow."); }
  static findTitle(fbs: FbsAPI) { return fbs("组队大厅", "Section title for the personal home page, used above open squads with free seats across the member's guilds."); }
  static findSubtitle(fbs: FbsAPI) { return fbs("临时组队：还有空位的车，按发车时间排。", "Section subtitle for the personal home page, used under the find-squads heading to explain the list is open squads with free seats in the member's guilds, ordered by departure time."); }
  static findEmpty(fbs: FbsAPI) { return fbs("现在没有可报名的车。", "Empty-state text for the personal home page, used when no open squad with a free seat exists in the member's guilds."); }
  static myCarsTitle(fbs: FbsAPI) { return fbs("我的行程", "Section title for the personal home page, used above squads the member has signed up for."); }
  static myCarsSubtitle(fbs: FbsAPI) { return fbs("你已报名的车，按发车时间排。", "Section subtitle for the personal home page, used under the my-squads heading to explain the list holds squads the member joined, ordered by departure time."); }
  static myCarsEmpty(fbs: FbsAPI) { return fbs("还没有报名的车。", "Empty-state text for the personal home page, used when the member has no upcoming signed-up squad."); }
  static reservedTitle(fbs: FbsAPI) { return fbs("固定车", "Section title for the personal home page, used above the next instance of weekly recurring squads the member leads or opted into auto-signup for."); }
  static reservedSubtitle(fbs: FbsAPI) { return fbs("你带队或开启了自动报名的固定车。每张卡片的日期是本期发车日。", "Section subtitle for the personal home page, used under the reserved-squads heading to explain the list holds the next instance of weekly series the member leads or auto-signs-up for."); }
  static disableAuto(fbs: FbsAPI) { return fbs("关闭我的自动报名", "Action on a weekly series that turns off only the viewer's automatic signup."); }
  static disableAutoHint(fbs: FbsAPI) { return fbs("下期起不再为你自动报名，本期座位不变。", "Confirm disabling future automatic signups without giving up the current seat."); }
  static previousPage(fbs: FbsAPI) { return fbs("上一页", "Personal squad dashboard: Previous."); }
  static nextPage(fbs: FbsAPI) { return fbs("下一页", "Personal squad dashboard: Next."); }
  static findNow(fbs: FbsAPI) { return fbs("去组队大厅找车", "Personal squad dashboard: Find a squad."); }
  static conflict(fbs: FbsAPI) { return fbs("发车时间冲突", "Personal squad dashboard: Same departure time."); }
  static allDays(fbs: FbsAPI) { return fbs("全部日期", "Personal squad dashboard: All dates."); }
  static today(fbs: FbsAPI) { return fbs("今天", "Personal squad dashboard: Today."); }
  static tomorrow(fbs: FbsAPI) { return fbs("明天", "Personal squad dashboard: Tomorrow."); }
  static thisWeek(fbs: FbsAPI) { return fbs("本周", "Personal squad dashboard: This week."); }
  static allGuilds(fbs: FbsAPI) { return fbs("全部百业", "Personal squad dashboard: All guilds."); }
  static twoSeats(fbs: FbsAPI) { return fbs("至少两席", "Personal squad dashboard: 2+ seats."); }
  static dungeonSearch(fbs: FbsAPI) { return fbs("按副本名称搜索", "Personal squad dashboard: Search dungeons."); }
  static clearFilters(fbs: FbsAPI) { return fbs("重置筛选", "Personal squad dashboard: Reset filters."); }
  static stale(fbs: FbsAPI) { return fbs("刷新失败 · 上次同步", "Personal squad dashboard: Refresh failed · Last synced."); }
  static leaveSeat(fbs: FbsAPI) { return fbs("退出本次，座位将释放", "Personal squad dashboard: Leave this run and release your seat."); }
  static keepSeat(fbs: FbsAPI) { return fbs("保留原报名", "Personal squad dashboard: Keep original booking."); }
  static joinAgain(fbs: FbsAPI) { return fbs("仍要报名这辆", "Personal squad dashboard: Join this squad too."); }
  static verifySeat(fbs: FbsAPI) { return fbs("暂未确认结果，请刷新查看座位", "Personal squad dashboard: Result unknown. Refresh to check your seat.."); }
  static retryHome(fbs: FbsAPI) { return fbs("重新加载", "Personal squad dashboard: Retry."); }
  static joinGuild(fbs: FbsAPI) { return fbs("查看招募，加入百业", "Personal squad dashboard: Explore guilds to join."); }
  static upcoming(fbs: FbsAPI) { return fbs("下一次出发", "Personal squad dashboard: Next departure."); }
  static departed(fbs: FbsAPI) { return fbs("已发车", "Personal squad dashboard: Departed."); }
  static inMinutes(fbs: FbsAPI) { return fbs("距发车（分钟）", "Personal squad dashboard: Minutes until departure."); }
  static confirmed(fbs: FbsAPI) { return fbs("已确认出席", "Personal squad dashboard: Attendance confirmed."); }
  static confirmSeat(fbs: FbsAPI) { return fbs("确认出席", "Personal squad dashboard: Confirm attendance."); }
  static undoSeat(fbs: FbsAPI) { return fbs("撤回确认", "Personal squad dashboard: Undo confirmation."); }
  static pending(fbs: FbsAPI) { return fbs("待确认", "Personal squad dashboard: Awaiting confirmation."); }
  static leading(fbs: FbsAPI) { return fbs("我带队的车", "Personal squad dashboard: Squads I lead."); }
  static needHealer(fbs: FbsAPI) { return fbs("缺治疗", "Personal squad dashboard: Healer needed."); }
  static recruit(fbs: FbsAPI) { return fbs("邀请补位", "Personal squad dashboard: Invite teammates."); }
  static remind(fbs: FbsAPI) { return fbs("提醒未确认成员", "Personal squad dashboard: Remind pending members."); }
  static attendRequest(fbs: FbsAPI) { return fbs("请在我的车队确认出席", "Personal squad dashboard: Please confirm attendance in My squads."); }
  static reservedNext(fbs: FbsAPI) { return fbs("已开启下周自动报名", "Personal squad dashboard: Auto-signup enabled for next week."); }
  static planned(fbs: FbsAPI) { return fbs("预计提醒", "Personal squad dashboard: Planned reminder."); }
  static noReminder(fbs: FbsAPI) { return fbs("未安排发车提醒", "Personal squad dashboard: No departure reminder scheduled."); }
  static pushOff(fbs: FbsAPI) { return fbs("通知未授权 · 打开设置", "Personal squad dashboard: Notifications off · Open settings."); }
  static pushRetry(fbs: FbsAPI) { return fbs("重试注册提醒", "Personal squad dashboard: Retry notification registration."); }
  static pushOn(fbs: FbsAPI) { return fbs("本机已注册", "Personal squad dashboard: Device registered."); }
  static calendar(fbs: FbsAPI) { return fbs("订阅日历", "Personal squad dashboard: Subscribe to calendar."); }
  static editSeat(fbs: FbsAPI) { return fbs("查看座位与流派", "Personal squad dashboard: View seat and school."); }
  static noPending(fbs: FbsAPI) { return fbs("所有成员已确认", "Personal squad dashboard: All teammates confirmed."); }
  static openSeats(fbs: FbsAPI) { return fbs("剩余席位", "Personal squad dashboard: Open seats."); }
  static reservedCancelLabel(fbs: FbsAPI) { return fbs("取消预订", "Button label for the reserved series card, used to cancel the reservation: turn off auto-signup, or stop the weekly series for its leader."); }
  static reservedSeated(fbs: FbsAPI) { return fbs("本期已报名", "The member has a seat for the displayed instance of the weekly series."); }
  static reservedUnseated(fbs: FbsAPI) { return fbs("本期未报名", "The member has no seat for the displayed instance of the weekly series."); }
  static reservedAutoState(fbs: FbsAPI) { return fbs("下期自动报名已开启", "State text for the reserved series card, used when the member opted into auto-signup for the weekly series."); }
  static reservedLeaderState(fbs: FbsAPI) { return fbs("我带队 · 下期自动报名未开启", "State text for the reserved series card, used when the member leads the weekly series."); }
  static reservedEmpty(fbs: FbsAPI) { return fbs("还没有预约或固定车队。开车时打开每周固定，或报名时勾选自动报名，就会出现在这里。", "Empty-state text for the personal home page, used when the member has no reserved or recurring squad yet and should enable weekly recurrence or auto-signup."); }
  static logsTitle(fbs: FbsAPI) { return fbs("战斗记录", "Heading of the personal combat log list."); }
  static logsSubtitle(fbs: FbsAPI) { return fbs("上传指南 ① 在 Companion 客户端授权登录当前账号。 ② 完成战斗后，将记录上传到对应的百业车队。 ③ 返回这里查看。你需要有权访问该车队，且百业已开通战报。", "Three-step guide for uploading a guild combat report with Companion, including access requirements."); }
  static logsEmpty(fbs: FbsAPI) { return fbs("暂无记录。这里汇总你上传或参战的战报。", "Empty personal combat log list explaining which reports will appear."); }
  static guildsTitle(fbs: FbsAPI) { return fbs("我的百业", "Section title for the personal home page, used above the member's guilds, which sit below the personal sections."); }
  static guildsSubtitle(fbs: FbsAPI) { return fbs("百业页面、攻略和管理都在这里。", "Section subtitle for the personal home page, used under the guilds heading to explain guild pages, guides and management live there."); }
  static viewCarLabel(fbs: FbsAPI) { return fbs("查看车队", "Button label for the personal home page, used to open one squad from the my-squads list."); }
  static viewReportLabel(fbs: FbsAPI) { return fbs("查看记录", "Button label for the personal home page, used to open one past combat log."); }
  static seatsLeftTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["还差 ", fbs.param("count", pv(p, "count")), " 人"], "Seat line for the personal home page, used on a find-squads card to show how many seats remain, where {count} is the number of free seats."); }
  static seatedTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["已报名 ", fbs.param("occupied", pv(p, "occupied")), "/", fbs.param("max", pv(p, "max"))], "Seat line for the personal home page, used on a squad card to show occupied seats over capacity, where {occupied} and {max} are the seat counts."); }
  static leaderTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["车头 ", fbs.param("name", pv(p, "name"))], "Meta line for the personal home page, used on a squad card to name the squad leader, where {name} is the leader display name."); }
  static uploadedByMeLabel(fbs: FbsAPI) { return fbs("我上传的", "Source label for the personal home page, used on a past combat log the member uploaded from the companion."); }
  static tookPartLabel(fbs: FbsAPI) { return fbs("我参加的", "Source label for the personal home page, used on a past combat log from a squad the member took part in."); }
  static durationTemplate(fbs: FbsAPI, p?: StringParams) { return fbs(["用时 ", fbs.param("duration", pv(p, "duration"))], "Meta line for the personal home page, used on a past combat log to show its duration, where {duration} is the formatted fight length."); }
  static gearLabel(fbs: FbsAPI) { return fbs("装备与毕业", "Button label for the personal home page, used to open the member's gear library and graduation calculator."); }
  static dexLabel(fbs: FbsAPI) { return fbs("图鉴攻略", "Button label for the personal home page, used to open the dungeon and boss compendium."); }
}
