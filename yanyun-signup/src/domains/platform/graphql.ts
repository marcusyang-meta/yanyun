/* Platform GraphQL: Block/Action shells, legal page and push-token mutations. */
import type { Context } from './context.ts';
import {
  clampBlocksVersion, substituteForVersion, weekWindowUtc, startsAtEpoch,
  fmtStartsAt, groupByLocalDay, TYPE_SHORT_KEY, HEALER_SECT,
} from './index.ts';
import { tlCalculateExcel } from '../gear/index.ts';
import { getUserServers, getGuildNick, maybeRefreshGuildNicks, getUserLocalePref, setUserLocalePref } from '../identity/auth.ts';
import { upsertGuildMember, getLastUsedWeapon } from '../groupings/index.ts';
import { isValidPushToken, savePushToken, deletePushToken } from './index.ts';
import {
  insertFeedback, countFeedbackSince, FEEDBACK_CATEGORIES,
  FEEDBACK_MAX_CONTENT, FEEDBACK_DAILY_LIMIT,
} from './index.ts';
import { evaluateHeirloomPushes } from '../gear/index.ts';
import { translate, negotiateLocale, SUPPORTED_LOCALES, CATALOG } from './index.ts';
import { logError } from './index.ts';
import { ogCardResolvers } from './og-graphql.ts';
import { platformAdminResolvers } from './admin-graphql.ts';
import { getGuildAvatarMeta, avatarPath } from '../guilds/index.ts';
import { getSettingValue, setSettingValue, listSettingsByKey } from '../guilds/index.ts';
import { getUsernameRow } from '../identity/index.ts';
import { listGuildMembers, getGuildMember } from '../identity/index.ts';
import { getBossById, listBossesByDungeon, listSchoolsFull, listSchoolsNameSlug, getSchoolNameBySlug, listSchoolBis, getSchoolBisJsonBySchool, listSchoolRotations, listSlotAffixByBuild, listAffixMax, listAffixMaxValues } from '../dex/index.ts';
import { getDungeonByName, getDungeonNameSizeById, listDungeonsDex, getLatestDungeonVersion } from '../dex/index.ts';
import {
  getTenantRow, getTenantSlug, listTenantSlugs, listTenantsDirectory, insertTenant,
} from '../guilds/index.ts';
import { getEventRow, getEventTenant, getEventTenantCreator, listEventsByTenantType, insertEvent, updateEventFields, setEventStatus, deleteEventCascade } from '../groupings/index.ts';
import { fmtCarClockText } from '../groupings/index.ts';
import {
  listSignupSeats, listSignupSeatsBasic, listSignupNamesStamps, getSignupCapacityStats,
  insertSignups, deleteSignupById, deleteSignupByEventUid, deleteSignupsByEvent,
  updateSignupWeaponRoleByUid,
} from '../groupings/index.ts';
import {
  listGearItems, insertGearItem, updateGearItemRow, deleteGearItemRow,
  listGearBuilds, insertGearBuild, deleteGearBuildRow,
} from '../gear/index.ts';
import {
  GP_SLOTS, GP_GEAR_SLOTS, GP_AFFIX, GP_BUILDS, GP_SLOTS_BIG, GP_SLOTS_SMALL,
  GP_BASE_FIELDS, GP_BASE_PRESET, GP_BASE_FIELD_LABELS, GP_XINFA, GP_TALENT_ROWS,
  GP_BUILD_DINGYIN, GP_DINGYIN_LEFT, GP_DINGYIN_RIGHT_MAX, GP_BOW_JUE_VALUES,
  GP_BOW_RECOMMEND, GP_PASTE_NAME_TO_KEY, GP_NAME_TO_CLASS, GP_CLASS_LABEL,
  GP_SLOT_ALIAS, GP_OCR_EXTRA_ALIAS, GP_LEGACY_KEY, GP_SCHOOL_TAG_LIST,
  GP_DEMO_KIT, GP_DIM_ROWS, GP_QUICK_BAR_NAMES, GP_BUILD_SECT, GP_WUXUE_NAMES,
  gpTalentText, gpClassOf, gpSanitizeGearData, gpPlan, gpAutoCombine,
  gpParsePaste, gpQuickCalc,
} from '../gear/index.ts';
import {
  enDungeonName, enBossName, enSectName, enBuildSchool, enAffixName,
  enAffixSys, enMartialArtName, enClassLabel, enGearSetName,
} from '../dex/index.ts';
import {
  ShellBase, AsyncControllerShell, defineTextGens, loadMyLocalePref, errText, assertTenant,
  getTenantSetting, setTenantSetting, isDevRequest, getServersForUser,
  serverCanManage, getGuildAccess, publishGroupingEvent, requireWrite,
  sha256hexLocal, rateLimitGql as rateLimit, getClientIp, s, roleOf, newUid,
  TAB_TO_TYPE, TYPE_TO_ENUM, GUILD_TABS, getGameVersion, getCurrentVersionCode,
  PayloadBase, GroupingPayloadShell, DeletePayloadShell,
  CreateGuildPayloadShell, UpdateLocalePayloadShell, uFail, gFail, sFail, dFail, cFail,
} from './graphql-base.ts';

export class BlockShell extends ShellBase {
  __typename: any;
  _children: any;
  _action: any;
  constructor(ctx: Context, typename: any, data: any){
    super(ctx, data);
    this.__typename = typename;
    this._children = (data && data.children) || [];
    this._action = (data && data.action) || null;
  }
  genChildren(){ return this._children; }
  genAction(){ return this._action; }
}

