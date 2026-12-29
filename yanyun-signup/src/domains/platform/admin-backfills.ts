/* Platform-admin one-off backfills, as services behind admin
 * mutations (they used to be POST endpoints on the retired hub
 * portal). The matching policies are unchanged from the portal
 * handlers — conservative, unique-match-only, never guess — and all
 * data access goes through domain repositories (the creator-stamps
 * handler previously hand-rolled SQL against the raw binding; it now
 * reads/writes through the groupings events repository).
 *
 * Each function returns the same report shape the portal returned;
 * auditing is the caller's job (the resolver records the real actor).
 */
import {
  listNonEmptySettingsByKey, listSettingsByKey, getTenantRowById,
  getSettingValue, setSettingValue,
} from '../guilds/index.ts';
import {
  upsertGuildMember, listUnstampedSeatsByTenant, stampSignupDiscordId,
  listEventsForCreatorBackfill, stampEventCreators,
} from '../groupings/index.ts';
import { listUsersDirectory, listAllNicks, listNicksByGuild } from '../identity/index.ts';
import {
  listBossesWithGuide, updateBossFields, getDungeonByName, insertDungeonDex,
  updateDungeonFields, insertBoss, getBossById, getBossIdByNameAndDungeon,
  parseVersionCode, parseVersionLabel, compareVersions, versionLabelForCode,
} from '../dex/index.ts';
import { parseGuideStructured } from '../dex/graphql.ts';

/* ---------- Reminder identity backfill ----------
 * Same discipline as the leader backfill: idempotent, dryRun only
 * reports, only a unique unambiguous match counts — never guess.
 *  1) Roster seed: for each bound guild, write users whose
 *     guilds_json includes its bound server into guild_members (nick
 *     from that server's snapshot, may be empty).
 *  2) Seat stamp: stamp signups.discord_id only when an unstamped
 *     seat's nick matches exactly one member candidate (global name
 *     / server nick snapshot; both sources hitting one user is still
 *     one candidate). Two or more = ambiguous, skip; zero = no match.
 * Touches only discord_id and guild_members, never nicks or other
 * fields. */
export interface ReminderIdentityGuildReport {
  slug: string; discordGuildId: string; rosterSeeded: number;
  seatsTotal: number; stamped: number; ambiguous: number; unmatched: number;
}
export interface ReminderIdentityReport {
  dryRun: boolean;
  guilds: ReminderIdentityGuildReport[];
  totals: { rosterSeeded: number; seatsTotal: number; stamped: number; ambiguous: number; unmatched: number };
}

export async function runReminderIdentityBackfill(
  db: D1Database, dryRun: boolean,
): Promise<ReminderIdentityReport> {
  const bindRows = await listNonEmptySettingsByKey(db, 'discord_guild_id');
  const allUsers = await listUsersDirectory(db);
  const userInGuild = (u: any, dgid: any) => {
    try {
      const gs = JSON.parse(u.guilds_json || '[]');
      return Array.isArray(gs) && gs.some((g: any) => String(typeof g === 'object' && g ? g.id : g) === String(dgid));
    } catch { return false; }
  };
  const guilds: ReminderIdentityGuildReport[] = [];
  const totals = { rosterSeeded: 0, seatsTotal: 0, stamped: 0, ambiguous: 0, unmatched: 0 };
  for (const b of bindRows) {
    const guildId = Number(b.tenant), dgid = String(b.value);
    const slugRow = await getTenantRowById(db, guildId).catch(() => null);
    const slug = slugRow ? slugRow.slug : String(guildId);
    const members = (allUsers || []).filter((u) => userInGuild(u, dgid));
    const nickRows = await listNicksByGuild(db, dgid);
    const nickOf = new Map((nickRows || []).map((r) => [String(r.discord_id), String(r.nick || '')]));
    // 1) Seed the roster
    let rosterSeeded = 0;
    for (const u of members) {
      rosterSeeded++;
      if (!dryRun) {
        await upsertGuildMember(db, slug, u.discord_id, nickOf.get(String(u.discord_id)) || '', u.username || '');
      }
    }
    // 2) Stamp seats
    const seats = await listUnstampedSeatsByTenant(db, guildId);
    let stamped = 0, ambiguous = 0, unmatched = 0;
    for (const seat of seats || []) {
      const nick = String(seat.nickname || '').trim();
      const hits = new Set<string>();
      if (nick) {
        for (const u of members) {
          if (String(u.username || '').trim() === nick || (nickOf.get(String(u.discord_id)) || '').trim() === nick) {
            hits.add(String(u.discord_id));
          }
        }
      }
      if (hits.size === 1) {
        stamped++;
        if (!dryRun) {
          await stampSignupDiscordId(db, seat.id, [...hits][0]);
        }
      } else if (hits.size > 1) ambiguous++;
      else unmatched++;
    }
    guilds.push({
      slug, discordGuildId: dgid, rosterSeeded,
      seatsTotal: (seats || []).length, stamped, ambiguous, unmatched,
    });
    totals.rosterSeeded += rosterSeeded;
    totals.seatsTotal += (seats || []).length;
    totals.stamped += stamped; totals.ambiguous += ambiguous; totals.unmatched += unmatched;
  }
  return { dryRun, guilds, totals };
}

/* ---------- Creator stamps backfill ----------
 * Backfill leader identity for legacy teams. Teams created before
 * a recorded creator have only the created_by display string
 * (hand-typed on REST creation; a hardcoded placeholder on GraphQL
 * creation) and no authoritative identity, so the leader-only
 * disband/delete rule could never apply to them. Backfill accepts
 * only unambiguous evidence: created_by matches a user's Discord
 * global name (users.username, stored at login) or their nick
 * snapshot in the guild's bound server (user_guild_nicks), with
 * exactly one candidate (bound guilds add a membership check:
 * guilds_json includes the server, or the nick snapshot itself is
 * membership evidence). Placeholders, no match and multiple
 * candidates are left untouched (leaderless; only the admin path can
 * delete). Never guess, never fuzzy-match. dryRun reports only.
 * Idempotent: only rows with an empty creator_user_id are
 * processed. Matching runs in Discord-ID space (names and nick
 * snapshots are Discord-side evidence); the stamp writes the
 * matched user's typed user ID. */
export interface CreatorBackfillGroup {
  tenant: string; createdBy: string; cars: number; outcome: string;
  matchedDiscordId: string | null; candidates: number;
}
export interface CreatorBackfillReport {
  dryRun: boolean;
  totals: {
    events: number; alreadyStamped: number; considered: number; backfilled: number;
    placeholder: number; noMatch: number; ambiguous: number;
  };
  groups: CreatorBackfillGroup[];
}

const CREATOR_PLACEHOLDERS = new Set(['', '热心侠客', '热心车友']);

