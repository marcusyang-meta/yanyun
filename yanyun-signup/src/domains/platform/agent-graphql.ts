/* Agent access to the GraphQL endpoint (the yanyun CLI surface,
 * replacing the MCP server removed 2026-12-28).
 *
 * The OAuth grant model is unchanged: a member authorizes a
 * client on the consent page and the client holds an access token
 * (yyag_ prefix) whose scopes are composable atoms on a read base
 * (identity/agent-oauth.ts). What changed is the resource server:
 * instead of a separate MCP endpoint executing pinned documents,
 * the token is presented to POST /graphql directly and this
 * module is the gate at that edge.
 *
 * The gate is an allowlist, fail-closed:
 * - Query roots are limited to the surfaces the CLI reads
 *   (viewer, grouping detail, dex, boss, hub, legal). Sensitive
 *   viewer subfields (platform admin, guild admin, settings,
 *   Discord server list, recruit home, allies) are denied by
 *   field name wherever they appear, fragments included.
 * - Mutations are limited to joinGrouping / leaveGrouping
 *   (signup atom; a forDiscordId in the input additionally needs
 *   the proxy atom), createGrouping (create atom) and the two
 *   calculators (read). Every other mutation is refused before
 *   execution, so a grant can never reach guild management,
 *   billing, account settings or seat edits beyond its atoms.
 * - Subscriptions are refused.
 *
 * Everything past the gate runs through the ordinary GraphQL
 * pipeline with a session-shaped viewer built from the grant, so
 * the member gate, write gate, seat-permission verdict and
 * premium composition apply exactly as they do in the app.
 * Agent writes land in the guild audit (agent.join / agent.leave
 * / agent.proxy / agent.create) — a deliberate asymmetry with
 * manual signups, which are not audited.
 */
import { Kind, parse } from 'graphql';
import type {
  DocumentNode,
  FieldNode,
  FragmentDefinitionNode,
  OperationDefinitionNode,
  SelectionNode,
  ValueNode,
} from 'graphql';
import type { ViewerRef } from './context.ts';
import { negotiateLocale, rateLimitGql } from './graphql-base.ts';
import {
  getAccountRow,
  getDiscordIdByUserId,
  getUserLastTz,
  parseScopes,
  touchAgentTokenUsed,
  verifyAgentAccessToken,
  type AgentTokenRow,
} from '../identity/index.ts';
import { getUserLocalePref, hasCompleteDiscordGrant } from '../identity/auth.ts';
import { getEventRow } from '../groupings/index.ts';
import { recordGuildAudit } from '../guilds/index.ts';

export interface AgentEnv {
  DB: D1Database;
}

export interface AgentViewer {
  grant: AgentTokenRow;
  user: ViewerRef;
  locale: string;
  tz: string;
}

const READ_RATE = { max: 120, windowMs: 60_000 };
const WRITE_RATE = { max: 30, windowMs: 60_000 };

/** The access-token value from an Authorization header, or null
 * when the header does not carry an agent token. The yyag_
 * prefix is the discriminator: session JWTs never carry it. */
export function agentBearerToken(header: string | null | undefined): string | null {
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.startsWith('yyag_') ? token : null;
}

/** Resolve an access token to its grant viewer, or null when the
 * token is unknown, revoked, expired, or the member's Discord
 * authorization on the platform has lapsed. The viewer shape is
 * the one getSessionUser materializes at the cookie edge, built
 * from the same stored facts. */