export class SectionBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'SectionBlock', data); }
  genTitle(){ return this.data.titleRef ? this.t(...(this.data.titleRef as [string, any?])) : (this.data.title ?? null); }
}
export class SectionHeaderBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'SectionHeaderBlock', data); }
  genText(){ return this.data.textRef ? this.t(...(this.data.textRef as [string, any?])) : this.data.text; }
}
export class TextBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'TextBlock', data); }
  genText(){
    if (this.data.textRef) return this.t(...(this.data.textRef as [string, any?]));
    if (this.data.variant === 'meta') {
      const parts = [];
      if (this.data.epoch != null) parts.push(fmtStartsAt(this.data.epoch, this.locale, this.ctx.tz));
      parts.push(this.t('groupingDetail_people', { occupied: this.data.occupied, max: this.data.max }));
      return parts.join(' · ');
    }
    return this.data.text;
  }
  genVariant(){ return this.data.variant || 'body'; }
}
export class BannerBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'BannerBlock', data); }
  genText(){ return this.data.text; }
}
export class ChipRowBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'ChipRowBlock', data); }
  genChips(){
    const chips: any[] = [this.t('groupingType_' + (TYPE_SHORT_KEY[this.data.evType] || 'shortActivity'))];
    if (this.data.dungeonName) chips.push(enDungeonName(this.locale, this.data.dungeonName as any));
    chips.push(this.data.status === 'open' ? this.t('groupingDetail_statusOpen')
      : this.data.status === 'completed' ? this.t('appBlocks_completedStatus')
      : this.t('appBlocks_closedStatus'));
    return chips;
  }
}
export class GroupingCardBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'GroupingCardBlock', data); }
  get g() { return this.data.g; }
  genGroupingId(){ return this.g.genId(); }
  genTitle(){ return this.g.genTitle(); }
  genBadgeText(){ return this.t('groupingType_' + (TYPE_SHORT_KEY[this.g.ev.type] || 'shortActivity')); }
  genTimeText(){
    // One time representation per row: the viewer's local clock,
    // no zone label (ruling 2026-12-26). The day header above the
    // card carries the date, so the row does not repeat it.
    const ts = startsAtEpoch(this.g.ev);
    return ts != null ? fmtCarClockText(ts, this.ctx.tz) : '';
  }
  genDungeonName(){ return enDungeonName(this.locale, this.g.ev.dungeon || null); }
  genPeopleText(){ return this.t('groupingList_people', { occupied: this.data.occupied, max: this.g.ev.max_slots }); }
  genStatusText(){
    // Open is the default state of a listed car: no pill. Only a
    // non-open status is worth printing on the row.
    return this.g.ev.status === 'open' ? ''
      : this.g.ev.status === 'completed' ? this.t('appBlocks_completedStatus')
      : this.t('appBlocks_closedStatus');
  }
  // Inline card signup/cancel (mobile sync of the web card):
  // verdicts reuse the grouping shell's join/leave composition,
  // so presence here means exactly what it means on web.
  async genJoinAction(){
    const a = await this.g.genJoinAction();
    return a ? new JoinActionShell(this.ctx, {
      groupingId: String(this.g.ev.id), seatIndex: a.seatIndex, defaultWeapon: a.defaultWeapon,
    }) : null;
  }
  async genProxyAction(){
    const a = await this.g.genProxyAction();
    return a ? new ProxyJoinActionShell(this.ctx, {
      groupingId: String(this.g.ev.id), seatIndex: a.seatIndex,
    }) : null;
  }
  async genLeaveAction(){
    const a = await this.g.genLeaveAction();
    return a ? new LeaveActionShell(this.ctx, {
      groupingId: String(this.g.ev.id), uid: a.uid, nickname: a.nickname,
    }) : null;
  }
  genOccupiedCount(){ return this.data.occupied; }
  genMaxSlots(){ return this.g.ev.max_slots; }
  // Leaf copy in-tree (Phase 1): same catalog entries the list page
  // shell served through the old pageText side channel.
  genSealText(){ return this.t('groupingList_seal'); }
  // B-card structure (UI unify): the web card's time block,
  // leader meta, avatar stack and seats-left, composed from the
  // same grouping-shell sources the web list query reads, so
  // both clients print identical values for the same car.
  genWeekdayText(){ return this.g.genStartWeekdayText(); }
  genClockText(){ return this.g.genStartClockText(); }
  genDateText(){ return this.g.genStartDateText(); }
  genUndatedText(){ return this.t('groupingList_undatedGroup'); }
  async genLeaderText(){
    const name = await this.g.genCreatorName();
    return name ? `${this.t('seat_leader')} ${name}` : null;
  }
  async genSeatedNicknames(){
    const members = await this.g.genSeatedMembers();
    return members.map((m: any) => m.nickname);
  }
  genSeatsLeftText(){
    const left = (this.g.ev.max_slots || 0) - this.data.occupied;
    return this.g.ev.status === 'open' && left > 0
      ? this.t('groupingList_seatsLeft', { n: left })
      : '';
  }
  genJoinLabel(){ return this.t('groupingList_join'); }
  genProxyLabel(){ return this.t('seat_proxyTab'); }
  genLeaveLabel(){ return this.t('seat_leaveConfirmTitle'); }
  genFullLabel(){ return this.t('groupingDetail_fullHint'); }
}
export class SeatEntryShell extends ShellBase {
  // data: { row|null, index, ev, access } — actions are generated per viewer here
  genIndex(){ return this.data.index; }
  genOccupied(){ return !!this.data.row; }
  genNickname(){ return this.data.row ? this.data.row.nickname : null; }
  genWeapon(){ return this.data.row ? enSectName(this.locale, this.data.row.weapon) : null; }
  genRole(){
    const r = this.data.row;
    if (!r) return null;
    return r.role === '奶' || r.role === '治疗' ? this.t('seat_roleHealer') : this.t('seat_roleDps');
  }
  genHealer(){ return !!this.data.row && this.data.row.weapon === HEALER_SECT; }
  genIsLeader(){
    const { row, creatorDiscordId } = this.data;
    return !!row && !!row.discord_id && !!creatorDiscordId
      && String(row.discord_id) === String(creatorDiscordId);
  }
  genAction(){
    return this.memo('action', async () => {
      const { row, ev, access } = this.data;
      const user = this.ctx.user;
      if (row) {
        if (user && row.discord_id && String(row.discord_id) === String(user.discordId)) {
          return new LeaveActionShell(this.ctx, { groupingId: String(ev.id), uid: row.uid, nickname: row.nickname });
        }
        return null;
      }
      if (access && access.canWrite && ev.status === 'open') {
        // One-click default sect, same source as the web join
        // action; memoized per tenant+viewer across seat entries.
        const discordId = String(user?.discordId || '');
        const defaultWeapon = discordId
          ? await this.ctxMemo(`lastUsedWeapon:${ev.tenant}:${discordId}`, () =>
            getLastUsedWeapon(this.db, Number(ev.tenant), discordId).catch(() => null))
          : null;
        return new JoinActionShell(this.ctx, {
          groupingId: String(ev.id), seatIndex: this.data.index, defaultWeapon,
        });
      }
      return null;
    });
  }
}
export class SeatGridBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'SeatGridBlock', data); }
  genSeats(){ return this.data.entries; }
  // Leaf copy in-tree (Phase 1): same catalog entries the detail
  // page shell served through the old pageText side channel.
  genEmptyJoinLabel(){ return this.t('seat_emptyJoin'); }
  genEmptyLabel(){ return this.t('seat_empty'); }
  genEmptyInviteTemplate(){ return this.t('seat_emptyInvite'); }
  genLeaderLabel(){ return this.t('seat_leader'); }
}
export class ActionButtonBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'ActionButtonBlock', data); }
  genLabel(){
    // Chrome composition passes an already-localized label (from the
    // action object that gated the entry); content trees pass a
    // catalog ref. Either way the copy is server-composed.
    return this.data.label ?? this.t(...(this.data.labelRef as [string, any?]));
  }
  genStyle(){ return this.data.style; }
}
export class EmptyStateBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'EmptyStateBlock', data); }
  genText(){ return this.t(...(this.data.textRef as [string, any?])); }
}
export class SpacerBlockShell extends BlockShell {
  constructor(ctx: Context, data: any){ super(ctx, 'SpacerBlock', data); }
  genSize(){ return this.data.size; }
}
export class FallbackBlockShell extends BlockShell {
  constructor(ctx: Context){ super(ctx, 'FallbackBlock', {}); }
  genText(){ return this.t('appBlocks_unknownBlock'); }
}

