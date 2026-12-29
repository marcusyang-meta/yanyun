/**
 * @generated SignedSource<<868b6aa72dc0be16565c7d82d75ab284>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type MechanicDanger = "CRITICAL" | "HIGH" | "KEY" | "NORMAL" | "%future added value";
export type documentsBossPageQuery$variables = {
  bossId: string;
};
export type documentsBossPageQuery$data = {
  readonly bossPage: {
    readonly boss: {
      readonly dungeon: {
        readonly category: string | null | undefined;
        readonly level: number | null | undefined;
        readonly name: string;
      };
      readonly mechanicTable: {
        readonly coreLine: string | null | undefined;
        readonly rows: ReadonlyArray<{
          readonly dangerLevel: MechanicDanger;
          readonly doText: string;
          readonly noteText: string;
          readonly phase: string;
          readonly seeText: string;
          readonly title: string;
        }>;
        readonly sourceNote: string | null | undefined;
      };
      readonly name: string;
      readonly shouts: ReadonlyArray<{
        readonly copyable: boolean;
        readonly text: string;
      }>;
      readonly talents: ReadonlyArray<{
        readonly code: string;
        readonly description: string;
        readonly verified: boolean;
      }>;
    };
    readonly bossBackLabel: string;
    readonly bossColDangerLabel: string;
    readonly bossColDoLabel: string;
    readonly bossColSeeLabel: string;
    readonly bossCopyFailedText: string;
    readonly bossCopyLabel: string;
    readonly bossCopyManualText: string;
    readonly bossCoreLabel: string;
    readonly bossDangerCriticalLabel: string;
    readonly bossDangerHighLabel: string;
    readonly bossDangerKeyLabel: string;
    readonly bossDangerNormalLabel: string;
    readonly bossNoMechanicsText: string;
    readonly bossNoTalentsText: string;
    readonly bossNotFoundText: string;
    readonly bossNoteLabel: string;
    readonly bossShoutCopiedText: string;
    readonly bossShoutsTitle: string;
    readonly bossSourceNoteLabel: string;
    readonly bossTabMechanicsLabel: string;
    readonly bossTabTalentsLabel: string;
    readonly bossTalentPendingSuffix: string;
    readonly bossTalentTitleTemplate: string;
  };
};
export type documentsBossPageQuery = {
  response: documentsBossPageQuery$data;
  variables: documentsBossPageQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "bossId"
  }
],
v1 = [
  {
    "kind": "Variable",
    "name": "bossId",
    "variableName": "bossId"
  }
],
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossBackLabel",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossNotFoundText",
  "storageKey": null
},
v4 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossTabMechanicsLabel",
  "storageKey": null
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossTabTalentsLabel",
  "storageKey": null
},
v6 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossShoutsTitle",
  "storageKey": null
},
v7 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossCopyLabel",
  "storageKey": null
},
v8 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossShoutCopiedText",
  "storageKey": null
},
v9 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossCopyFailedText",
  "storageKey": null
},
v10 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossCopyManualText",
  "storageKey": null
},
v11 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossNoMechanicsText",
  "storageKey": null
},
v12 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossNoTalentsText",
  "storageKey": null
},
v13 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossTalentTitleTemplate",
  "storageKey": null
},
v14 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossTalentPendingSuffix",
  "storageKey": null
},
v15 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossCoreLabel",
  "storageKey": null
},
v16 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossColSeeLabel",
  "storageKey": null
},
v17 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossColDoLabel",
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossColDangerLabel",
  "storageKey": null
},
v19 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossNoteLabel",
  "storageKey": null
},
v20 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossDangerCriticalLabel",
  "storageKey": null
},
v21 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossDangerHighLabel",
  "storageKey": null
},
v22 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossDangerKeyLabel",
  "storageKey": null
},
v23 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossDangerNormalLabel",
  "storageKey": null
},
v24 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "bossSourceNoteLabel",
  "storageKey": null
},
v25 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "name",
  "storageKey": null
},
v26 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "level",
  "storageKey": null
},
v27 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "category",
  "storageKey": null
},
v28 = {
  "alias": null,
  "args": null,
  "concreteType": "MechanicTable",
  "kind": "LinkedField",
  "name": "mechanicTable",
  "plural": false,
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "coreLine",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "sourceNote",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": "Mechanic",
      "kind": "LinkedField",
      "name": "rows",
      "plural": true,
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "phase",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "title",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "seeText",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "doText",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "noteText",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "dangerLevel",
          "storageKey": null
        }
      ],
      "storageKey": null
    }
  ],
  "storageKey": null
},
v29 = {
  "alias": null,
  "args": null,
  "concreteType": "Talent",
  "kind": "LinkedField",
  "name": "talents",
  "plural": true,
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "code",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "description",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "verified",
      "storageKey": null
    }
  ],
  "storageKey": null
},
v30 = {
  "alias": null,
  "args": null,
  "concreteType": "Shout",
  "kind": "LinkedField",
  "name": "shouts",
  "plural": true,
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "text",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "copyable",
      "storageKey": null
    }
  ],
  "storageKey": null
},
v31 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "id",
  "storageKey": null
};
return {
  "fragment": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsBossPageQuery",
    "selections": [
      {
        "alias": null,
        "args": (v1/*:: as any*/),
        "concreteType": "BossPage",
        "kind": "LinkedField",
        "name": "bossPage",
        "plural": false,
        "selections": [
          (v2/*:: as any*/),
          (v3/*:: as any*/),
          (v4/*:: as any*/),
          (v5/*:: as any*/),
          (v6/*:: as any*/),
          (v7/*:: as any*/),
          (v8/*:: as any*/),
          (v9/*:: as any*/),
          (v10/*:: as any*/),
          (v11/*:: as any*/),
          (v12/*:: as any*/),
          (v13/*:: as any*/),
          (v14/*:: as any*/),
          (v15/*:: as any*/),
          (v16/*:: as any*/),
          (v17/*:: as any*/),
          (v18/*:: as any*/),
          (v19/*:: as any*/),
          (v20/*:: as any*/),
          (v21/*:: as any*/),
          (v22/*:: as any*/),
          (v23/*:: as any*/),
          (v24/*:: as any*/),
          {
            "alias": null,
            "args": null,
            "concreteType": "Boss",
            "kind": "LinkedField",
            "name": "boss",
            "plural": false,
            "selections": [
              (v25/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "concreteType": "Dungeon",
                "kind": "LinkedField",
                "name": "dungeon",
                "plural": false,
                "selections": [
                  (v25/*:: as any*/),
                  (v26/*:: as any*/),
                  (v27/*:: as any*/)
                ],
                "storageKey": null
              },
              (v28/*:: as any*/),
              (v29/*:: as any*/),
              (v30/*:: as any*/)
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ],
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsBossPageQuery",
    "selections": [
      {
        "alias": null,
        "args": (v1/*:: as any*/),
        "concreteType": "BossPage",
        "kind": "LinkedField",
        "name": "bossPage",
        "plural": false,
        "selections": [
          (v2/*:: as any*/),
          (v3/*:: as any*/),
          (v4/*:: as any*/),
          (v5/*:: as any*/),
          (v6/*:: as any*/),
          (v7/*:: as any*/),
          (v8/*:: as any*/),
          (v9/*:: as any*/),
          (v10/*:: as any*/),
          (v11/*:: as any*/),
          (v12/*:: as any*/),
          (v13/*:: as any*/),
          (v14/*:: as any*/),
          (v15/*:: as any*/),
          (v16/*:: as any*/),
          (v17/*:: as any*/),
          (v18/*:: as any*/),
          (v19/*:: as any*/),
          (v20/*:: as any*/),
          (v21/*:: as any*/),
          (v22/*:: as any*/),
          (v23/*:: as any*/),
          (v24/*:: as any*/),
          {
            "alias": null,
            "args": null,
            "concreteType": "Boss",
            "kind": "LinkedField",
            "name": "boss",
            "plural": false,
            "selections": [
              (v25/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "concreteType": "Dungeon",
                "kind": "LinkedField",
                "name": "dungeon",
                "plural": false,
                "selections": [
                  (v25/*:: as any*/),
                  (v26/*:: as any*/),
                  (v27/*:: as any*/),
                  (v31/*:: as any*/)
                ],
                "storageKey": null
              },
              (v28/*:: as any*/),
              (v29/*:: as any*/),
              (v30/*:: as any*/),
              (v31/*:: as any*/)
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ]
  },
  "params": {
    "cacheID": "86d1831a3e171fd03f3e2115586c2dd8",
    "id": null,
    "metadata": {},
    "name": "documentsBossPageQuery",
    "operationKind": "query",
    "text": "query documentsBossPageQuery(\n  $bossId: ID!\n) {\n  bossPage(bossId: $bossId) {\n    bossBackLabel\n    bossNotFoundText\n    bossTabMechanicsLabel\n    bossTabTalentsLabel\n    bossShoutsTitle\n    bossCopyLabel\n    bossShoutCopiedText\n    bossCopyFailedText\n    bossCopyManualText\n    bossNoMechanicsText\n    bossNoTalentsText\n    bossTalentTitleTemplate\n    bossTalentPendingSuffix\n    bossCoreLabel\n    bossColSeeLabel\n    bossColDoLabel\n    bossColDangerLabel\n    bossNoteLabel\n    bossDangerCriticalLabel\n    bossDangerHighLabel\n    bossDangerKeyLabel\n    bossDangerNormalLabel\n    bossSourceNoteLabel\n    boss {\n      name\n      dungeon {\n        name\n        level\n        category\n        id\n      }\n      mechanicTable {\n        coreLine\n        sourceNote\n        rows {\n          phase\n          title\n          seeText\n          doText\n          noteText\n          dangerLevel\n        }\n      }\n      talents {\n        code\n        description\n        verified\n      }\n      shouts {\n        text\n        copyable\n      }\n      id\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "89f9fe527f80a202fe2d53fa5a68eb57";

export default node;
