import { beforeEach, describe, expect, it, vi } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@/services/api/apiCall', () => ({
  apiCallApi: { request },
  getApiCallErrorMessage: () => 'request failed',
}));

import { fetchCursorQuota } from './providerRequests';

const SERVICE = 'https://api2.cursor.sh/aiserver.v1.DashboardService';
const t = (key: string) => key;
const file = { name: 'cursor.19225def.json', provider: 'cursor', auth_index: '7' };
const ok = (body: unknown) => ({ statusCode: 200, body, bodyText: '' });
const respond = (usage: unknown, plan: unknown) =>
  request.mockImplementation(async ({ url }: { url: string }) => {
    const response = url.endsWith('/GetPlanInfo') ? plan : usage;
    if (response instanceof Error) throw response;
    return response;
  });

const usage = ok({ planUsage: { totalPercentUsed: 25 }, billingCycleEnd: '1797925076119' });
const plan = ok({ planInfo: { planName: 'Pro' } });
const quota = {
  windows: [{ id: 'total', usedPercent: 25 }],
  onDemand: null,
  resetAtMs: 1797925076119,
};

beforeEach(() => {
  request.mockReset();
});

describe('Cursor quota request', () => {
  it('reads usage and plan with the credential token resolved by the server', async () => {
    respond(usage, plan);

    expect(await fetchCursorQuota(file, t as never)).toEqual({ planName: 'Pro', ...quota });
    expect(request.mock.calls.map(([call]) => call)).toEqual(
      ['GetCurrentPeriodUsage', 'GetPlanInfo'].map((method) => ({
        authIndex: '7',
        method: 'POST',
        url: `${SERVICE}/${method}`,
        header: {
          Authorization: 'Bearer $TOKEN$',
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
        },
        data: '{}',
      }))
    );
  });

  it('shows the usage without a plan name when only the plan request fails', async () => {
    for (const failed of [new Error('offline'), { statusCode: 500, body: { code: 'internal' } }]) {
      respond(usage, failed);
      expect(await fetchCursorQuota(file, t as never)).toEqual({ planName: null, ...quota });
    }
  });

  it('reports upstream failures with their status', async () => {
    respond({ statusCode: 401, body: { code: 'unauthenticated' }, bodyText: '' }, plan);
    await expect(fetchCursorQuota(file, t as never)).rejects.toMatchObject({
      message: 'request failed',
      status: 401,
    });
  });

  it('reports a response without usage and a credential without an index', async () => {
    respond(ok({ enabled: true }), plan);
    await expect(fetchCursorQuota(file, t as never)).rejects.toThrow('cursor_quota.empty_data');
    request.mockReset();
    await expect(
      fetchCursorQuota({ name: 'cursor.json', provider: 'cursor' }, t as never)
    ).rejects.toThrow('cursor_quota.missing_auth_index');
    expect(request).not.toHaveBeenCalled();
  });
});