/* Vocabulary v5 generic block shells (mobile rewrite Phase 0).
 * Data carries already-localized copy or catalog refs exactly like
 * the v1-v4 shells; layout fields are semantic tier tokens only. */
export class CardBlockShell extends BlockShell {
  constructor(ctx: Context, data: { title?: string | null; variant?: string; children?: BlockShell[] }){
    super(ctx, 'CardBlock', data);
  }
  genTitle(){ return this.data.title ?? null; }
  genVariant(){ return this.data.variant || 'default'; }
}
export class RowBlockShell extends BlockShell {
  constructor(ctx: Context, data: { align?: string; gap?: string; children?: BlockShell[] }){
    super(ctx, 'RowBlock', data);
  }
  genAlign(){ return this.data.align || 'center'; }
  genGap(){ return this.data.gap || 'md'; }
}
export class ColumnBlockShell extends BlockShell {
  constructor(ctx: Context, data: { gap?: string; children?: BlockShell[] }){
    super(ctx, 'ColumnBlock', data);
  }
  genGap(){ return this.data.gap || 'md'; }
}
export class DividerBlockShell extends BlockShell {
  constructor(ctx: Context){ super(ctx, 'DividerBlock', {}); }
}
export class KeyValueBlockShell extends BlockShell {
  constructor(ctx: Context, data: { label: string; value: string }){
    super(ctx, 'KeyValueBlock', data);
  }
  genLabel(){ return this.data.label; }
  genValue(){ return this.data.value; }
}
export class ImageBlockShell extends BlockShell {
  constructor(ctx: Context, data: { url: string; alt?: string | null; aspect?: string }){
    super(ctx, 'ImageBlock', data);
  }
  genUrl(){ return this.data.url; }
  genAlt(){ return this.data.alt ?? null; }
  genAspect(){ return this.data.aspect || 'wide'; }
}
export class AvatarBlockShell extends BlockShell {
  constructor(ctx: Context, data: { url?: string | null; name: string; size?: string }){
    super(ctx, 'AvatarBlock', data);
  }
  genUrl(){ return this.data.url ?? null; }
  genName(){ return this.data.name; }
  genSize(){ return this.data.size || 'md'; }
}
export class ListRowBlockShell extends BlockShell {
  constructor(ctx: Context, data: {
    title: string; subtitle?: string | null; value?: string | null;
    action?: AsyncControllerShell | null;
  }){
    super(ctx, 'ListRowBlock', data);
  }
  genTitle(){ return this.data.title; }
  genSubtitle(){ return this.data.subtitle ?? null; }
  genValue(){ return this.data.value ?? null; }
}

/* Vocabulary v8 overflow menu shell: trigger label is server copy,
 * children are the collapsed secondary action buttons. */
export class MenuBlockShell extends BlockShell {
  constructor(ctx: Context, data: { label: string; children?: BlockShell[] }){
    super(ctx, 'MenuBlock', data);
  }
  genLabel(){ return this.data.label; }
}