export async function runCreatorBackfillStamps(
  db: D1Database, dryRun: boolean,
): Promise<CreatorBackfillReport> {
  // User directory: global name -> discord_id set; membership: discord_id -> server set
  const userRows = await listUsersDirectory(db);
  const userIdByDiscord = new Map<string, number>();
  for (const u of userRows) userIdByDiscord.set(String(u.discord_id), Number(u.id));
  const byGlobalName = new Map<string, Set<string>>();
  const memberOf = new Map<string, Set<string>>();
  for (const u of userRows) {
    const did = String(u.discord_id);
    const name = String(u.username || '').trim();
    if (name) {
      if (!byGlobalName.has(name)) byGlobalName.set(name, new Set());
      byGlobalName.get(name)!.add(did);
    }
    let guildIds = new Set<string>();
    try {
      const gs = JSON.parse(u.guilds_json || '[]');
      if (Array.isArray(gs)) guildIds = new Set(gs.map((g: any) => String(g && g.id)));
    } catch { /* corrupt guilds_json counts as no membership evidence */ }
    memberOf.set(did, guildIds);
  }
  // Server nick snapshot index: `${guild_id}|${nick}` -> discord_id set
  const nickIndex = new Map<string, Set<string>>();
  try {
    const nickRows = await listAllNicks(db);
    for (const n of nickRows) {
      const nick = String(n.nick || '').trim();
      if (!nick) continue;
      const key = String(n.guild_id) + '|' + nick;
      if (!nickIndex.has(key)) nickIndex.set(key, new Set());
      nickIndex.get(key)!.add(String(n.discord_id));
    }
  } catch { /* if the snapshot table is missing, match on global names only */ }
  const bindRows = await listSettingsByKey(db, 'discord_guild_id');
  const bindMap = new Map(bindRows.map((r) => [String(r.tenant), String(r.value || '')]));

  const cars = await listEventsForCreatorBackfill(db);
  const rep: CreatorBackfillReport = {
    dryRun,
    totals: {
      events: cars.length, alreadyStamped: 0, considered: 0, backfilled: 0,
      placeholder: 0, noMatch: 0, ambiguous: 0,
    },
    groups: [],
  };
  const groupMap = new Map<string, CreatorBackfillGroup>();
  const groupOf = (tenant: string, createdBy: string) => {
    const key = tenant + '|' + createdBy;
    if (!groupMap.has(key)) {
      const g: CreatorBackfillGroup = {
        tenant, createdBy, cars: 0, outcome: 'considered', matchedDiscordId: null, candidates: 0,
      };
      groupMap.set(key, g);
      rep.groups.push(g);
    }
    return groupMap.get(key)!;
  };
  const updates: Array<{ userId: number; eventId: number }> = [];
  for (const car of cars) {
    if (car.creator_user_id) {
      rep.totals.alreadyStamped++;
      continue;
    }
    rep.totals.considered++;
    const cb = String(car.created_by ?? '').trim();
    const g = groupOf(String(car.tenant), cb);
    g.cars++;
    if (CREATOR_PLACEHOLDERS.has(cb)) { rep.totals.placeholder++; g.outcome = 'placeholder'; continue; }
    const gid = bindMap.get(String(car.tenant)) || '';
    const cand = new Set<string>();
    for (const did of byGlobalName.get(cb) || []) cand.add(did);
    const nickHits: Set<string> = gid ? (nickIndex.get(gid + '|' + cb) || new Set()) : new Set();
    for (const did of nickHits) cand.add(did);
    // Guild scoping: bound guilds accept only that server's members (a
    // global-name hit needs a membership record; a nick-snapshot hit is
    // itself membership evidence, snapshots being fetched for members only).
    const scoped = gid
      ? [...cand].filter((did) => (memberOf.get(did) || new Set()).has(gid) || nickHits.has(did))
      : [...cand];
    g.candidates = scoped.length;
    if (scoped.length === 1) {
      g.outcome = 'matched';
      g.matchedDiscordId = scoped[0];
      rep.totals.backfilled++;
      updates.push({ userId: userIdByDiscord.get(scoped[0]) || 0, eventId: car.id });
    } else if (scoped.length === 0) {
      rep.totals.noMatch++;
      g.outcome = 'noMatch';
    } else {
      rep.totals.ambiguous++;
      g.outcome = 'ambiguous';
    }
  }
  if (!dryRun && updates.length) {
    await stampEventCreators(db, updates);
  }
  return rep;
}

/* ---------- Boss guide structured migration ----------
 * One-off materialization: parse bosses.guide text into the
 * structured columns using the legacy frontend's split rules, for
 * the GraphQL boss page. Idempotent: the result depends only on the
 * guide text. Kept as an operator action (not deleted with the
 * portal) because guide text can still be edited through the boss
 * update mutation, after which re-materialization is the refresh
 * path for the structured columns. */
export interface GuideMigrationEntry {
  id: number; name: string; mechanics: number; talents: number; shouts: number;
}

export async function runBossGuideStructuredMigration(
  db: D1Database,
): Promise<{ migrated: GuideMigrationEntry[] }> {
  const results = await listBossesWithGuide(db);
  const migrated: GuideMigrationEntry[] = [];
  for (const b of results) {
    const st = parseGuideStructured(b.guide);
    await updateBossFields(db, b.id, {
      mechanics_json: JSON.stringify(st.mechanics),
      talents_json: JSON.stringify(st.talents),
      shouts_json: JSON.stringify(st.shouts),
    });
    migrated.push({
      id: b.id, name: b.name,
      mechanics: st.mechanics.length, talents: st.talents.length, shouts: st.shouts.length,
    });
  }
  return { migrated };
}

/* ---------- Dex tier backfills (Kunpeng, then Baishang/Dushan) ----------
 * The shared core is runDexTierBackfill below; each tier is a frozen
 * definition list plus a thin wrapper. The Kunpeng notes that follow
 * describe the original one-off and the semantics every tier keeps.
 *
 * Kunpeng: one-off content insert: the 鲲鹏图千山 dungeon (10-player, 传薪
 * season line) plus its two bosses with finalized guide text, which
 * the existing admin surface cannot create (there is no dungeon
 * create mutation, and the boss create mutation carries neither a
 * dungeon link nor a guide). All writes go through the dex
 * repositories. Idempotent: rows are matched by name first, missing
 * pieces are filled in, present pieces are left untouched, so a
 * repeat run creates nothing. The is_current switch is part of the
 * same run: the new dungeon takes the current slot for its size and
 * 玉魄染青苍 (the previous holder) is cleared. Guide text is frozen
 * from the researched drafts (2026-11-01): talent rows that could
 * not be sourced are omitted entirely rather than annotated, and a
 * later talent top-up lands through the boss update mutation plus
 * the structured migration, not by re-running this backfill (an
 * existing non-empty guide is never overwritten here). dryRun only
 * reports. The resolver chains the boss guide structured migration
 * after a real run, so the structured columns land in the same
 * operator action. */

const KUNPENG_DUNGEON_NAME = '鲲鹏图千山';
const KUNPENG_PREVIOUS_CURRENT = '玉魄染青苍';
const KUNPENG_BOSS_TALENT = '三线:进攻·气竭增伤 / 防守·机制减伤 / 策略·伤疗提升';
const KUNPENG_BOSS_SOURCE = '侠境·鲲鹏图千山(100级)';

