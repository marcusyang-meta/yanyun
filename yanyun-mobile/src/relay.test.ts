import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOperationDescriptor, fetchQuery, getRequest } from 'relay-runtime';
import { relayEnvironment } from './relay';
import { GroupingDetailBlocksQuery, GroupingListBlocksQuery, ListPageTextQuery } from './documents';
import type { documentsGroupingDetailBlocksQuery } from './__generated__/documentsGroupingDetailBlocksQuery.graphql';
import type { documentsGroupingListBlocksQuery } from './__generated__/documentsGroupingListBlocksQuery.graphql';

// Regression test for the 2026-10-28 production crash: re-entering a
// grouping tab (ACTIVITY / TALENT / RACE / TOWER) whose block tree was
// already in the Relay store crashed into the AsyncBoundary error state
// ("Minified exception occurred..." in production builds). Root cause:
// src/relay.ts passed operationLoader only to the Environment, not to
// the hand-built Store, so store.check() -- which fetchQuery runs on the
// store-or-network path before serving cached data -- walked the blocks'
// @module selections with a null loader and DataChecker threw
// "Expected an operationLoader to be configured when using `@module`."
// Cold entries never crashed (no cached data -> check() reports missing
// before reaching the @module selections), which is why only warm
// re-entry (tab switch back, live refresh, foreground resync) hit it.
//
// The payload below is a real RACE-tab response captured from the
// backend (banner + day header + two grouping cards, each carrying its
// @module operation/component references exactly as served).

const VARIABLES = { slug: 'rigtest', tab: 'RACE', weekOffset: 0, blocksVersion: 4 } as const;

const RACE_BLOCKS_PAYLOAD = {
  data: {
    viewer: {
      guild: {
        groupings: {
          chromeBlocks: [],
          blocks: [
        {
          __typename: 'BannerBlock',
          __isBlock: 'BannerBlock',
          text: '本周六晚八点百业竞速夜',
          __module_operation_fragments_BlockNode1Match: 'fragments_BannerBlock$normalization.graphql',
          __module_component_fragments_BlockNode1Match: 'BannerBlock',
        },
        {
          __typename: 'SectionHeaderBlock',
          __isBlock: 'SectionHeaderBlock',
          text: '10月27日 周二',
          __module_operation_fragments_BlockNode1Match: 'fragments_SectionHeaderBlock$normalization.graphql',
          __module_component_fragments_BlockNode1Match: 'SectionHeaderBlock',
        },
        {
          __typename: 'GroupingCardBlock',
          __isBlock: 'GroupingCardBlock',
          groupingId: '8',
          cardTitle: 'Past race yesterday',
          badgeText: '竞速',
          timeText: '10/27周二 20:00',
          dungeonName: 'RigDungeon',
          peopleText: '0/20 人',
          statusText: '报名中',
          occupiedCount: 0,
          maxSlots: 20,
          weekdayText: '周二',
          clockText: '20:00',
          dateText: '10月27日',
          undatedText: '未定时间',
          leaderText: '车头 RigLeader',
          seatedNicknames: [],
          seatsLeftText: '还差 20 人',
          joinLabel: '报名',
          proxyLabel: '代报名',
          leaveLabel: '取消报名',
          fullLabel: '已满员',
          joinAction: null,
          leaveAction: null,
          proxyAction: null,
          action: {
            __typename: 'NavigateAction',
            __isAction: 'NavigateAction',
            slug: 'rigtest',
            groupingId: '8',
            name: 'RigTestGuild',
            nick: '',
          },
          __module_operation_fragments_BlockNode1Match: 'fragments_GroupingCardBlock$normalization.graphql',
          __module_component_fragments_BlockNode1Match: 'GroupingCardBlock',
        },
        {
          __typename: 'GroupingCardBlock',
          __isBlock: 'GroupingCardBlock',
          groupingId: '1',
          cardTitle: 'Race plain',
          badgeText: '竞速',
          timeText: '10/28周三 18:34',
          dungeonName: 'RigDungeon',
          peopleText: '1/5 人',
          statusText: '报名中',
          occupiedCount: 1,
          maxSlots: 5,
          weekdayText: '周二',
          clockText: '20:00',
          dateText: '10月27日',
          undatedText: '未定时间',
          leaderText: '车头 RigLeader',
          seatedNicknames: [],
          seatsLeftText: '还差 20 人',
          joinLabel: '报名',
          proxyLabel: '代报名',
          leaveLabel: '取消报名',
          fullLabel: '已满员',
          joinAction: null,
          leaveAction: null,
          proxyAction: null,
          action: {
            __typename: 'NavigateAction',
            __isAction: 'NavigateAction',
            slug: 'rigtest',
            groupingId: '1',
            name: 'RigTestGuild',
            nick: '',
          },
          __module_operation_fragments_BlockNode1Match: 'fragments_GroupingCardBlock$normalization.graphql',
          __module_component_fragments_BlockNode1Match: 'GroupingCardBlock',
        },
          ],
        },
      },
    },
  },
};

