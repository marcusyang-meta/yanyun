// @vitest-environment jsdom
// Guild admin locked disposition with GraphQL stubbed at fetch:
// the GuildAdminLocked union variant renders only the backend
// locked copy — no admin tabs or guild data. Copy values are
// sentinels proving text comes from the payload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { GuildAdminPage } from './GuildAdminPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const viewer = {
  user: { discordId: '42', name: 'Member Name', avatar: null },
  commonUnknownErrorText: 'UnknownError',
  pickerMyGuildsLabel: 'MyGuildsLabel',
} as never;

interface Call { query: string; variables: Record<string, unknown> }

function installFetch() {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as Call | Call[];
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map((item) => {
      calls.push(item);
      if (item.query.includes('query GuildAdminRouteQuery')) {
        return {
          data: {
            viewer: {
              user: { discordId: '42' },
              commonUnknownErrorText: 'UnknownError',
              guildAdmin: {
                slug: 'alpha',
                adminLockedTitle: 'LockedTitleSentinel',
                adminLockedBody: 'LockedBodySentinel',
                adminBackLinkLabel: 'BackLinkSentinel',
              },
            },
          },
        };
      }
      return { data: {} };
    });
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => (Array.isArray(parsed) ? results : results[0]),
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

let container: HTMLDivElement;
let root: Root;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }) as MediaQueryList);
  globalThis.ResizeObserver = globalThis.ResizeObserver || class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function showModal(this: HTMLDialogElement) { this.open = true; };
  proto.close = function close(this: HTMLDialogElement) { this.open = false; };
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('guild admin locked surface', () => {
  it('renders only the locked copy for GuildAdminLocked', async () => {
    const calls = installFetch();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/alpha/admin']}>
          <GuildAdminPage viewer={viewer} slug="alpha" />
        </MemoryRouter>,
      );
    });
    await settle();

    expect(calls.some((c) => c.query.includes('query GuildAdminRouteQuery'))).toBe(true);
    expect(calls.find((c) => c.query.includes('GuildAdminRouteQuery'))?.variables)
      .toEqual({ slug: 'alpha' });
    expect(container.textContent).toContain('LockedTitleSentinel');
    expect(container.textContent).toContain('LockedBodySentinel');
    expect(container.textContent).toContain('BackLinkSentinel');
    // No tabbed admin surface leaks through the locked variant.
    expect(container.querySelector('[role="tablist"]')).toBeNull();
  });
});