const TIANYA_KE_GUIDE = `【说明】
以下机制按 16yanyun 机制详解、17173 上线日速通攻略与切游指挥攻略交叉整理，细节以游戏内为准。天涯客为侠境「鲲鹏图千山」老一，全程绕"伞"打转。天赋条目为攻略口径反推、未经游戏内逐字核对，引用时请留意。

【机制】
1.核心：伞与凌云踏
看到什么：Boss 不停召唤伞，伞周围持续出范围伤害，伞被 Boss 技能打中就会碎，还会给全员叠减攻。
怎么做：全员必须会凌云踏骑伞——伞刷出来第一时间有人骑走、带离伤害区。伞不只是躲技能的工具，还是团灭计数器：流云无定阶段累计碎两把伞直接团灭，保伞就是保命。
📢 喊话：伞出来第一时间骑走，伞在人在！

2.战前配置：两队五人
看到什么：开打前的分队决定后面龙脊碎岳的轮换。
怎么做：2 奶 8 输出（远程多带几个更稳），分一队、二队各 5 人、每队 1 个奶，后面所有分组机制都按这个队形走，不要临时乱组。
📢 喊话：按一队二队站好，奶各队一个，别串队！

3.流云→单伞骑乘
看到什么：Boss 召唤一把伞，伞脚下持续冒范围伤害。
怎么做：指派一名机动输出立刻凌云踏上伞，把伞带出 Boss 的技能范围慢慢溜。减速技能能压伞的移速，不好控伞的人先给伞挂减速。
📢 喊话：流云伞出来了，指定的人去骑，其他人别碰！

4.流云无定/流云无定·破→多人保伞
看到什么：一次刷 4 把伞，·破阶段刷 6 把，规则和单伞一样，但全场累计碎两把就团灭。
怎么做：开打前就定好 4 到 6 名骑伞手，一人盯一把，刷出立刻上伞带走。这个阶段碎一把全员减攻，碎第二把直接灭，骑伞手别贪输出。
📢 喊话：四把伞（六把伞），一人一把，碎两把就灭，保伞第一！

5.千机化伞→两伞相撞
看到什么：刷出两把会移动的伞，路过的地方留伤害，每 20 秒还有一次全屏 AoE 带易伤。
怎么做：这次反过来——两名输出骑上伞，操控两把伞迎面相撞，两伞同归于尽机制就破了。别躲着不撞，拖得越久全屏 AoE 叠得越多。
📢 喊话：两把伞骑上去，对撞！撞掉就安全了！

6.千机化伞·破→撞伞破分身
看到什么：撞伞的同时场上多一个打不动的黑影分身，点名追一个人，分身周围持续掉血。
怎么做：被点名的人把分身带去离人群最远的角；两名骑伞的人把伞骑到分身身上相撞，分身会进气竭，这时全员转火集火秒掉。注意：被点名的人要是被分身打死，Boss 直接回 50% 血，点名者宁可不输出也要活着。
📢 喊话：分身点名往外带！骑伞的撞分身，气竭了全员转火！

7.千机化戟→全员飞伞进圈
看到什么：刷出 10 把飞伞，场上出现黑圈，不进圈的人读条结束直接被秒。
怎么做：全团按左右分两组半场站位，飞伞一出每人抢一把飞进自己半场的黑圈，进了风场立刻下伞。伞别往 Boss 身边凑，容易被打碎；红圈（环刃断伞）刷到伞的位置先把伞带出去再说。
📢 喊话：十把伞一人一把，飞进黑圈就下伞，别磨蹭！

8.神机化龙→伞下躲二段
看到什么：黄圈点名两个人，斩击分两段：第一段不致死，第二段必杀。
怎么做：两个被点名的人先集合，第一段一起硬抗，第二段前两人一起站到同一把伞正下方躲过去。别各躲各的，第二段只有伞下是安全区。
📢 喊话：化龙点名，两个人集合，第一段硬抗，第二段一起进伞下！

9.孤鸿掠雪→背靠场心吃击退
看到什么：Boss 读条，读完把除了坦克以外的人全部击退。
怎么做：坦克提前把 Boss 拉到场地边缘、面朝外，其他九个人站到 Boss 背后集合（背对场地中心）——这样被击退是往场心里飞，不会掉出场外。落地按指挥衔接起跳，别在边缘发呆。
📢 喊话：孤鸿掠雪，坦克拉边，全员站 Boss 背后，往里飞不慌！

10.暴雨梨花→分散卸势
看到什么：随机点名撒梨花针，卸势失败会叠易伤还会炸到队友。
怎么做：被点名的人立刻远离人群分散站好，看准时机卸势，一波都别漏——天赋也是按"两波全卸"卡的。奶妈盯紧卸势失败者的血。
📢 喊话：暴雨梨花，点名散开，针看好了一起卸！

11.龙脊碎岳→分组轮换卸势破盾
看到什么：Boss 套上护盾、召唤 10 把飞伞，开始读条，读完是全屏高伤；圈里没伞、或者进圈卸势成功的人少于 3 个，直接团灭。
怎么做：先派人把一把飞伞运进圈里放好。然后一队 5 人进圈卸势（卸完有 Debuff 不能连进），换二队 5 人进第二轮，如此轮换；卸势成功能拿增伤、Boss 还会力竭，输出趁力竭全力破盾，25 秒倒计时前必须破掉。奶妈这个阶段压力最大，减伤提前交。
📢 喊话：伞先进圈！一队进圈卸势，换二队，力竭了全员爆发破盾！

12.龙脊碎岳·破/·极→守圈与中场轮换
看到什么：·破多两个分身，读条结束会攻击黄圈，攻击时黄圈里没伞，全员吃 4 层易伤 40 秒；·极是 Boss 回到中场开红圈再走一轮卸势。
怎么做：·破提前安排两个机动的人操飞伞运进黄圈，圈变绿就是挡住了；·极由一个人把伞放进中间红圈后下伞，两组照旧轮流进圈卸势，每轮至少成功 3 人，循环到 Boss 倒下。
📢 喊话：黄圈送伞！中场红圈放伞，两组轮换卸势，每轮至少成三个！

【天赋·逐条说明】
（以下为攻略口径反推，未经游戏内逐字核对；正式回填前需以游戏内天赋页原文校准。）
1-2：暴雨梨花针两波点名，全员分散站位并全部卸势成功。
1-3：流云与流云无定（含四人伞、六人伞与单人伞）全程不碎任何一把伞。
2-2：神机化龙点名连点两次，其中至少一次成功躲入伞下（切游稿原文简写为"神龙点名的G伞，连点两次，g其中一次即可"，措辞为攻略圈简写，正式回填需按游戏内原文改写）。
2-3：龙脊碎岳阶段提前把伞放好位置，第一次卸势由 7 名输出进圈、第二次换坦克与奶妈进圈，并在倒计时 25 秒前破盾。`;