describe('relayEnvironment store wiring', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => RACE_BLOCKS_PAYLOAD,
    })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serves a warm @module block tree on re-check without throwing', async () => {
    // Cold entry: fetch the RACE tab's block tree into the store.
    const cold = await fetchQuery<documentsGroupingListBlocksQuery>(relayEnvironment, GroupingListBlocksQuery, VARIABLES, {
      fetchPolicy: 'network-only',
    }).toPromise();
    expect(cold?.viewer?.guild?.groupings?.blocks).toHaveLength(4);

    // Warm re-entry: store.check() walks the cached @module selections.
    // With the Store missing its operationLoader this throws the
    // DataChecker @module invariant -- the production crash.
    const operation = createOperationDescriptor(getRequest(GroupingListBlocksQuery), VARIABLES);
    let checkResult: ReturnType<typeof relayEnvironment.check> | undefined;
    expect(() => {
      checkResult = relayEnvironment.check(operation);
    }).not.toThrow();
    expect(checkResult?.status).toBe('available');

    // The full store-or-network path (what useLazyLoadQuery runs when a
    // tab is re-entered) resolves from the warm store and returns the
    // grouping cards.
    const warm = await fetchQuery<documentsGroupingListBlocksQuery>(relayEnvironment, GroupingListBlocksQuery, VARIABLES, {
      fetchPolicy: 'store-or-network',
    }).toPromise();
    const blocks = warm?.viewer?.guild?.groupings?.blocks ?? [];
    expect(blocks.map((b) => b.__typename)).toEqual([
      'BannerBlock',
      'SectionHeaderBlock',
      'GroupingCardBlock',
      'GroupingCardBlock',
    ]);
  });

  // The 2026-12-27 OTA incident: the card inline signup sync added
  // fields to the documents (card join/leave actions + counts, list
  // page join/leave/full labels) and the phone would not open after
  // the update. Whatever the device-side failure was, the wire query
  // must carry every field the readers expect -- a stale artifact
  // whose operation text lacks a selected field makes the server
  // omit it and the reader suspends/throws on the missing data.
  // These assertions pin the generated operation texts to the new
  // selections so a documents edit without a relay-compiler run
  // fails here (and the mobile-check drift gate fails the PR).
  it('operation texts carry the card join/leave selections', () => {
    const blocksText = getRequest(GroupingListBlocksQuery).params.text ?? '';
    for (const field of ['joinAction', 'leaveAction', 'proxyAction', 'occupiedCount', 'maxSlots', 'defaultWeapon']) {
      expect(blocksText).toContain(field);
    }
    const listText = getRequest(ListPageTextQuery).params.text ?? '';
    for (const field of ['joinLabel', 'seatProxyTabLabel', 'leaveLabel', 'fullLabel', 'seatWeekDuplicateTitle']) {
      expect(listText).toContain(field);
    }
  });

  it('reads a card tree whose cards carry join and leave actions', async () => {
    // Same tree as the RACE payload, but the cards now carry the
    // inline action objects the server composes for a member who
    // can join one car and is seated in the other.
    const payload = structuredClone(RACE_BLOCKS_PAYLOAD) as typeof RACE_BLOCKS_PAYLOAD;
    const cards = payload.data.viewer.guild.groupings.blocks.filter(
      (b) => b.__typename === 'GroupingCardBlock',
    ) as Record<string, unknown>[];
    cards[0].joinAction = {
      __typename: 'JoinAction',
      __isAction: 'JoinAction',
      groupingId: '8',
      seatIndex: 0,
      defaultWeapon: 'SectName',
    };
    cards[1].leaveAction = {
      __typename: 'LeaveAction',
      __isAction: 'LeaveAction',
      groupingId: '1',
      uid: 'uid-1',
      confirmTitle: 'LeaveTitle',
      confirmMessage: 'LeaveMessage',
      okLabel: 'Ok',
      cancelLabel: 'Cancel',
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => payload })));

    const cold = await fetchQuery<documentsGroupingListBlocksQuery>(
      relayEnvironment, GroupingListBlocksQuery,
      { slug: 'rigtest', tab: 'ACTIVITY', weekOffset: 0, blocksVersion: 4 },
      { fetchPolicy: 'network-only' },
    ).toPromise();
    expect(cold?.viewer?.guild?.groupings?.blocks).toHaveLength(4);

    const operation = createOperationDescriptor(
      getRequest(GroupingListBlocksQuery),
      { slug: 'rigtest', tab: 'ACTIVITY', weekOffset: 0, blocksVersion: 4 },
    );
    expect(relayEnvironment.check(operation).status).toBe('available');
  });

  it('reads only the recap and encounter actions granted by the current car response', async () => {
    const actions = {
      generateLabel: 'Generate', generatingLabel: 'Generating', confirmTitle: 'Confirm',
      confirmMessageTemplate: 'Generate {title}?', toastGenerated: 'Done', toastFailedTemplate: '{error}',
    };
    const deleteAction = {
      deleteLabel: 'Delete', confirmTitle: 'Confirm', confirmMessageTemplate: 'Delete {boss}?',
      toastDeleted: 'Deleted', toastDeleteFailedTemplate: '{error}',
    };
    for (const granted of [true, false]) {
      const grouping = {
        blocks: [], chromeBlocks: [], confirmOkLabel: 'OK', confirmCancelLabel: 'Cancel',
        combatReport: {
          __typename: 'GroupingCombatReportReady', title: 'Reports', encountersTitle: 'Fights', failedHint: null,
          encounters: [{
            id: 'enc9', bossName: 'Boss', startedAtText: 'Today', durationText: '1m', resultText: 'Win',
            teamDpsText: '100', uploaderText: 'Uploader', sourceText: 'Test', deleteAction: granted ? deleteAction : null,
          }],
        },
        recap: { __typename: 'GroupingRecapEmpty', title: 'Recap', body: '', failedHint: null,
          actions: granted ? actions : null },
      };
      vi.stubGlobal('fetch', vi.fn(async () => ({
        json: async () => ({ data: { viewer: { guild: { grouping } } } }),
      })));
      const data = await fetchQuery<documentsGroupingDetailBlocksQuery>(
        relayEnvironment, GroupingDetailBlocksQuery,
        { slug: 'rigtest', id: '9', blocksVersion: 8 }, { fetchPolicy: 'network-only' },
      ).toPromise();
      const report = data?.viewer.guild?.grouping?.combatReport;
      expect(report?.__typename === 'GroupingCombatReportReady' && report.encounters[0].deleteAction)
        .toEqual(granted ? deleteAction : null);
      const recap = data?.viewer.guild?.grouping?.recap;
      expect(recap?.__typename === 'GroupingRecapEmpty' && recap.actions).toEqual(granted ? actions : null);
    }
  });

  // Regression test for the 2026-12-29 detail crash ("Cannot read
  // property 'map' of undefined"): vocabulary v8 added MenuBlock arms
  // to the match fragments, but their split operations were never
  // registered in blocks-core's operationLoader, so normalization
  // silently dropped the menu's label/children and MenuNode2View
  // mapped over undefined. The payload is the v8 detail action row
  // (Row -> share button + Menu -> menu buttons) as served.
  it('normalizes a v8 menu block nested in the action row', async () => {
    const menuButton = (label: string) => ({
      __typename: 'ActionButtonBlock',
      __isBlock: 'ActionButtonBlock',
      label,
      style: 'menu',
      action: {
        __typename: 'OpenDialogAction',
        __isAction: 'OpenDialogAction',
        dialogId: 'grouping-clone',
        title: label,
      },
      __module_operation_fragments_BlockLeafMatch:
        'fragments_ActionButtonBlock$normalization.graphql',
      __module_component_fragments_BlockLeafMatch: 'ActionButtonBlock',
    });
    const payload = {
      data: {
        viewer: {
          guild: {
            grouping: {
              chromeBlocks: [],
              confirmOkLabel: 'OK', confirmCancelLabel: 'Cancel', recap: null, combatReport: null,
              blocks: [
                {
                  __typename: 'RowBlock',
                  __isBlock: 'RowBlock',
                  align: 'center',
                  gap: 'sm',
                  __module_operation_fragments_BlockNode1Match:
                    'fragments_RowNode1$normalization.graphql',
                  __module_component_fragments_BlockNode1Match: 'RowNode1',
                  children: [
                    {
                      __typename: 'MenuBlock',
                      __isBlock: 'MenuBlock',
                      label: 'MoreActions',
                      __module_operation_fragments_BlockNode2Match:
                        'fragments_MenuNode2$normalization.graphql',
                      __module_component_fragments_BlockNode2Match: 'MenuNode2',
                      children: [menuButton('Clone'), menuButton('Merge')],
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => payload })));
    await fetchQuery(
      relayEnvironment, GroupingDetailBlocksQuery,
      { slug: 'rigtest', id: '1', blocksVersion: 8 },
      { fetchPolicy: 'network-only' },
    ).toPromise();
    const records = Object.values(
      (relayEnvironment.getStore().getSource() as any).toJSON(),
    ) as Record<string, any>[];
    const menu = records.find((r) => r.__typename === 'MenuBlock');
    expect(menu?.label).toBe('MoreActions');
    expect(menu?.children?.__refs).toHaveLength(2);
  });
});