/* Vocabulary v6 form shells (mobile rewrite Phase 1). Field data
 * carries already-localized copy; visibility is a declared rule the
 * client form engine evaluates against current values. */
export interface FormFieldData {
  fieldKey: string;
  label: string;
  visibleWhenField?: string | null;
  visibleWhenValues?: string[];
}
export class FormFieldShell extends BlockShell {
  genFieldKey(){ return this.data.fieldKey; }
  genLabel(){ return this.data.label; }
  genVisibleWhenField(){ return this.data.visibleWhenField ?? null; }
  genVisibleWhenValues(){ return this.data.visibleWhenValues ?? []; }
}
export class FormBlockShell extends BlockShell {
  constructor(ctx: Context, data: {
    formId: string; title?: string | null;
    submitLabel: string; cancelLabel: string; children?: BlockShell[];
  }){ super(ctx, 'FormBlock', data); }
  genFormId(){ return this.data.formId; }
  genTitle(){ return this.data.title ?? null; }
  genSubmitLabel(){ return this.data.submitLabel; }
  genCancelLabel(){ return this.data.cancelLabel; }
}
export class TextInputBlockShell extends FormFieldShell {
  constructor(ctx: Context, data: FormFieldData & {
    placeholder?: string | null; initialValue?: string | null;
    required?: boolean; requiredMessage?: string | null;
  }){ super(ctx, 'TextInputBlock', data); }
  genPlaceholder(){ return this.data.placeholder ?? null; }
  genInitialValue(){ return this.data.initialValue ?? null; }
  genRequired(){ return !!this.data.required; }
  genRequiredMessage(){ return this.data.requiredMessage ?? null; }
}
export class SegmentedBlockShell extends FormFieldShell {
  constructor(ctx: Context, data: FormFieldData & {
    options: { value: string; label: string }[]; initialValue?: string | null;
  }){ super(ctx, 'SegmentedBlock', data); }
  genOptions(){ return this.data.options; }
  genInitialValue(){ return this.data.initialValue ?? null; }
}
export class SelectBlockShell extends FormFieldShell {
  constructor(ctx: Context, data: FormFieldData & {
    options: { value: string; label: string }[]; initialValue?: string | null;
    required?: boolean; requiredMessage?: string | null;
  }){ super(ctx, 'SelectBlock', data); }
  genOptions(){ return this.data.options; }
  genInitialValue(){ return this.data.initialValue ?? null; }
  genRequired(){ return !!this.data.required; }
  genRequiredMessage(){ return this.data.requiredMessage ?? null; }
}
export class ToggleBlockShell extends FormFieldShell {
  constructor(ctx: Context, data: FormFieldData & {
    hint?: string | null; initialValue?: boolean;
  }){ super(ctx, 'ToggleBlock', data); }
  genHint(){ return this.data.hint ?? null; }
  genInitialOn(){ return !!this.data.initialValue; }
}
export class WheelPickerBlockShell extends FormFieldShell {
  constructor(ctx: Context, data: FormFieldData & {
    kind: string; initialValue?: string | null;
  }){ super(ctx, 'WheelPickerBlock', data); }
  genKind(){ return this.data.kind; }
  genInitialValue(){ return this.data.initialValue ?? null; }
}