const PENG_GUIDE = `【说明】
以下机制按 16yanyun 机制详解与切游指挥攻略交叉整理（技能名从官方更新日志口径作"司南"），细节以游戏内为准。鹏为侠境「鲲鹏图千山」老二，墨山道长老，全程绕"磁球"与"感电连线"打转。天赋条目为攻略口径反推、未经游戏内逐字核对，引用时请留意。

【机制】
1.核心：磁球与感电连线
看到什么：开场场上有 3 个磁球，是整场的核心道具。靠近磁球按 F 交互能拿到"感电"Buff：两个带感电的人靠近会拉出一条磁力连线，三个人能拉成三角连线——救人、破盾全靠这条线。
怎么做：开打前定死 3 名远程输出做感电组，三角站位、司南剑排剑点、飞天集合点全部提前标好。其他人不要乱碰磁球。切记：身上带感电时无法卸势，碰到电斩只能闪避。
📢 喊话：感电组就位，其他人别碰磁球！

2.基础剑技→连斩/磁能斩/电斩
看到什么：连斩是扇形四连击；磁能斩是扇形加地面金圈的组合技，中一下非常痛；电斩是矩形剑气。
怎么做：连斩正常卸势或闪避；磁能斩直接走位或闪避出扇形和金圈，别贪刀；电斩看好矩形预警提前闪，带感电的人更要先闪为准。
📢 喊话：磁能斩散开！带感电的别卸势，闪！

3.牢笼·黜→连线切割救人
看到什么：一名队友被金圈点名，锁进地面的牢笼动弹不得。
怎么做：两名感电组立刻靠近拉出一条连线（两人贴近成线、但不要贴脸相撞），用这条线横切穿过被锁的队友，把他弹出牢笼。救完马上回归站位。
📢 喊话：牢笼点名！感电组拉线，切过去救人！

4.万磁天引→三角连线破盾
看到什么：Boss 读条，身上罩起护盾。
怎么做：感电组 3 人分别站到 Boss 三侧，把 Boss 围在三角形正中间，三条连线成型后 3 人对 Boss 有高额增伤，全团趁这个窗口集火破盾。3 人彼此别靠太近，站位开打前按标点定死；其他人站在三角里面输出。
📢 喊话：万磁天引！感电组三角站位，线成了，全团爆发破盾！

5.司南·黜→排剑到外场
看到什么：一名队友被金圈点名，落点生成一把司南剑，近战靠近会被弹开。
怎么做：被点名的人把剑带到外场指定标点放下，离磁球远一点，别放在连线路径上；远程第一时间集火打掉，近战别上去送。
📢 喊话：司南点名，往外场排剑！远程转火打掉！

6.司南·极→四剑齐落
看到什么：Boss 放金圈把人往中间吸，场中同时生成 4 把司南剑。
怎么做：被吸的人第一时间闪出金圈。4 把剑必须一起处理：全团先把四把剑的血量压齐，再在 5 秒窗口内一并打掉——击杀间隔超过 5 秒，没死的剑会复活，拖下去就是团灭。指挥不喊停手，谁也别先单秒任何一把。
📢 喊话：司南·极！先闪金圈，四把剑压齐血，一起打！

7.飞天金圈→标点抱团硬扛
看到什么：司南·极之后 Boss 飞上天，地面布满金圈，没有安全区。
怎么做：全员立刻到队长提前标好的集合点抱团，奶妈放奶圈、开金身，全团硬扛过这个阶段，结束后再散开回站位。
📢 喊话：Boss 飞天了，去标点集合，奶妈奶圈金身开起来！

8.牢笼·浮→跳线救单人
看到什么：一名队友被锁到空中漂浮，地面连线够不到。
怎么做：两名感电组在被困者下方拉好连线，听口令同时起跳，用空中的连线穿过被困队友，把他切下来。
📢 喊话：浮空点名！感电组拉线，听口令一起跳！

9.牢笼·联·浮→三角网兜三人
看到什么：三名队友同时被锁到空中。
怎么做：三名被困者在空中尽量靠拢抱团；感电组 3 人在下方拉成三角连线，同时起跳，用三角网把三个人一起兜下来。这是全场配合门槛最高的一下，口令提前在语音里排好。
📢 喊话：三人上天！感电组三角就位，听我口令一起跳！

【天赋·逐条说明】
（以下为攻略口径反推，未经游戏内逐字核对；正式回填前需以游戏内天赋页原文校准。）
1-3：牢笼·联·浮三人上天时，感电组提前就位吃感电、一次配合救下三人；进阶打法为压血打——Boss 磨到残血时停手，等三人点名上天的瞬间集火秒掉 Boss。
2-1：司南剑献祭流——带柳诗诗同行，她被点名时落点大概率固定，提前标好排剑点；其余人被点名都去同一点重合放剑，在 5 秒内打掉该点出现的剑，全程至少打掉过一把剑。
2-3：司南·极四剑齐落——提前贴磁力球占位，被金圈吸住用位移技返回；全员笛子（百鬼）拉满，出剑前 1 秒开笛加百鬼，在 5 秒内齐爆四剑（或四名拳输出一人点掉一把）；打完剑立刻去磁力球旁的安全点集合由奶妈抬血，且不吃随后的黄圈伤害。（切游稿作者自注：其队伍 5 秒打完实测可行，但因吃到黄圈伤害未达成此条。）`;

export interface DexBackfillBossEntry {
  id: number | null; name: string; dungeon: string; created: boolean;
  guideWritten: boolean; mechanics: number; talents: number; shouts: number;
}
export interface DexBackfillDungeonEntry {
  name: string; created: boolean; previousCurrentCleared: boolean;
}
export interface DexTierBackfillReport {
  dryRun: boolean;
  dungeonsCreated: number;
  bossesCreated: number;
  previousCurrentsCleared: number;
  /* The header version label this tier carries (settings.game_version)
   * and whether this run writes it (dryRun: would write). The label
   * only ever advances: re-running an older tier's backfill never
   * downgrades it. */
  versionLabel: string;
  versionLabelUpdated: boolean;
  dungeons: DexBackfillDungeonEntry[];
  bosses: DexBackfillBossEntry[];
}

interface DexTierBossDef {
  name: string; talent: string; source: string; note: string;
  sortOrder: number; guide: string;
}
interface DexTierDungeonDef {
  name: string; size: number; season: string; category: string;
  level: number; version: string; sortOrder: number;
  previousCurrent: string; bosses: DexTierBossDef[];
}

/* Shared one-off dex content insert. Idempotent and dryRun-safe:
 * dungeons and bosses are matched by name, missing pieces are
 * filled in, present pieces (above all a non-empty guide) are never
 * overwritten, and each size's is_current switch rides along in the
 * same run. All writes go through the dex repositories.
 *
 * The header version label (settings.game_version) rides along too:
 * a tier rotation updates it automatically instead of waiting for a
 * hand edit (the S6 tier went live under a stale V2.5 header). The
 * label is the tier's explicit versionLabel when given (it carries
 * the launch date), otherwise derived from the version code
 * (intl-v2.6 -> 国际服 V2.6). It only ever advances — a stored label
 * at the same version with richer copy (a poetic name, a date) is
 * kept, and re-running an older tier never downgrades it. The one
 * same-version write is enriching a plain derived label with the
 * tier's dated one. */
