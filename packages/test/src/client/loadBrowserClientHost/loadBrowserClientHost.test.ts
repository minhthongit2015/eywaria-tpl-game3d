import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The client host is a function the caller awaits, not a module that awaits at its top level: such a module
 * cannot be loaded lazily by a desktop dev bundler (it wraps modules in plain functions and fails with
 * `SyntaxError: Unexpected reserved word`). So loading the package creates nothing, the first call creates
 * the page's one host, every later call gets that one, and a failed attempt is tried again.
 */
const mocks = vi.hoisted(() => ({ createBrowserSolidJSClientHost: vi.fn() }));

vi.mock('@eywaria/eywaria-client-solidjs', () => ({
  createBrowserSolidJSClientHost: mocks.createBrowserSolidJSClientHost,
}));

async function load(): Promise<typeof import('@eywaria-tpl-game3d/client')> {
  vi.resetModules();
  return import('@eywaria-tpl-game3d/client');
}

describe('loadBrowserClientHost', () => {
  beforeEach(() => {
    mocks.createBrowserSolidJSClientHost.mockReset();
  });

  it('creates nothing while the package loads', async () => {
    await load();
    expect(mocks.createBrowserSolidJSClientHost).not.toHaveBeenCalled();
  });

  it("creates the page's one host on the first call and hands the same one to every later call", async () => {
    const host = { id: 'host' };
    mocks.createBrowserSolidJSClientHost.mockResolvedValue(host);
    const { loadBrowserClientHost } = await load();

    const [first, second] = await Promise.all([loadBrowserClientHost(), loadBrowserClientHost()]);

    expect(first).toBe(host);
    expect(second).toBe(host);
    await loadBrowserClientHost();
    expect(mocks.createBrowserSolidJSClientHost).toHaveBeenCalledTimes(1);
  });

  it('forgets a failed attempt, so the next call tries again', async () => {
    mocks.createBrowserSolidJSClientHost.mockRejectedValueOnce(new Error('policy unreachable'));
    mocks.createBrowserSolidJSClientHost.mockResolvedValueOnce({ id: 'host' });
    const { loadBrowserClientHost } = await load();

    await expect(loadBrowserClientHost()).rejects.toThrow('policy unreachable');
    await expect(loadBrowserClientHost()).resolves.toEqual({ id: 'host' });
    expect(mocks.createBrowserSolidJSClientHost).toHaveBeenCalledTimes(2);
  });
});