/* ---------- Bloks-lite action shells ---------- */
// Every composed action is an AsyncController (graphql-base.ts): the
// existing grouping actions hang off the framework base unchanged,
// and generic v5 actions below are controllers of the same shape.
export class ActionShell extends AsyncControllerShell {
  constructor(ctx: Context, typename: string, data: Record<string, unknown>){
    super(ctx, typename, data);
  }
}
export class NavigateActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'NavigateAction', data); }
  genSlug(){ return this.data.slug; }
  genGroupingId(){ return this.data.groupingId; }
  genName(){ return this.data.name; }
  genNick(){ return this.data.nick || ''; }
}
export class JoinActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'JoinAction', data); }
  genGroupingId(){ return this.data.groupingId; }
  genSeatIndex(){ return this.data.seatIndex; }
  genDefaultWeapon(){ return this.data.defaultWeapon ?? null; }
}
export class ProxyJoinActionShell extends ActionShell {
  constructor(ctx: Context, data: { groupingId: string; seatIndex: number }){ super(ctx, 'ProxyJoinAction', data); }
  genGroupingId(){ return this.data.groupingId; }
  genSeatIndex(){ return this.data.seatIndex; }
}
export class LeaveActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'LeaveAction', data); }
  genGroupingId(){ return this.data.groupingId; }
  genUid(){ return this.data.uid; }
  genConfirmTitle(){ return this.t('seat_leaveConfirmTitle'); }
  genConfirmMessage(){ return this.t('seat_leaveConfirmMessage', { nickname: this.data.nickname }); }
  genOkLabel(){ return this.t('common_confirm'); }
  genCancelLabel(){ return this.t('common_cancel'); }
}
export class DisbandActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'DisbandAction', data); }
  genGroupingId(){ return this.data.groupingId; }
  genConfirmTitle(){ return this.t('groupingDetail_disbandConfirmTitle'); }
  genConfirmMessage(){ return this.t('groupingDetail_disbandConfirmMessage', { title: this.data.title }); }
  genOkLabel(){ return this.t('common_confirm'); }
  genCancelLabel(){ return this.t('common_cancel'); }
}
export class EditActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'EditAction', data); }
  genGroupingId(){ return this.data.groupingId; }
}
// Complete action (vocab v4): same shape as DisbandAction (confirm text on
// the action object); emitted only for the leader while the team is not completed.
export class CompleteActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'CompleteAction', data); }
  genGroupingId(){ return this.data.groupingId; }
  genConfirmTitle(){ return this.t('groupingDetail_completeConfirmTitle'); }
  genConfirmMessage(){ return this.t('groupingDetail_completeConfirmMessage', { title: this.data.title }); }
  genOkLabel(){ return this.t('common_confirm'); }
  genCancelLabel(){ return this.t('common_cancel'); }
}
// Uncomplete action (vocab v4): undoes completion, no confirmation
// (reversible, low risk); emitted only for the leader once completed.
export class UncompleteActionShell extends ActionShell {
  constructor(ctx: Context, data: any){ super(ctx, 'UncompleteAction', data); }
  genGroupingId(){ return this.data.groupingId; }
}
// Vocabulary v5 generic actions: host behaviors (navigation, dialog
// host, share sheet, clipboard), composed like every other action.
export class NavigateRouteActionShell extends ActionShell {
  constructor(ctx: Context, data: { route: string; slug?: string | null; id?: string | null }){
    super(ctx, 'NavigateRouteAction', data);
  }
  genRoute(){ return this.data.route; }
  genSlug(){ return this.data.slug ?? null; }
  genId(){ return this.data.id ?? null; }
}
export class OpenDialogActionShell extends ActionShell {
  constructor(ctx: Context, data: { dialogId: string; title?: string | null }){
    super(ctx, 'OpenDialogAction', data);
  }
  genDialogId(){ return this.data.dialogId; }
  genTitle(){ return this.data.title ?? null; }
}
export class CloseDialogActionShell extends ActionShell {
  constructor(ctx: Context){ super(ctx, 'CloseDialogAction', {}); }
}
export class ShareActionShell extends ActionShell {
  constructor(ctx: Context, data: { text: string; url?: string | null }){
    super(ctx, 'ShareAction', data);
  }
  genText(){ return this.data.text; }
  genUrl(){ return this.data.url ?? null; }
}
export class CopyTextActionShell extends ActionShell {
  constructor(ctx: Context, data: { text: string }){
    super(ctx, 'CopyTextAction', data);
  }
  genText(){ return this.data.text; }
}
// Vocabulary v6 chrome/form actions (mobile rewrite Phase 1).
export class LocalStateActionShell extends ActionShell {
  constructor(ctx: Context, data: { key: string; value: string }){
    super(ctx, 'LocalStateAction', data);
  }
  genKey(){ return this.data.key; }
  genValue(){ return this.data.value; }
}
export class ShareImageActionShell extends ActionShell {
  constructor(ctx: Context, data: {
    imageUrl: string; linkUrl?: string | null; title?: string | null;
  }){ super(ctx, 'ShareImageAction', data); }
  genImageUrl(){ return this.data.imageUrl; }
  genLinkUrl(){ return this.data.linkUrl ?? null; }
  genTitle(){ return this.data.title ?? null; }
}
export class ApplyTemplateActionShell extends ActionShell {
  constructor(ctx: Context, data: { templateId: string }){
    super(ctx, 'ApplyTemplateAction', data);
  }
  genTemplateId(){ return this.data.templateId; }
}
/* ---------- Page shell: grouping list ----------
 * groupings/currentVersion are data fields (lazy query + memo); the rest
 * are text fields generated by locale from the GROUPING_LIST_TEXT /
 * DETAIL / FORM specs below (list and detail pages share the FORM spec). */

export const LEGAL_SECTION_KEYS = ['s1', 's2', 's3', 's4', 's5', 's6'];
export class LegalSectionShell extends ShellBase {
  genHeading(){ return this.t(this.data.section + '_' + this.data.key + 'h'); }
  genBody(){ return this.t(this.data.section + '_' + this.data.key + 'b'); }
}
export class LegalPageShell extends ShellBase {
  get isTerms() { return this.data.kind === 'TERMS'; }
  genKind(){ return this.data.kind; }
  genTitle(){ return this.t(this.isTerms ? 'legal_termsTitle' : 'legal_privacyTitle'); }
  genUpdatedText(){ return this.t('legal_updatedText'); }
  genBackLabel(){ return this.t('common_backToHub'); }
  genSections(){
    const section = this.isTerms ? 'termsBody' : 'privacyBody';
    return LEGAL_SECTION_KEYS.map((key: any) => new LegalSectionShell(this.ctx, { section, key }));
  }
}