async function runDexTierBackfill(
  db: D1Database, dryRun: boolean, defs: DexTierDungeonDef[],
  tierVersionLabel?: string,
): Promise<DexTierBackfillReport> {
  const tierVersion = defs.length ? parseVersionCode(defs[0].version) : null;
  const plainLabel = defs.length ? versionLabelForCode(defs[0].version) : null;
  const versionLabel = tierVersionLabel || plainLabel || '';
  const storedLabel = await getSettingValue(db, 0, 'game_version');
  const storedVersion = parseVersionLabel(storedLabel);
  const versionLabelUpdated = !!versionLabel && !!tierVersion && (
    !storedVersion
    || compareVersions(tierVersion, storedVersion) > 0
    || (compareVersions(tierVersion, storedVersion) === 0
      && storedLabel === plainLabel && versionLabel !== storedLabel)
  );
  const report: DexTierBackfillReport = {
    dryRun, dungeonsCreated: 0, bossesCreated: 0,
    previousCurrentsCleared: 0, versionLabel, versionLabelUpdated,
    dungeons: [], bosses: [],
  };
  if (!dryRun && versionLabelUpdated) {
    await setSettingValue(db, 0, 'game_version', versionLabel);
  }
  for (const def of defs) {
    // Dungeon: create when missing (the insert writes legacy
    // defaults, so the real field values land through a follow-up
    // field patch); when present, the tier definition is
    // authoritative for its own dungeons' season/category (rows
    // inserted ahead of a category ruling converge on re-run),
    // still-missing fields fill in, and the current flag converges,
    // which is the point of the backfill. The version only ever
    // advances: an older tier's definition never downgrades a row
    // a newer tier already stamped.
    const existingDungeon = await getDungeonByName(db, def.name);
    const dungeonCreated = !existingDungeon;
    if (dungeonCreated) report.dungeonsCreated++;
    if (!dryRun) {
      let dungeonId: number;
      if (existingDungeon) {
        dungeonId = existingDungeon.id;
        const patch: Record<string, unknown> = {};
        if (existingDungeon.season !== def.season) patch.season = def.season;
        if (existingDungeon.category !== def.category) patch.category = def.category;
        if (!existingDungeon.level) patch.level = def.level;
        const existingVersion = parseVersionCode(existingDungeon.version);
        const defVersion = parseVersionCode(def.version);
        if (!existingVersion || (defVersion && compareVersions(defVersion, existingVersion) > 0)) {
          patch.version = def.version;
        }
        if (!existingDungeon.sort_order) patch.sort_order = def.sortOrder;
        if (!existingDungeon.is_current) patch.is_current = 1;
        if (Object.keys(patch).length) await updateDungeonFields(db, dungeonId, patch);
      } else {
        const meta = await insertDungeonDex(db, {
          name: def.name, size: def.size, season: def.season,
          category: def.category, level: def.level,
        });
        dungeonId = meta.last_row_id;
        await updateDungeonFields(db, dungeonId, {
          version: def.version, sort_order: def.sortOrder, is_current: 1,
        });
      }
    }
    // Previous current holder for this size loses the flag in the
    // same run; the report says whether this run is the one
    // clearing it.
    const previous = await getDungeonByName(db, def.previousCurrent);
    const previousCurrentCleared = !!(previous && previous.is_current);
    if (previousCurrentCleared) report.previousCurrentsCleared++;
    if (!dryRun && previousCurrentCleared && previous) {
      await updateDungeonFields(db, previous.id, { is_current: 0 });
    }
    report.dungeons.push({
      name: def.name, created: dungeonCreated, previousCurrentCleared,
    });
    // Bosses: create with the dungeon link when missing; write the
    // guide only into a row whose guide is still empty.
    for (const bossDef of def.bosses) {
      const found = await getBossIdByNameAndDungeon(db, bossDef.name, def.name);
      const created = !found;
      let guideWritten = false;
      let bossId: number | null = found ? found.id : null;
      if (created) {
        report.bossesCreated++;
        guideWritten = true;
        if (!dryRun) {
          const meta = await insertBoss(db, {
            name: bossDef.name, talent: bossDef.talent, source: bossDef.source,
            note: bossDef.note, sortOrder: bossDef.sortOrder, dungeon: def.name,
          });
          bossId = meta.last_row_id;
          await updateBossFields(db, meta.last_row_id, { guide: bossDef.guide });
        }
      } else if (found) {
        const row = await getBossById(db, found.id);
        if (row && !row.guide) {
          guideWritten = true;
          if (!dryRun) await updateBossFields(db, found.id, { guide: bossDef.guide });
        }
      }
      const st = parseGuideStructured(bossDef.guide);
      report.bosses.push({
        id: bossId, name: bossDef.name, dungeon: def.name, created, guideWritten,
        mechanics: st.mechanics.length, talents: st.talents.length,
        shouts: st.shouts.length,
      });
    }
  }
  return report;
}

export type KunpengDexBossEntry = Omit<DexBackfillBossEntry, 'dungeon'>;
export interface KunpengDexBackfillReport {
  dryRun: boolean;
  dungeonCreated: boolean;
  dungeonName: string;
  bossesCreated: number;
  previousCurrentCleared: boolean;
  versionLabel: string;
  versionLabelUpdated: boolean;
  bosses: KunpengDexBossEntry[];
}

const KUNPENG_DEFS: DexTierDungeonDef[] = [{
  name: KUNPENG_DUNGEON_NAME, size: 10, season: 'S5', category: '传薪',
  level: 100, version: 'intl-v2.3', sortOrder: 9,
  previousCurrent: KUNPENG_PREVIOUS_CURRENT,
  bosses: [
    {
      name: '天涯客', talent: KUNPENG_BOSS_TALENT, source: KUNPENG_BOSS_SOURCE,
      note: '伞与凌云踏机制对策（保伞/撞伞/分组卸势破盾）', sortOrder: 54,
      guide: TIANYA_KE_GUIDE,
    },
    {
      name: '鹏', talent: KUNPENG_BOSS_TALENT, source: KUNPENG_BOSS_SOURCE,
      note: '墨山道长老（剧情称谓「鹏长老」）；磁球感电连线救人/三角破盾机制对策',
      sortOrder: 55, guide: PENG_GUIDE,
    },
  ],
}];

export async function runKunpengDexBackfill(
  db: D1Database, dryRun: boolean,
): Promise<KunpengDexBackfillReport> {
  const report = await runDexTierBackfill(db, dryRun, KUNPENG_DEFS);
  const dungeon = report.dungeons[0];
  return {
    dryRun: report.dryRun,
    dungeonCreated: dungeon.created,
    dungeonName: dungeon.name,
    bossesCreated: report.bossesCreated,
    previousCurrentCleared: dungeon.previousCurrentCleared,
    versionLabel: report.versionLabel,
    versionLabelUpdated: report.versionLabelUpdated,
    bosses: report.bosses.map(({ dungeon: _dungeon, ...boss }) => boss),
  };
}

/* ---------- Baishang / Dushan dex backfill (next tier) ----------
 * The S6 tier: 白裳殁天狼 (10-player, 离思赋 / 萧翰） takes the
 * size-10 current slot from 鲲鹏图千山， 笃山衔蝉 (5-player,
 * 笃墨蝎 / 御猫大王） takes the size-5 slot from 霜催落月， both
 * in the same run. Content rulings baked in:
 * - version intl-v2.6, level 100, season S6 on both rows. The
 *   in-game category name for the new season is not yet confirmed
 *   from the client (never the CN-server season names — different
 *   cadence), so both dungeons carry the version itself as their
 *   category ('V2.6', user ruling 2026-12-28: the new tier belongs
 *   under 2.6, not under the S5 传薪 heading) until the client
 *   confirms the real name. Current/past follows the version code,
 *   which derives from the newest dungeon row, so the switch lands
 *   with the insert; the header version label advances in the same
 *   run (see runDexTierBackfill).
 * - Guide text is frozen from the researched drafts (2026-11-22
 *   Baishang, 2026-12-28 Dushan), talent sections topped up
 *   2026-12-28 from Bilibili talent-panel frames / narration
 *   (BV ids cited in each guide intro): panel-verbatim rows carry
 *   the (视频确认) marker the parser turns into verified=true;
 *   rows whose exact condition was not panel-verified
 *   （离思赋 1-2/2-1, 笃墨蝎 1-1/1-2/2-1) state so and give
 *   only the how-to. 1-3/2-3 need team mode, the rest can run
 *   with AI teammates. The boss talent (three-line) field stays
 *   empty until the client confirms it for this season. Note the
 *   insert never overwrites a non-empty guide, so topping up
 *   already-inserted rows goes through the boss update mutation
 *   plus the structured migration.
 * - Boss sort orders 68-71 and dungeon sort orders 10/12 continue
 *   the production sequences as verified 2026-12-28. */

