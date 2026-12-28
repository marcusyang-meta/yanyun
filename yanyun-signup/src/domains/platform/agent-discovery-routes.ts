/* Agent discovery signpost: GET /llms.txt.
 *
 * The agent-native surface is the yanyun CLI (packages/cli in the
 * monorepo) talking to the GraphQL endpoint under an OAuth 2.1
 * grant (identity/oauth-server-routes.ts +
 * platform/agent-graphql.ts). The MCP server that used to live
 * here was removed 2026-12-28; /mcp answers 410.
 *
 * This static document is the step before onboarding: an agent
 * that knows only the domain yanyun.app learns the CLI exists,
 * how to authorize, which scopes mean what, and the exact
 * GraphQL contract the scope gate enforces. The copy is
 * machine-facing protocol documentation, served as static text;
 * it deliberately lives outside the fbt pipeline, which carries
 * human UI copy.
 */
import { Hono } from 'hono';

/* The /llms.txt document (llmstxt.org shape: H1, summary
 * blockquote, then sections). Written so an agent holding nothing
 * but this text can install the CLI, authorize, and act for a
 * member: every step of that chain is spelled out, with endpoint
 * URLs and lifetimes taken from the OAuth implementation. */
export function renderLlmsTxt(origin: string): string {
  return `# Yanyun — 燕云百业 Guild Companion

> Yanyun (燕云百业, ${origin}) is the guild companion platform for the game Where Winds Meet (燕云十六声, international server): squad signups ("groupings", 车队), a dungeon and boss compendium (图鉴), and tuning (调律) / graduation-rate (毕业率) calculators. Agents act for a member through the **yanyun CLI** over the platform GraphQL API, authorized by OAuth 2.1. There is no MCP server (removed 2026-12-28; \`POST ${origin}/mcp\` answers 410).

## CLI

The CLI lives in the platform monorepo at \`packages/cli\` (zero runtime dependencies, Node >= 18):

\`\`\`
node packages/cli/bin/yanyun.mjs --help
yanyun login                 # OAuth authorization in the member's browser
yanyun guilds                # guilds the member belongs to
yanyun cars list --guild <slug> [--tab activity|talent|race|tower|explore] [--week <offset>]
yanyun cars show <groupingId>
yanyun cars create --guild <slug> --type activity --at <ISO8601> [--title T] [--sect weapon] [--weekly]
yanyun cars signup <groupingId> [--sect weapon] [--confirm]
yanyun cars cancel <groupingId>
yanyun cars proxy <groupingId> --member <name> [--sect weapon]
yanyun whoami
\`\`\`

Every command accepts \`--json\` for machine-readable output. \`YANYUN_TOKEN\` supplies an access token directly (agents/CI); \`YANYUN_SERVER\` overrides the server origin (default \`${origin}\`). Tokens from \`yanyun login\` are stored in \`~/.config/yanyun/config.json\` (mode 0600) and refreshed automatically.

## Authentication — OAuth 2.1, authorization code + PKCE

The platform runs its own OAuth 2.1 authorization server. Clients are public (no client secret exists or is needed); the authorization-code flow with a PKCE S256 challenge is the sole authorization grant. The CLI performs this flow itself (\`yanyun login\`: dynamic registration, loopback redirect, consent in the member's browser); the contract below is for clients implementing it directly.

- Discovery: \`GET ${origin}/.well-known/oauth-protected-resource\` (resource is \`${origin}/graphql\`) and \`GET ${origin}/.well-known/oauth-authorization-server\` (also at \`/.well-known/openid-configuration\`).
- Registration (RFC 7591): \`POST ${origin}/oauth/register\` with \`{ "client_name": "<name>", "redirect_uris": ["<uri>", ...], "scope": "read signup proxy create" }\`. Redirect URIs are https, or http on loopback hosts (port is not compared for loopback, per RFC 8252). The 201 response carries \`client_id\`; register once and reuse it. Registration is rate-limited (20 per hour per IP).
- Authorization: open \`GET ${origin}/oauth/authorize?response_type=code&client_id=<client_id>&redirect_uri=<one registered URI>&scope=read+signup+proxy+create&state=<opaque>&code_challenge=<S256 challenge>&code_challenge_method=S256\` in the member's browser. The endpoint sits behind the platform's Discord login; the consent page names the client and each requested scope, and only an explicit approval redirects back with \`?code=<authorization code>&state=<state>\`. Codes live 10 minutes and are single-use.
- Token exchange and refresh (\`POST ${origin}/oauth/token\`, form-encoded, \`token_endpoint_auth_method: none\`): \`grant_type=authorization_code\` with \`code\`, \`client_id\`, \`redirect_uri\`, \`code_verifier\` returns \`{ access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope }\`. Access tokens live 1 hour; \`grant_type=refresh_token\` rotates the pair (the presented refresh token dies). A \`scope\` parameter on refresh may only narrow the grant.

## Scopes

Scopes are composable atoms on a \`read\` base; a grant holds one canonical string (atoms in read / signup / proxy / create order):

- \`read\` — queries: \`viewer\` (own guilds, groupings, roster), \`groupingDetailPage\`, \`dexPage\`, \`bossPage\`, \`hubPage\`, \`legalPage\`, plus the \`calcTiaolv\` / \`calcGraduation\` mutations.
- \`read signup\` — plus \`joinGrouping\` / \`leaveGrouping\` for the member's own seats.
- \`read signup proxy\` — plus proxy signup: \`joinGrouping\` with \`input.forDiscordId\` naming a fellow guild member (resolve names through \`viewer.guild(slug).memberRoster\`).
- \`read create\` / \`read signup proxy create\` — plus \`createGrouping\` for new groupings led by the member.

Ask for the atoms the member wants at registration and authorization time. Grants minted before an atom existed do not gain it — the member must authorize again to add it (in particular, pre-CLI grants have no \`proxy\`).

## GraphQL contract for agent tokens

- Endpoint: \`POST ${origin}/graphql\` with \`Authorization: Bearer <access_token>\`. Single operations and batches (up to 10) are accepted.
- The scope gate runs before execution and fails closed: query roots outside the read list, sensitive viewer subfields (\`platformAdmin\`, \`guildAdmin\`, \`settingsPage\`, \`discordServers\`, \`homeRecruit\`, \`guildAllies\`), mutations outside the scope map, and subscriptions are refused with HTTP 403 and error code \`AGENT_SCOPE_DENIED\`. An unknown, revoked or expired token answers HTTP 401 (\`AGENT_UNAUTHORIZED\`); refresh once, then re-authorize.
- Past the gate, the ordinary member verdicts apply unchanged: guild data is member-gated, seat changes follow the seat-permission verdict (leader / self / proxy signer), and premium surfaces compose exactly as the member would see them.
- Same-week duplicate signup: \`joinGrouping\` first refuses with payload \`errorCode: "alreadyBookedThisWeek"\` and writes nothing; retry with \`input.confirmWeekDuplicate: true\` only after the member agrees. Proxy signups are exempt from that check.
- Agent writes are recorded in the guild's audit log (\`agent.join\`, \`agent.leave\`, \`agent.proxy\`, \`agent.create\`), visible to guild administrators.
- Rate limits per grant: 120 read requests/minute, 30 write requests/minute; exceeding a bucket answers HTTP 429 (\`AGENT_RATE_LIMITED\`).

## Identity and membership

- The grant belongs to whichever Discord account completes the authorization — the identity is fixed at consent time, and the tokens act as that platform member.
- On each call the server re-checks that the member's Discord authorization on the platform is complete; if it lapses, calls answer 401 until the member signs in at ${origin} again.
- Guilds the member does not belong to are invisible, and their groupings read as not found.

## Revocation

Only the member can revoke a grant: sign in at ${origin}, open profile settings → 我的 Agent 授权 (My Agent Authorizations), and revoke the client there. Revocation takes effect immediately and kills the access token and the refresh token together. \`yanyun logout\` only clears the local copy.

## Machine-readable pointers

- [Protected resource metadata](${origin}/.well-known/oauth-protected-resource)
- [Authorization server metadata](${origin}/.well-known/oauth-authorization-server)
`;
}

const agentDiscoveryRoutes = new Hono();

agentDiscoveryRoutes.get('/llms.txt', (c) => {
  return new Response(renderLlmsTxt(new URL(c.req.url).origin), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
});

export { agentDiscoveryRoutes };