export async function resolveAgentViewer(env: AgentEnv, token: string): Promise<AgentViewer | null> {
  const grant = await verifyAgentAccessToken(env.DB, token).catch(() => null);
  if (!grant) return null;
  const userId = grant.user_id;
  if (!(await hasCompleteDiscordGrant(env, userId).catch(() => false))) return null;
  const [discordId, row, pref, lastTz] = await Promise.all([
    getDiscordIdByUserId(env.DB, userId).catch(() => null),
    getAccountRow(env.DB, userId).catch(() => null),
    getUserLocalePref(env, userId).catch(() => null),
    getUserLastTz(env.DB, userId).catch(() => null),
  ]);
  if (!discordId || !row) return null;
  let guilds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.guilds_json || '[]');
    if (Array.isArray(parsed)) {
      guilds = parsed
        .map((g) => (g && typeof g === 'object' ? String((g as { id?: unknown }).id ?? '') : ''))
        .filter(Boolean);
    }
  } catch { /* an unreadable snapshot degrades to no guilds */ }
  void touchAgentTokenUsed(env.DB, grant.id);
  return {
    grant,
    user: {
      userId,
      discordId,
      name: row.username || '',
      avatar: row.avatar || '',
      guilds,
    },
    locale: negotiateLocale(pref || undefined) || 'zh-CN',
    tz: lastTz || 'Asia/Shanghai',
  };
}

/* ---------------- operation gate ---------------- */

const QUERY_ROOTS = new Set([
  'viewer', 'groupingDetailPage', 'dexPage', 'bossPage', 'hubPage', 'legalPage',
  'platformAnnouncements', 'myGraduationPlans',
]);

/* Viewer subfields a grant never reaches, denied by field name
 * at every depth: platform/guild administration, personal
 * settings (agent grants, calendar feed token), the Discord
 * server list, the recruit home and the allies surface. */
const DENIED_FIELDS = new Set([
  'platformAdmin', 'guildAdmin', 'settingsPage', 'discordServers',
  'homeRecruit', 'guildAllies', 'personalHome',
]);

/* Mutation root -> scope atom it requires. joinGrouping rises to
 * the proxy atom when its input names a proxy target. */
const MUTATION_ATOMS: Record<string, string> = {
  joinGrouping: 'signup',
  leaveGrouping: 'signup',
  createGrouping: 'create',
  calcTiaolv: 'read',
  calcGraduation: 'read',
  // P1 home boards (Companion): message posting is a member write
  // (signup atom); the AI review is a read-side computation.
  postGuildMessage: 'signup',
  deleteGuildMessage: 'signup',
  combatAiReview: 'read',
  // Graduation plan sync: personal-data writes under the same
  // member-write atom the Companion grant already carries
  // (read + signup), so existing grants need no re-login.
  saveGraduationPlan: 'signup',
  deleteGraduationPlan: 'signup',
};

export interface AgentGateVerdict {
  ok: boolean;
  /** True when the operation writes (rate-limit bucket). */
  write: boolean;
  /** Refusal message when ok is false. */
  message: string | null;
  code: string | null;
  /** Mutation roots present, for the audit pass. */
  mutations: string[];
  /** True when a joinGrouping names a proxy target. */
  proxy: boolean;
}

interface OperationFacts {
  operation: OperationDefinitionNode;
  variables: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** The operations in one GraphQL-over-HTTP body (single or
 * batched), or null when the body is not a well-formed request
 * the gate can inspect — the gate fails closed on those. */
function operationsOf(bodyText: string | null): OperationFacts[] | null {
  if (!bodyText) return null;
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return null;
  }
  const items = Array.isArray(body) ? body : [body];
  if (!items.length || items.length > 10) return null;
  const out: OperationFacts[] = [];
  for (const item of items) {
    if (!isRecord(item) || typeof item.query !== 'string') return null;
    let doc: DocumentNode;
    try {
      doc = parse(item.query);
    } catch {
      return null;
    }
    const fragments = new Map<string, FragmentDefinitionNode>();
    const operations: OperationDefinitionNode[] = [];
    for (const def of doc.definitions) {
      if (def.kind === Kind.FRAGMENT_DEFINITION) fragments.set(def.name.value, def);
      else if (def.kind === Kind.OPERATION_DEFINITION) operations.push(def);
    }
    const wanted = typeof item.operationName === 'string' ? item.operationName : null;
    const operation = wanted
      ? operations.find((op) => op.name?.value === wanted)
      : operations.length === 1 ? operations[0] : undefined;
    if (!operation) return null;
    out.push({
      operation,
      variables: isRecord(item.variables) ? item.variables : {},
    });
    // Fragment definitions ride along for the field walks below.
    fragmentIndex.set(operation, fragments);
  }
  return out;
}