const LISI_FU_GUIDE = `【说明】
以下机制按三六攻略组机制详解（17173 转载）、16yanyun 开荒攻略与官方前瞻交叉整理，细节以游戏内为准。离思赋为侠境「白裳殁天狼」老一，全程绕"烛台明灭"打转。天赋六条按B站纯白乌鸦 BV13hX1B5En7 天赋面板帧核对补齐（带（视频确认）者为面板原文，1-2/2-1条件原文未逐字核对、仅做法口径），引用时请留意。

【机制】
1.核心：烛台对画屏
看到什么：场上立着一排烛台，Boss 身后高悬画屏，屏上显示着这一阶段每台烛该亮还是该灭——那就是标准答案。
怎么做：全场所有动作都只为一件事：把每台烛台的状态修正到和画屏一致。任何阶段先抬头看屏，再动手修烛，别凭上一阶段的惯性乱点乱灭。
📢 喊话：先看屏！屏上是什么样，烛就修成什么样！

2.冰晶/萤火→踩圈换状态
看到什么：地上轮流出两种圆形伤害——冰晶圈和萤火圈，踩进去身上就带上对应状态。
怎么做：记住一条：带萤火状态能点燃烛台，带冰晶状态能熄灭烛台。哪台烛要亮、哪台要灭，就派带对状态的人过去修；开打前先分好谁负责哪几台，别全团挤着踩同一个圈。
📢 喊话：要点的拿萤火，要灭的拿冰晶，认准状态再去碰烛台！

3.画屏操纵→目标一变全场重修
看到什么：Boss 改写画屏，屏上的目标状态换了一套，同时场上的烛台被随机打乱，明暗全变。
怎么做：立刻停手看新屏，按新目标从头逐台修正——带错状态的人先去踩圈换状态再回来。这个阶段拼的是全团反应速度，修得越快，后面尖啸吃得越少。
📢 喊话：画屏换了！都停手看屏，按新目标重新修！

4.冰莹飞弹→星要引、珠要挡
看到什么：场上飞着两种冰晶萤火——冰莹-星和冰莹-珠，处置正好相反。
怎么做：冰莹-星的攻击要引导去命中需要修正的烛台，借它的手改烛台状态；冰莹-珠冲着烛台去的攻击要按提示挡下来，别让它把修好的烛台打乱。认错一种，等于亲手把烛台修错。
📢 喊话：星往烛台上引，珠给我挡下来，别搞反了！

5.尖啸→按灭烛数量算伤害
看到什么：Boss 蓄力尖啸，这一嗓子的伤害按场上熄灭烛台的数量算——灭得越多，全团掉血越狠。
怎么做：没有花招：尖啸结算前把所有烛台全部点燃。听到尖啸前摇，全团优先点灯，输出先放一放。
📢 喊话：尖啸要来了，先把烛全点亮，灭一台多吃一截伤害！

6.左右互换→左灭右燃
看到什么：左右两半场的人位置互换，这一轮的目标也反过来：左半场烛台全部熄灭、右半场全部点燃，做不到就吃全团伤害。
怎么做：换位后第一时间看帷幕确认目标，左半场的人换冰晶状态逐台灭烛，右半场的人换萤火状态逐台点烛，判定前把状态全部修正到位。这个阶段千万别按"全点亮"的老习惯做。
📢 喊话：换边了！左边全灭，右边全燃，看屏做，别做反！

7.水袖舞→先破其盾，再救烛台
看到什么：萤火冰晶涌向烛台把烛火浇灭，烛台还被水袖凝成的护盾缠住，Boss 自己同时套盾。
怎么做：顺序别乱：先全员集火击破离思赋的护盾，再立刻转火被缠绕的烛台，打碎水袖盾让烛台重新点燃。先打烛台是白费力气，盾在顺序就在。
📢 喊话：先破 Boss 的盾，再转火救烛台，顺序别反！

8.拼字站位→持字对位拼残诗
看到什么：点燃烛台能拿到文字，技能期间场上出现站位点，屏风上的残诗缺着字等拼。
怎么做：拿到文字的人看好自己手里的字，站到对应的位置上，全员对位成功，完整诗句浮现在屏风上，对 Boss 造成巨额破防伤害——这是全场最大的输出窗口，对位时别贪刀乱跑。
📢 喊话：拿到字的站到自己的位置上，拼齐了就是爆发窗口！

9.狂怒→尖啸前重燃全部烛台
看到什么：Boss 狂暴，冰晶风暴一卷，全场烛火瞬间全灭，致命尖啸开始蓄势。
怎么做：全员立刻停输出，带萤火状态分头把所有烛台重新点燃——尖啸响起前必须全亮，差一台都是团灭。这是这场战斗的生死线，奶妈的减伤和加速提前交，别留。
📢 喊话：狂暴了！全员点灯，尖啸之前必须全亮，差一台就灭！

【天赋·逐条说明】
（效果：1线冰萤减伤5%/10%/15%，2线对水袖舞护盾增伤5%/10%/15%。来源：B站纯白乌鸦 BV13hX1B5En7 天赋面板帧；带（视频确认）者为面板原文，未标注者条件原文未逐字核对、仅做法口径。1-3/2-3须组队模式，1-1/1-2/2-1/2-2可人机。）
1-1：（视频确认）在侠境中击败离思赋，引导冰莹-星的攻击命中烛台，或阻挡冰莹-珠对烛台的攻击累计2次。做法：对应点名改变烛台、卸势BOSS红光，或拿萤火改变烛台，可人机。
1-2：条件原文未逐字核对。做法同1-1：对应点名改变烛台、卸势BOSS红光，或拿萤火改变烛台，可人机。
1-3：（视频确认）组队侠境击败离思赋，每次画屏印证-烛台时触发完美。做法：每次画屏验证前烛台与画屏显示一致。
2-1：条件原文未逐字核对。做法：破盾后打掉烛台并获取萤火点亮烛台（与2-2可人机同时完成）。
2-2：（视频确认）在侠境中击败离思赋，在30秒内击破水袖舞的护盾并击破所有烛台的缠绕效果。
2-3：（视频确认）组队侠境击败离思赋，每次画屏印证-诗文时触发完美。做法：6名玩家点燃烛台后按画屏字位置站好。`;