export const platformResolvers = {
  Query: {
    legalPage: (_: any, { kind }: any, ctx: Context) => new LegalPageShell(ctx, { kind }),
    ...ogCardResolvers.Query,
  },
  Mutation: {
    registerPushToken: async (_: any, { token, platform }: any, ctx: Context) => {
      if (!ctx.user) return { ok: false, error: errText(ctx, 'loginRequired'), errorCode: 'loginRequired' };
      const t = String(token || '').trim();
      if (!isValidPushToken(t)) {
        return { ok: false, error: errText(ctx, 'pushTokenInvalid'), errorCode: 'pushTokenInvalid' };
      }
      await savePushToken(ctx.env.DB, ctx.user.userId, t, platform || '');
      return { ok: true, error: null, errorCode: null };
    },

    unregisterPushToken: async (_: any, { token }: any, ctx: Context) => {
      if (!ctx.user) return { ok: false, error: errText(ctx, 'loginRequired'), errorCode: 'loginRequired' };
      await deletePushToken(ctx.env.DB, ctx.user.userId, String(token || '').trim());
      return { ok: true, error: null, errorCode: null };
    },

    // In-app feedback (profile form): identity comes only from the
    // session; the row snapshots the display name so the hub list stays
    // readable after renames. Anti-spam = per-user rolling-24h cap,
    // counted through the repository (durable across isolates, unlike
    // the in-memory REST limiter).
    submitFeedback: async (_: any, { category, text }: any, ctx: Context) => {
      if (!ctx.user) return { ok: false, error: errText(ctx, 'loginRequired'), errorCode: 'loginRequired' };
      const content = String(text || '').trim();
      if (!content) return { ok: false, error: errText(ctx, 'feedbackEmpty'), errorCode: 'feedbackEmpty' };
      if (content.length > FEEDBACK_MAX_CONTENT) {
        return { ok: false, error: errText(ctx, 'feedbackTooLong'), errorCode: 'feedbackTooLong' };
      }
      const cat = String(category || '').toLowerCase();
      const stored = (FEEDBACK_CATEGORIES as readonly string[]).includes(cat) ? cat : 'other';
      const now = Date.now();
      const recent = await countFeedbackSince(ctx.env.DB, ctx.user.userId, now - 24 * 3600 * 1000);
      if (recent >= FEEDBACK_DAILY_LIMIT) {
        return { ok: false, error: errText(ctx, 'feedbackRateLimited'), errorCode: 'feedbackRateLimited' };
      }
      await insertFeedback(ctx.env.DB, {
        userId: ctx.user.userId,
        userName: String(ctx.user.name || ''),
        category: stored,
        content,
        createdAt: now,
      });
      return { ok: true, error: null, errorCode: null };
    },

    // Self-service guild creation: logged in + admin/owner of the bound Discord server
    /* Platform admin (super-admin) surface: mutations re-evaluate
     * the platform-admin gate server-side (admin-graphql.ts). */
    ...platformAdminResolvers.Mutation,
  },
  types: {
    ...ogCardResolvers.types,
    ...platformAdminResolvers.types,
    // Explicit field resolvers for plain-data result types: every field
    // delegates to the same-named property of the computed result object
    // (previously these relied on GraphQL default field resolution).
    PushTokenPayload: { ok: (p: any) => p.ok, error: (p: any) => p.error, errorCode: (p: any) => p.errorCode },
    SubmitFeedbackPayload: { ok: (p: any) => p.ok, error: (p: any) => p.error, errorCode: (p: any) => p.errorCode },
  Block: { __resolveType: (p: any) => p.__typename, children: (p: any) => p.genChildren(), js: (p: any, a: any) => a.module },
  Action: { __resolveType: (p: any) => p.__typename, actionType: (p: any) => p.actionType },
  SectionBlock: { js: (p: any, a: any) => a.module, title: (p: any) => p.genTitle(), children: (p: any) => p.genChildren() },
  SectionHeaderBlock: { js: (p: any, a: any) => a.module, text: (p: any) => p.genText(), children: (p: any) => p.genChildren() },
  TextBlock: { js: (p: any, a: any) => a.module, text: (p: any) => p.genText(), variant: (p: any) => p.genVariant(), children: (p: any) => p.genChildren() },
  BannerBlock: { js: (p: any, a: any) => a.module, text: (p: any) => p.genText(), children: (p: any) => p.genChildren() },
  ChipRowBlock: { js: (p: any, a: any) => a.module, chips: (p: any) => p.genChips(), children: (p: any) => p.genChildren() },
  GroupingCardBlock: { js: (p: any, a: any) => a.module,
    groupingId: (p: any) => p.genGroupingId(), title: (p: any) => p.genTitle(),
    badgeText: (p: any) => p.genBadgeText(), timeText: (p: any) => p.genTimeText(),
    dungeonName: (p: any) => p.genDungeonName(), peopleText: (p: any) => p.genPeopleText(),
    statusText: (p: any) => p.genStatusText(), action: (p: any) => p.genAction(),
    joinAction: (p: GroupingCardBlockShell) => p.genJoinAction(), leaveAction: (p: GroupingCardBlockShell) => p.genLeaveAction(),
    proxyAction: (p: GroupingCardBlockShell) => p.genProxyAction(),
    occupiedCount: (p: GroupingCardBlockShell) => p.genOccupiedCount(), maxSlots: (p: GroupingCardBlockShell) => p.genMaxSlots(),
    sealText: (p: GroupingCardBlockShell) => p.genSealText(), joinLabel: (p: GroupingCardBlockShell) => p.genJoinLabel(),
    proxyLabel: (p: GroupingCardBlockShell) => p.genProxyLabel(), leaveLabel: (p: GroupingCardBlockShell) => p.genLeaveLabel(),
    fullLabel: (p: GroupingCardBlockShell) => p.genFullLabel(),
    weekdayText: (p: GroupingCardBlockShell) => p.genWeekdayText(), clockText: (p: GroupingCardBlockShell) => p.genClockText(),
    dateText: (p: GroupingCardBlockShell) => p.genDateText(), undatedText: (p: GroupingCardBlockShell) => p.genUndatedText(),
    leaderText: (p: GroupingCardBlockShell) => p.genLeaderText(),
    seatedNicknames: (p: GroupingCardBlockShell) => p.genSeatedNicknames(),
    seatsLeftText: (p: GroupingCardBlockShell) => p.genSeatsLeftText(),
    children: (p: any) => p.genChildren(),
  },
  SeatGridBlock: { js: (p: any, a: any) => a.module, seats: (p: any) => p.genSeats(),
    emptyJoinLabel: (p: SeatGridBlockShell) => p.genEmptyJoinLabel(), emptyLabel: (p: SeatGridBlockShell) => p.genEmptyLabel(),
    emptyInviteTemplate: (p: SeatGridBlockShell) => p.genEmptyInviteTemplate(), leaderLabel: (p: SeatGridBlockShell) => p.genLeaderLabel(),
    children: (p: any) => p.genChildren() },
  SeatEntry: {
    index: (p: any) => p.genIndex(), occupied: (p: any) => p.genOccupied(),
    nickname: (p: any) => p.genNickname(), weapon: (p: any) => p.genWeapon(),
    role: (p: any) => p.genRole(), healer: (p: any) => p.genHealer(),
    isLeader: (p: any) => p.genIsLeader(),
    action: (p: any) => p.genAction(),
  },
  ActionButtonBlock: { js: (p: any, a: any) => a.module,
    label: (p: any) => p.genLabel(), style: (p: any) => p.genStyle(),
    action: (p: any) => p.genAction(), children: (p: any) => p.genChildren(),
  },
  EmptyStateBlock: { js: (p: any, a: any) => a.module, text: (p: any) => p.genText(), children: (p: any) => p.genChildren() },
  SpacerBlock: { js: (p: any, a: any) => a.module, size: (p: any) => p.genSize(), children: (p: any) => p.genChildren() },
  FallbackBlock: { js: (p: any, a: any) => a.module, text: (p: any) => p.genText(), children: (p: any) => p.genChildren() },
  CardBlock: { js: (p: CardBlockShell, a: { module: string }) => a.module,
    title: (p: CardBlockShell) => p.genTitle(), variant: (p: CardBlockShell) => p.genVariant(),
    children: (p: CardBlockShell) => p.genChildren() },
  RowBlock: { js: (p: RowBlockShell, a: { module: string }) => a.module,
    align: (p: RowBlockShell) => p.genAlign(), gap: (p: RowBlockShell) => p.genGap(),
    children: (p: RowBlockShell) => p.genChildren() },
  ColumnBlock: { js: (p: ColumnBlockShell, a: { module: string }) => a.module,
    gap: (p: ColumnBlockShell) => p.genGap(), children: (p: ColumnBlockShell) => p.genChildren() },
  DividerBlock: { js: (p: DividerBlockShell, a: { module: string }) => a.module,
    children: (p: DividerBlockShell) => p.genChildren() },
  KeyValueBlock: { js: (p: KeyValueBlockShell, a: { module: string }) => a.module,
    label: (p: KeyValueBlockShell) => p.genLabel(), value: (p: KeyValueBlockShell) => p.genValue(),
    children: (p: KeyValueBlockShell) => p.genChildren() },
  ImageBlock: { js: (p: ImageBlockShell, a: { module: string }) => a.module,
    url: (p: ImageBlockShell) => p.genUrl(), alt: (p: ImageBlockShell) => p.genAlt(),
    aspect: (p: ImageBlockShell) => p.genAspect(), children: (p: ImageBlockShell) => p.genChildren() },
  AvatarBlock: { js: (p: AvatarBlockShell, a: { module: string }) => a.module,
    url: (p: AvatarBlockShell) => p.genUrl(), name: (p: AvatarBlockShell) => p.genName(),
    size: (p: AvatarBlockShell) => p.genSize(), children: (p: AvatarBlockShell) => p.genChildren() },
  ListRowBlock: { js: (p: ListRowBlockShell, a: { module: string }) => a.module,
    title: (p: ListRowBlockShell) => p.genTitle(), subtitle: (p: ListRowBlockShell) => p.genSubtitle(),
    value: (p: ListRowBlockShell) => p.genValue(), action: (p: ListRowBlockShell) => p.genAction(),
    children: (p: ListRowBlockShell) => p.genChildren() },
  MenuBlock: { js: (p: MenuBlockShell, a: { module: string }) => a.module,
    label: (p: MenuBlockShell) => p.genLabel(),
    children: (p: MenuBlockShell) => p.genChildren() },
  FormOption: {
    value: (p: { value: string }) => p.value, label: (p: { label: string }) => p.label,
  },
  FormBlock: { js: (p: FormBlockShell, a: { module: string }) => a.module,
    formId: (p: FormBlockShell) => p.genFormId(), title: (p: FormBlockShell) => p.genTitle(),
    submitLabel: (p: FormBlockShell) => p.genSubmitLabel(), cancelLabel: (p: FormBlockShell) => p.genCancelLabel(),
    children: (p: FormBlockShell) => p.genChildren() },
  TextInputBlock: { js: (p: TextInputBlockShell, a: { module: string }) => a.module,
    fieldKey: (p: TextInputBlockShell) => p.genFieldKey(), label: (p: TextInputBlockShell) => p.genLabel(),
    placeholder: (p: TextInputBlockShell) => p.genPlaceholder(), initialValue: (p: TextInputBlockShell) => p.genInitialValue(),
    required: (p: TextInputBlockShell) => p.genRequired(), requiredMessage: (p: TextInputBlockShell) => p.genRequiredMessage(),
    visibleWhenField: (p: TextInputBlockShell) => p.genVisibleWhenField(),
    visibleWhenValues: (p: TextInputBlockShell) => p.genVisibleWhenValues(),
    children: (p: TextInputBlockShell) => p.genChildren() },
  SegmentedBlock: { js: (p: SegmentedBlockShell, a: { module: string }) => a.module,
    fieldKey: (p: SegmentedBlockShell) => p.genFieldKey(), label: (p: SegmentedBlockShell) => p.genLabel(),
    options: (p: SegmentedBlockShell) => p.genOptions(), initialValue: (p: SegmentedBlockShell) => p.genInitialValue(),
    visibleWhenField: (p: SegmentedBlockShell) => p.genVisibleWhenField(),
    visibleWhenValues: (p: SegmentedBlockShell) => p.genVisibleWhenValues(),
    children: (p: SegmentedBlockShell) => p.genChildren() },
  SelectBlock: { js: (p: SelectBlockShell, a: { module: string }) => a.module,
    fieldKey: (p: SelectBlockShell) => p.genFieldKey(), label: (p: SelectBlockShell) => p.genLabel(),
    options: (p: SelectBlockShell) => p.genOptions(), initialValue: (p: SelectBlockShell) => p.genInitialValue(),
    required: (p: SelectBlockShell) => p.genRequired(), requiredMessage: (p: SelectBlockShell) => p.genRequiredMessage(),
    visibleWhenField: (p: SelectBlockShell) => p.genVisibleWhenField(),
    visibleWhenValues: (p: SelectBlockShell) => p.genVisibleWhenValues(),
    children: (p: SelectBlockShell) => p.genChildren() },
  ToggleBlock: { js: (p: ToggleBlockShell, a: { module: string }) => a.module,
    fieldKey: (p: ToggleBlockShell) => p.genFieldKey(), label: (p: ToggleBlockShell) => p.genLabel(),
    hint: (p: ToggleBlockShell) => p.genHint(), initialOn: (p: ToggleBlockShell) => p.genInitialOn(),
    visibleWhenField: (p: ToggleBlockShell) => p.genVisibleWhenField(),
    visibleWhenValues: (p: ToggleBlockShell) => p.genVisibleWhenValues(),
    children: (p: ToggleBlockShell) => p.genChildren() },
  WheelPickerBlock: { js: (p: WheelPickerBlockShell, a: { module: string }) => a.module,
    fieldKey: (p: WheelPickerBlockShell) => p.genFieldKey(), label: (p: WheelPickerBlockShell) => p.genLabel(),
    kind: (p: WheelPickerBlockShell) => p.genKind(), initialValue: (p: WheelPickerBlockShell) => p.genInitialValue(),
    visibleWhenField: (p: WheelPickerBlockShell) => p.genVisibleWhenField(),
    visibleWhenValues: (p: WheelPickerBlockShell) => p.genVisibleWhenValues(),
    children: (p: WheelPickerBlockShell) => p.genChildren() },
  NavigateAction: {
    actionType: (p: any) => p.genActionType(), slug: (p: any) => p.genSlug(),
    groupingId: (p: any) => p.genGroupingId(), name: (p: any) => p.genName(),
    nick: (p: any) => p.genNick(),
  },
  JoinAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
    seatIndex: (p: any) => p.genSeatIndex(), defaultWeapon: (p: JoinActionShell) => p.genDefaultWeapon(),
  },
  ProxyJoinAction: {
    actionType: (p: ProxyJoinActionShell) => p.genActionType(),
    groupingId: (p: ProxyJoinActionShell) => p.genGroupingId(),
    seatIndex: (p: ProxyJoinActionShell) => p.genSeatIndex(),
  },
  LeaveAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
    uid: (p: any) => p.genUid(), confirmTitle: (p: any) => p.genConfirmTitle(),
    confirmMessage: (p: any) => p.genConfirmMessage(), okLabel: (p: any) => p.genOkLabel(),
    cancelLabel: (p: any) => p.genCancelLabel(),
  },
  DisbandAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
    confirmTitle: (p: any) => p.genConfirmTitle(), confirmMessage: (p: any) => p.genConfirmMessage(),
    okLabel: (p: any) => p.genOkLabel(), cancelLabel: (p: any) => p.genCancelLabel(),
  },
  EditAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
  },
  CompleteAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
    confirmTitle: (p: any) => p.genConfirmTitle(), confirmMessage: (p: any) => p.genConfirmMessage(),
    okLabel: (p: any) => p.genOkLabel(), cancelLabel: (p: any) => p.genCancelLabel(),
  },
  UncompleteAction: {
    actionType: (p: any) => p.genActionType(), groupingId: (p: any) => p.genGroupingId(),
  },
  NavigateRouteAction: {
    actionType: (p: NavigateRouteActionShell) => p.genActionType(),
    route: (p: NavigateRouteActionShell) => p.genRoute(),
    slug: (p: NavigateRouteActionShell) => p.genSlug(),
    id: (p: NavigateRouteActionShell) => p.genId(),
  },
  OpenDialogAction: {
    actionType: (p: OpenDialogActionShell) => p.genActionType(),
    dialogId: (p: OpenDialogActionShell) => p.genDialogId(),
    title: (p: OpenDialogActionShell) => p.genTitle(),
  },
  CloseDialogAction: {
    actionType: (p: CloseDialogActionShell) => p.genActionType(),
  },
  ShareAction: {
    actionType: (p: ShareActionShell) => p.genActionType(),
    text: (p: ShareActionShell) => p.genText(),
    url: (p: ShareActionShell) => p.genUrl(),
  },
  CopyTextAction: {
    actionType: (p: CopyTextActionShell) => p.genActionType(),
    text: (p: CopyTextActionShell) => p.genText(),
  },
  LocalStateAction: {
    actionType: (p: LocalStateActionShell) => p.genActionType(),
    key: (p: LocalStateActionShell) => p.genKey(),
    value: (p: LocalStateActionShell) => p.genValue(),
  },
  ShareImageAction: {
    actionType: (p: ShareImageActionShell) => p.genActionType(),
    imageUrl: (p: ShareImageActionShell) => p.genImageUrl(),
    linkUrl: (p: ShareImageActionShell) => p.genLinkUrl(),
    title: (p: ShareImageActionShell) => p.genTitle(),
  },
  ApplyTemplateAction: {
    actionType: (p: ApplyTemplateActionShell) => p.genActionType(),
    templateId: (p: ApplyTemplateActionShell) => p.genTemplateId(),
  },
  LegalPage: {
    kind: (p: any) => p.genKind(),
    title: (p: any) => p.genTitle(),
    updatedText: (p: any) => p.genUpdatedText(),
    backLabel: (p: any) => p.genBackLabel(),
    sections: (p: any) => p.genSections(),
  },
  LegalSection: {
    heading: (p: any) => p.genHeading(),
    body: (p: any) => p.genBody(),
  },
  },
};