const fragmentIndex = new WeakMap<OperationDefinitionNode, Map<string, FragmentDefinitionNode>>();

function walkFields(
  selections: readonly SelectionNode[],
  fragments: Map<string, FragmentDefinitionNode>,
  seen: Set<string>,
  visit: (field: FieldNode) => void,
): void {
  for (const sel of selections) {
    if (sel.kind === Kind.FIELD) {
      visit(sel);
      if (sel.selectionSet) walkFields(sel.selectionSet.selections, fragments, seen, visit);
    } else if (sel.kind === Kind.INLINE_FRAGMENT) {
      walkFields(sel.selectionSet.selections, fragments, seen, visit);
    } else if (!seen.has(sel.name.value)) {
      const frag = fragments.get(sel.name.value);
      if (frag) {
        seen.add(sel.name.value);
        walkFields(frag.selectionSet.selections, fragments, seen, visit);
      }
    }
  }
}

function rootFields(facts: OperationFacts): FieldNode[] {
  const fragments = fragmentIndex.get(facts.operation) ?? new Map();
  const roots: FieldNode[] = [];
  const collect = (selections: readonly SelectionNode[], seen: Set<string>): void => {
    for (const sel of selections) {
      if (sel.kind === Kind.FIELD) roots.push(sel);
      else if (sel.kind === Kind.INLINE_FRAGMENT) collect(sel.selectionSet.selections, seen);
      else if (!seen.has(sel.name.value)) {
        const frag = fragments.get(sel.name.value);
        if (frag) {
          seen.add(sel.name.value);
          collect(frag.selectionSet.selections, seen);
        }
      }
    }
  };
  collect(facts.operation.selectionSet.selections, new Set());
  return roots;
}

/** True when a value node carries a non-null forDiscordId, either
 * inline or through the operation variables. */
function namesProxyTarget(field: FieldNode, variables: Record<string, unknown>): boolean {
  const inputArg = field.arguments?.find((a) => a.name.value === 'input');
  if (!inputArg) return false;
  const fromObject = (value: ValueNode): boolean => {
    if (value.kind !== Kind.OBJECT) return false;
    const entry = value.fields.find((f) => f.name.value === 'forDiscordId');
    if (!entry || entry.value.kind === Kind.NULL) return false;
    if (entry.value.kind === Kind.VARIABLE) {
      const bound = variables[entry.value.name.value];
      return bound != null && bound !== '';
    }
    return true;
  };
  if (inputArg.value.kind === Kind.VARIABLE) {
    const bound = variables[inputArg.value.name.value];
    return isRecord(bound) && bound.forDiscordId != null && bound.forDiscordId !== '';
  }
  return fromObject(inputArg.value);
}

function deny(message: string, write: boolean): AgentGateVerdict {
  return { ok: false, write, message, code: 'AGENT_SCOPE_DENIED', mutations: [], proxy: false };
}

/** Judge one request body against a grant's scopes. Pure: the
 * caller owns rate limiting and the HTTP response shape. */