const XIAOHAN_GUIDE = `【说明】
以下机制按三六攻略组机制详解（17173 转载）、官方前瞻与 16yanyun 开荒攻略交叉整理，细节以游戏内为准。萧翰为侠境「白裳殁天狼」老二，全程绕"御"与"疾"两个副本技能打转——注意与滹沱战役的中渡桥萧翰不是同一场战斗，勿混。天赋六条按B站纯白乌鸦 BV13hX1B5En7 天赋面板帧与叶木南 BV1meX3BVELF 核对补齐，六条均为面板原文，引用时请留意。

【机制】
1.核心：御与疾
看到什么：进场后技能栏多出两个副本专用技能——"御"和"疾"，整场战斗全靠它俩过机制。
怎么做：先把操作记死：御是点按，身前竖盾，防拉拽防击退，还能正面挡箭；疾是长按，上马前冲提速，能穿火海、穿逆风风场，还能撞滚石改方向。后面每个机制只问一件事：这一拍该点按还是长按，按错就吃满。
📢 喊话：御点按竖盾，疾长按上马，先把手感练熟再开打！

2.沙暴→拉拽瞬间点御
看到什么：萧翰扬起满场风沙，蓄上一段时间后，要把所有人一把拉到他身前打一套，被拉中的人输出还会被压低。
怎么做：沙暴起来先往外拉开距离，躲出他的伤害范围；眼看要被拽走的那一瞬间点按御，盾一竖，这次位移就被挡下来。御交早了白交，卡在拉拽生效前那一下。
📢 喊话：沙暴散开站，快被拉的时候点御，卡瞬间！

3.浴火行→下避一段，疾穿火海
看到什么：萧翰跳到场地上方蓄力，火海从场地外圈往中间蔓延，蓄力结束先炸一段；没完，他还要再蓄一次，对前方再炸一段。
怎么做：第一段先跑到场地下方，躲开火海和爆炸；第一段一结束，立刻长按疾骑马穿过火海，绕到萧翰身后——第二段只打前方，站在他背后就是安全区。
📢 喊话：第一段往下躲，炸完立刻疾穿火海，去他背后！

4.箭雨→点名去边缘放残留
看到什么：箭雨点名，被点到的人身上挂上需要处理的东西，留在人群里只会连累全团。
怎么做：被点名的人第一时间脱离人群，到场地边缘去放置残留，放完再归队。别站中间放，全团跟着吃箭雨。
📢 喊话：箭雨点名去边缘放，别在人群里处理！

5.爆岩冲击→疾撞滚石改轨
看到什么：萧翰回场中蓄力，场边随机刷出滚石，顺着往他所在的方向滚；他蓄力结束的范围伤害还会把范围内的滚石击碎。
怎么做：先远离他的蓄力范围；骑马的人用疾去撞滚石，把滚石的轨迹撞偏，阻止它滚向 Boss。滚石不管，滚到跟前碎开就是全团的麻烦。
📢 喊话：滚石出来了，骑马去撞偏它，别让它滚到 Boss 脚下！

6.长虹贯日→御身挡箭
看到什么：场边弓箭手沿着固定路径放箭，箭线穿过场地，没人挡就会射进人群。
怎么做：安排专人提前站到弓箭手的射击路径上，箭来时点按御竖盾，把箭正面挡下来。一个挡箭位定好人，别临场乱站。
📢 喊话：挡箭的人站到箭线上去，箭来了点御，替全团挡住！

7.纵马追袭→分工过烽途
看到什么：萧翰纵马遁逃，全团得追上去——追袭路上火海和逆风风场横在道上，陷阱和弓箭一起招呼。
怎么做：分工走：机动的人散开探路躲陷阱，拿御的人横身替队友挡箭；火海和风场一律长按疾硬穿，别在火里步行磨蹭。追袭掉队的人没人等，先保命再跟上。
📢 喊话：追！火海风场用疾穿，御的人替队友挡箭，别掉队！

8.绝境·锁魂→反向疾拉断铁链
看到什么：萧翰到了末路抄起战斧，滚石箭雨一起压过来；最狠的是锁魂——铁链把两个人两两绑在一起，紧接着就是索敌杀招。
怎么做：被铁链绑住的两个人别慌、别往一处凑，朝相反方向同时长按疾，用马力把铁链生生拉断；要是已经被索敌锁定，按指挥口径两人齐御抱团共担这一刀。断链慢了，杀招就落在两个人头上。
📢 喊话：锁魂绑人了，两个人反方向一起疾，把链拉断！

【天赋·逐条说明】
（效果：1线减伤，2线对护盾增伤。来源：B站纯白乌鸦 BV13hX1B5En7 天赋面板帧，1-3/2-3另参叶木南 BV1meX3BVELF；六条均为（视频确认）面板原文。1-3/2-3须组队模式，1-1/1-2/2-1/2-2可人机。）
1-1：（视频确认）侠境击败萧翰，使用疾撞飞过一次滚石。做法：第一波两颗岩石骑马撞开。
1-2：（视频确认）侠境击败萧翰，没有玩家获得怒火攻心的时间超过3秒。做法：锁魂阶段全员靠近BOSS，机制出后骑马快速扯断铁链。
1-3：（视频确认）组队侠境击败萧翰，使用疾撞击滚石使其两两相撞2次。做法（叶木南）：同一人两次踢球——第二场地四个出球点（门口/门口对面/左右），踢球人站门口对面点位与火焰垂直对齐，石球将越空气墙时骑马撞球使两球相撞，其余两球队友撞出空气墙，循环两次；做法（纯白乌鸦）：两人踢球+四守门员挡失误岩石防团灭。
2-1：（视频确认）侠境击败萧翰，自身在沙暴以及浴火行中没有受到过萧翰的伤害。做法：提前出圈立刻举盾，骑马穿火海，可人机。
2-2：（视频确认）侠境击败萧翰，追逐过程中使用御抵挡过一次弓箭手的狙击。
2-3：（视频确认）组队侠境击败萧翰，追逐和相持阶段使用御挡下弓箭手所有的直射攻击。做法（叶木南）：第二次骑马转场全员凌云踏保留举盾技能，BOSS点名黄圈、外场两小怪锁定点名人，挡箭者站最前方、黄光移动后点御挡箭，扣血即失败，其余人破盾；做法（纯白乌鸦）：四人分别抵挡四个弓箭手。`;

