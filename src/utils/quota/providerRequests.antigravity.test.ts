import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ANTIGRAVITY_CODE_ASSIST_URLS, ANTIGRAVITY_QUOTA_SUMMARY_URLS } from './constants';

const { requestMock, downloadTextMock } = vi.hoisted(() => ({
  requestMock: vi.fn(),
  downloadTextMock: vi.fn(),
}));

vi.mock('@/services/api/apiCall', () => ({
  apiCallApi: { request: requestMock },
  getApiCallErrorMessage: () => 'request failed',
}));

vi.mock('@/services/api/authFiles', () => ({
  authFilesApi: { downloadText: downloadTextMock },
}));

import { fetchAntigravityQuota, resolveAntigravityTierBadge } from './providerRequests';

const t = (key: string) => key;
const file = { name: 'antigravity-a.json', type: 'antigravity', auth_index: 'idx-1' };

const mockResponses = (codeAssistBody: unknown) => {
  requestMock.mockImplementation(async ({ url }: { url: string }) => {
    if (ANTIGRAVITY_CODE_ASSIST_URLS.includes(url)) {
      return { statusCode: 200, body: codeAssistBody, bodyText: '' };
    }
    if (ANTIGRAVITY_QUOTA_SUMMARY_URLS.includes(url)) {
      return {
        statusCode: 200,
        body: {
          groups: [
            { displayName: 'Gemini Models', buckets: [{ window: 'weekly', remainingFraction: 1 }] },
          ],
        },
        bodyText: '',
      };
    }
    return {
      statusCode: 200,
      body: {
        models: {
          'claude-sonnet-4-6': {
            displayName: 'Claude Sonnet 4.6',
            quotaInfo: { remainingFraction: 1, resetTime: '2026-11-27T12:46:00Z' },
          },
        },
      },
      bodyText: '',
    };
  });
};

describe('antigravity tier', () => {
  beforeEach(() => {
    requestMock.mockReset();
    downloadTextMock.mockReset();
    downloadTextMock.mockResolvedValue(JSON.stringify({ project_id: 'poised-palisade-9h7sp' }));
  });

  it('maps tier ids to plan badges', () => {
    expect(resolveAntigravityTierBadge('g1-ultra-tier')).toBe('ULTRA');
    expect(resolveAntigravityTierBadge('g1-pro-tier')).toBe('PRO');
    expect(resolveAntigravityTierBadge('free-tier')).toBe('FREE');
    expect(resolveAntigravityTierBadge('standard-tier')).toBe('FREE');
    expect(resolveAntigravityTierBadge(null)).toBeNull();
    expect(resolveAntigravityTierBadge('  ')).toBeNull();
  });

  it('prefers paidTier over currentTier from loadCodeAssist', async () => {
    mockResponses({ currentTier: { id: 'standard-tier' }, paidTier: { id: 'g1-pro-tier' } });

    const quota = await fetchAntigravityQuota(file, t as never);

    expect(quota.tierId).toBe('g1-pro-tier');
    expect(quota.groups.length).toBeGreaterThan(0);
  });

  it('falls back to currentTier when there is no paid tier', async () => {
    mockResponses({ currentTier: { id: 'free-tier' } });

    const quota = await fetchAntigravityQuota(file, t as never);

    expect(quota.tierId).toBe('free-tier');
    expect(quota.creditBalance).toBeNull();
  });
});