export function gateAgentOperation(bodyText: string | null, scopes: string): AgentGateVerdict {
  const granted = parseScopes(scopes);
  const facts = operationsOf(bodyText);
  if (!facts) return deny('This grant may only send well-formed GraphQL operations.', false);
  const mutations: string[] = [];
  let write = false;
  let proxy = false;
  for (const item of facts) {
    const { operation, variables } = item;
    if (operation.operation === 'subscription') {
      return deny('Subscriptions are not available to agent grants.', false);
    }
    const fragments = fragmentIndex.get(operation) ?? new Map();
    let deniedField: string | null = null;
    walkFields(operation.selectionSet.selections, fragments, new Set(), (field) => {
      if (DENIED_FIELDS.has(field.name.value)) deniedField = field.name.value;
    });
    if (deniedField) {
      return deny(`Field "${deniedField}" is not available to agent grants.`, false);
    }
    for (const root of rootFields(item)) {
      const name = root.name.value;
      if (operation.operation === 'query') {
        if (!QUERY_ROOTS.has(name)) {
          return deny(`Query root "${name}" is not available to agent grants.`, false);
        }
        continue;
      }
      const atom = MUTATION_ATOMS[name];
      if (!atom) {
        return deny(`Mutation "${name}" is not available to agent grants.`, true);
      }
      mutations.push(name);
      if (atom !== 'read') write = true;
      if (name === 'joinGrouping' && namesProxyTarget(root, variables)) {
        proxy = true;
        if (!granted.has('proxy')) {
          return deny('This grant cannot proxy-signup other members; the proxy scope was not authorized.', true);
        }
      }
      if (!granted.has(atom)) {
        return deny(`This grant lacks the ${atom} scope required for ${name}.`, write);
      }
    }
  }
  return { ok: true, write, message: null, code: null, mutations, proxy };
}

/** Rate-limit one agent request: reads and writes bucket
 * separately per grant, at the limits the MCP surface used. */
export function agentRateLimitOk(grantId: number, write: boolean): boolean {
  const limit = write ? WRITE_RATE : READ_RATE;
  return rateLimitGql(`agent:${grantId}:${write ? 'write' : 'read'}`, limit.max, limit.windowMs);
}

/* ---------------- audit ---------------- */

const AUDIT_ACTIONS: Record<string, string> = {
  joinGrouping: 'agent.join',
  leaveGrouping: 'agent.leave',
  createGrouping: 'agent.create',
};

/** Record successful agent writes in the guild audit. Reads the
 * executed response (single or batched) alongside the request
 * variables; a payload that did not land (ok not true) records
 * nothing. Never throws. */
export async function auditAgentWrites(
  env: AgentEnv,
  agent: AgentViewer,
  bodyText: string | null,
  verdict: AgentGateVerdict,
  responseText: string,
): Promise<void> {
  if (!verdict.mutations.length || !bodyText) return;
  try {
    const requestBody: unknown = JSON.parse(bodyText);
    const responseBody: unknown = JSON.parse(responseText);
    const requests = Array.isArray(requestBody) ? requestBody : [requestBody];
    const responses = Array.isArray(responseBody) ? responseBody : [responseBody];
    for (let i = 0; i < requests.length; i++) {
      const req = requests[i];
      const res = responses[i];
      if (!isRecord(req) || !isRecord(res) || !isRecord(res.data)) continue;
      const variables = isRecord(req.variables) ? req.variables : {};
      const input = isRecord(variables.input) ? variables.input : {};
      for (const name of verdict.mutations) {
        const payload = res.data[name];
        if (!isRecord(payload) || payload.ok !== true) continue;
        let groupingId = Number(input.groupingId);
        if (name === 'createGrouping' && isRecord(payload.grouping)) {
          groupingId = Number(payload.grouping.id);
        }
        if (!Number.isFinite(groupingId) || groupingId <= 0) continue;
        const ev = await getEventRow(env.DB, groupingId).catch(() => null);
        if (!ev) continue;
        const action = name === 'joinGrouping' && verdict.proxy
          ? 'agent.proxy'
          : AUDIT_ACTIONS[name];
        if (!action) continue;
        await recordGuildAudit(env.DB, {
          tenant: ev.tenant,
          actor: { discordId: agent.user.discordId, name: agent.user.name },
          action,
          targetType: 'grouping',
          targetId: groupingId,
          targetLabel: ev.title || '',
        });
      }
    }
  } catch { /* audit failures never fail the request */ }
}