const DUMO_XIE_GUIDE = `【说明】
以下机制按国服官方前瞻与攻略整理，国际服实装后以游戏内为准。全队必带奇术无相金身。天赋六条按B站纯白乌鸦 BV1gtXuB6EJA 天赋面板帧与叶木南 BV1kSXLBUEXm 核对补齐（带（视频确认）者为面板原文，1-1/1-2/2-1条件原文未逐字核对、仅做法口径），引用时请留意。

【机制】
1.重甲护甲
看到什么：笃墨蝎重甲覆身，真气深锁，普攻刀剑难侵。
怎么做：不要盲目输出。护甲只能靠无相金身反弹金光技能削减，反弹后集火削甲；角力得胜震裂甲胄进入输出窗口。
注意：开局全场毒弹并召唤蝎尾，迅速击杀蝎尾获取强化无相金身能量。

2.光焰喷射
看到什么：朝前方喷射三道激光/光焰，矩形范围。
怎么做：开无相金身反弹；一阶段反弹破甲，二阶段反弹叠加 Boss 易伤。

3.光焰领域
看到什么：Boss 跳至中场释放四道环绕激光，痕迹后续爆炸。
怎么做：继续金身反弹留出安全区，尽量全部反弹减少地面痕迹。

4.反噬
看到什么：破甲后血条旁进度条。
怎么做：继续反弹黄光积累易伤，进度满进入反噬，Boss 瘫痪，全队爆发。

5.绝对压制/蝎尾刺落
看到什么：蝎尾高举挟万钧刺落，指定地点卸势提示。
怎么做：一人挺身卸势进入拼刀/QTE 与之相抗，其余全力破盾相援；破盾使 Boss 瘫痪。迟疑满盘皆覆。

【喊话】
📢 喊话：金身反弹金光，破甲集火
📢 喊话：先清蝎尾拿充能
📢 喊话：激光痕迹别站，反弹留安全区
📢 喊话：蝎尾刺落一人卸势拼刀，其他人破盾

【天赋·逐条说明】
（效果：1线减伤，2线对蝎尾增伤。来源：B站纯白乌鸦 BV1gtXuB6EJA 天赋面板帧，1-3另参叶木南 BV1kSXLBUEXm；带（视频确认）者为面板原文，未标注者条件原文未逐字核对、仅做法口径。1-3/2-3须组队模式，1-1/1-2/2-1/2-2可人机。）
1-1：条件原文未逐字核对。做法与1-2同时做：打蝎尾拾取金球强化金身，精准反弹=BOSS技能触发瞬间再放金身。
1-2：条件原文未逐字核对。做法与1-1同时做：打蝎尾拾取金球强化金身，精准反弹=BOSS技能触发瞬间再放金身。
1-3：（视频确认）组队试剑击败笃墨蝎，首领每次释放可被反弹的技能都被反弹到至少一次，且"光焰领域"技能释放完地面没有留下痕迹。做法：输出够跳机制（叶木南：在第二次六道黄光之前打掉BOSS，黄长条精准弹反每位置有人弹反，配置四输出一奶）；输出不够4人各负责4个圈放金身，终点提前开金身确保地面无痕迹。
2-1：条件原文未逐字核对。做法：卸势并狂按交互键。
2-2：（视频确认）试剑击败笃墨蝎，每一波"蝎尾"都在10秒之内全部击杀。做法：带百鬼和笛子留爆发。
2-3：（视频确认）组队试剑击败笃墨蝎，"角力"和"绝对压制"技能没有失败、过程中无人死亡、处理成功时间不超过10秒/15秒。做法：输出够跳机制；不够4人卸势后1人交互、4人15秒内破盾。`;

const YUMAO_GUIDE = `【说明】
以下机制按国服官方前瞻与攻略整理，国际服实装后以游戏内为准。天赋六条按B站欲寐而不得 BV14GXkBfELn 口播核对补齐，引用时请留意。

【机制】
1.猫瘾
看到什么：每人猫瘾进度条，被小猫撩拨/中红光长条/猫卫技能增长。
怎么做：控制层数，及时卸势躲避；叠满化身猫形无法正常输出。变猫后远离藤球会被控。

2.锦鲤夺鱼
看到什么：御猫将锦鲤掷于场心，群猫蜂拥自附坚盾蓄力。
怎么做：一人主动化猫速速夺鱼，其余卸势截猫拦开猫群；夺下锦鲤卷起旋风减弱猫攻势，打开输出窗口。

3.藤球与水流
看到什么：扔出数个藤球，高举锦鲤蓄水，汹涌水流扫场。
怎么做：各引缠身之猫扑向藤球（猫卫扑击落点在藤球旁进玩耍状态，藤球爆炸范围降低），再腾跃而起躲水流；或躲 Boss 身后。藤球超时爆炸降低命中者伤害，可集火销毁。

4.喵卫出击/冲锋
看到什么：猫卫连续扑向玩家，被扑无法跳跃且持续涨猫瘾；冲锋可卸势打断。
怎么做：卸势截猫/打断冲锋，引扑击落点到藤球旁。

【喊话】
📢 喊话：控猫瘾，别叠满变猫
📢 喊话：锦鲤一人化猫抢鱼，其他人截猫
📢 喊话：引猫扑藤球，跳起来躲水

【天赋·逐条说明】
（效果：1线减伤，2线对藤球增伤。来源：B站欲寐而不得 BV14GXkBfELn 全六条口播核对，六条均为（视频确认）。1-3/2-3须组队模式，1-1/1-2/2-1/2-2可人机。）
1-1：（视频确认）试剑击败御猫大王，自身没有被小猫抱到。做法：每次被点名把小猫引到藤球旁让它玩耍。
1-2：（视频确认）试剑击败御猫大王，自身成功卸势打断小猫的旋转攻击3次。做法：主动站红条上卸势累计三次。
1-3：（视频确认）组队试剑击败御猫大王，没有藤球因无猫玩耍而产生爆炸。做法：点名所有玩家人均一个藤球注意箭头方向，每次被点名都引猫到藤球旁。
2-1：（视频确认）试剑击败御猫大王，自身没有进入重度猫瘾的化猫状态。做法：控制猫瘾值红光卸势金光躲，场外小猫释放锦鲤旋风可减猫瘾。
2-2：（视频确认）试剑击败御猫大王，自身在化猫状态下成功抢到锦鲤并释放锦鲤旋风技能。做法：变猫拿鱼放Q。
2-3：（视频确认）组队试剑击败御猫大王，无人受到锦鲤喷流的水柱伤害。做法：能飞的飞能跳的跳；切散武学三段跳+特殊技悬浮等水柱过后落地。`;

const BAISHANG_DUSHAN_DEFS: DexTierDungeonDef[] = [
  {
    name: '白裳殁天狼', size: 10, season: 'S6', category: 'V2.6',
    level: 100, version: 'intl-v2.6', sortOrder: 10,
    previousCurrent: '鲲鹏图千山',
    bosses: [
      {
        name: '离思赋', talent: '', source: '侠境·白裳殁天狼(100级)',
        note: '烛台明灭与画屏拼字机制对策（踩圈换冰晶/萤火状态修烛、尖啸前全点亮）',
        sortOrder: 68, guide: LISI_FU_GUIDE,
      },
      {
        name: '萧翰', talent: '', source: '侠境·白裳殁天狼(100级)',
        note: '御（点按竖盾）/疾（长按骑乘）双术切换对策（沙暴御、火海疾、锁魂反向疾断链）；与中渡桥战役萧翰非同一战',
        sortOrder: 69, guide: XIAOHAN_GUIDE,
      },
    ],
  },
  {
    name: '笃山衔蝉', size: 5, season: 'S6', category: 'V2.6',
    level: 100, version: 'intl-v2.6', sortOrder: 12,
    previousCurrent: '霜催落月',
    bosses: [
      {
        name: '笃墨蝎', talent: '', source: '侠境·笃山衔蝉(100级)',
        note: '重甲破甲机制对策（无相金身反弹金光削甲、蝎尾刺落卸势拼刀）',
        sortOrder: 70, guide: DUMO_XIE_GUIDE,
      },
      {
        name: '御猫大王', talent: '', source: '侠境·笃山衔蝉(100级)',
        note: '猫瘾与锦鲤夺鱼机制对策（一人化猫夺鱼、引猫扑藤球躲水流）',
        sortOrder: 71, guide: YUMAO_GUIDE,
      },
    ],
  },
];

export type BaishangDushanDexBackfillReport = DexTierBackfillReport;

export async function runBaishangDushanDexBackfill(
  db: D1Database, dryRun: boolean,
): Promise<BaishangDushanDexBackfillReport> {
  // S6 starts 2027-01-07; the dated label rides the tier rotation
  // (same shape as the hand-written V2.5 label it replaces).
  return runDexTierBackfill(db, dryRun, BAISHANG_DUSHAN_DEFS, '国际服 V2.6(1月7日上线)');
}
