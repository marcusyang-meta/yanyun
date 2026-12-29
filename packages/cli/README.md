# yanyun CLI

燕云十六声百业工具的命令行客户端，替代原来的 MCP 接入方式。零运行时依赖，
Node ≥ 18，纯 ESM。认证走平台自己的 OAuth 2.1 授权服务器（动态客户端注册 +
PKCE S256 + loopback 回调），数据走 GraphQL `POST /graphql`，access token
以 Bearer 方式携带，权限由授权时的 scope 原子决定。

## 安装

尚未发布到 npm。目前从 monorepo 里直接运行：

```bash
# 在仓库根目录
node packages/cli/bin/yanyun.mjs --help

# 或链接成全局命令 yanyun
cd packages/cli && npm link
yanyun --help
```

## 登录

```bash
yanyun login                                  # 默认申请全部 scope
yanyun login --scope "read signup"            # 收窄授权
yanyun login --server https://yanyun.app      # 指定服务器（默认即此）
yanyun whoami
yanyun logout                                 # 清除本地令牌（保留客户端注册）
```

`login` 会打开浏览器完成 Discord 登录 + 同意授权，回调到本机
`127.0.0.1` 的临时端口。令牌保存在 `~/.config/yanyun/config.json`
（目录 0700、文件 0600；尊重 `XDG_CONFIG_HOME`，可用 `YANYUN_CONFIG`
改路径）。access token 过期或请求返回 401 时会自动用 refresh token
刷新一次并保存轮换后的新令牌对。

### Scope

| scope | 能力 |
|---|---|
| `read` | 只读：百业、车队列表/详情、图鉴 |
| `signup` | 给自己报名 / 取消报名 |
| `proxy` | 代报名（蕴含 `signup`） |
| `create` | 创建车队 |

写操作被 scope 拒绝时命令会提示重新 `login` 并给出需要的 scope 组合。

## 命令

```bash
yanyun guilds                                 # 我的百业（slug / 名称 / 我的昵称）

yanyun cars list                              # 本周双十人本（唯一百业时可省 --guild）
yanyun cars list --guild <slug> --tab talent --week 1
                                              # tab: activity|talent|race|tower|explore
                                              # week: 0 本周，1 下周，-1 上周
                                              # 周 = 周一 05:00 北京时间起
yanyun cars show <id>                         # 详情：座位、报名表字段

yanyun cars create --type talent --at 2026-12-30T20:00+08:00 \
  --dungeon <副本ID> --sect 破竹·樽            # --sect 给自己留车头座
yanyun cars create --type explore --at 1798761600 --slots 5 --weekly
                                              # --at 也接受 epoch 秒；--slots 仅 explore
                                              # --title 缺省为「<我的昵称>的<类型>车队」
                                              # --weekly 建每周固定车系列

yanyun cars signup <id>                       # 流派缺省用上次报名的
yanyun cars signup <id> --sect 牵丝·霖 --answer f1=能
yanyun cars signup <id> --confirm             # 本周已在另一辆车时，确认后再报
yanyun cars cancel <id>                       # 取消自己的报名（幂等）
yanyun cars proxy <id> --member 小红           # 代报名，流派缺省用对方上次的

yanyun dex                                    # 副本与首领 ID
yanyun boss <id>                              # 首领机制 / 天赋 / 喊话
```

说明：

- `--guild` 在你只有一个百业时可省略；多个百业时不写会报错并列出可选 slug。
- 代报名 `--member` 按对方在该 Discord 服务器里的昵称匹配（精确优先，
  其次全局名，其次唯一子串；重名/多匹配会列出候选让你写全）。
- 车队有必填报名表字段时，`signup`/`proxy` 会先报错并给出要补的
  `--answer <字段ID>=<值>`（字段 ID 见 `cars show`）。
- 本周已在另一辆车报名时，`signup` 不写入、退出码 1 并提示加
  `--confirm`；`--json` 时错误对象带 `"needsConfirmation": true`。

## JSON 输出与退出码

所有命令支持 `--json`：成功输出 `{"ok": true, ...}`，失败输出
`{"ok": false, "error": "...", "errorCode": ...}`（stdout，可直接解析）。
退出码：`0` 成功，`1` 运行时/业务错误，`2` 用法错误。
车队对象里 `startsAt` 为 epoch 秒，另带 `startsAtIso`。

```bash
yanyun cars list --json | jq '.groupings[] | {id, title, occupiedCount, maxSlots}'
```

## 环境变量

| 变量 | 作用 |
|---|---|
| `YANYUN_SERVER` | 服务器地址（默认 `https://yanyun.app`） |
| `YANYUN_TOKEN` | 直接使用 access token，跳过本地配置与刷新（Agent / CI） |
| `YANYUN_CONFIG` | 配置文件路径 |
| `YANYUN_NO_BROWSER` | `login` 时不自动打开浏览器，只打印授权链接 |
| `YANYUN_DEBUG` | 出错时打印堆栈 |

## 给 Agent 用

两种方式：

1. 人先 `yanyun login` 一次，之后 Agent 直接跑命令（令牌自动刷新）。
2. 无头环境：把已授权的 access token 放进 `YANYUN_TOKEN`（注意它约
   1 小时过期且此模式下不会刷新；长期运行请用方式 1）。

Agent 调用建议一律加 `--json` 并检查退出码；遇到
`needsConfirmation: true` 时先问用户，同意后再加 `--confirm` 重跑，
不要自行确认。

## 开发

```bash
cd packages/cli
node --test        # 单元测试，无网络（mock fetch + 本机 loopback）
```

结构：`bin/yanyun.mjs` 薄入口；`src/` 下 `args`（参数解析）、
`config`（配置路径/权限）、`auth`（OAuth + PKCE + loopback）、
`graphql`（钉死的 GraphQL 文档 + 令牌刷新）、`domain`（周窗口、
成员解析等纯函数）、`format`（人类可读输出）、`commands`、`main`
（分发与退出码）。
