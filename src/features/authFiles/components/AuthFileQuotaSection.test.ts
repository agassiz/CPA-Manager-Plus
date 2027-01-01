import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { preserveQuotaSortMetadata } from '@/utils/quota';
import {
  buildEmbeddedAntigravityQuota,
  buildEmbeddedCodexQuota,
  getAuthFileQuotaErrorMessage,
  preserveCodexPlanType,
  selectEffectiveQuota
} from './AuthFileQuotaSection';

const t = ((key: string) => {
  if (key === 'common.unknown_error') return '未知错误';
  if (key === 'common.quota_update_required') return '请更新 CPA 版本或检查更新';
  if (key === 'common.quota_check_credential') return '请检查凭证状态';
  return key;
}) as TFunction;

describe('getAuthFileQuotaErrorMessage', () => {
  it('保留额度刷新失败返回的错误内容', () => {
    expect(
      getAuthFileQuotaErrorMessage(t, { status: 'error', error: 'upstream failed', errorStatus: 500 })
    ).toBe('upstream failed');
  });

  it('根据状态码使用卡片模式的通用错误文案', () => {
    expect(getAuthFileQuotaErrorMessage(t, { status: 'error', error: 'not found', errorStatus: 404 })).toBe(
      '请更新 CPA 版本或检查更新'
    );
  });

  it('官方上游返回 404 时展示真实错误而不是提示更新 CPA', () => {
    expect(
      getAuthFileQuotaErrorMessage(t, {
        status: 'error',
        error: '404 official endpoint not found',
        errorStatus: 404,
        upstreamError: true,
      })
    ).toBe('404 official endpoint not found');
  });

  it('官方上游返回 403 时展示真实错误而不是提示检查凭证', () => {
    expect(
      getAuthFileQuotaErrorMessage(t, {
        status: 'error',
        error: '403 blocked by provider',
        errorStatus: 403,
        upstreamError: true,
      })
    ).toBe('403 blocked by provider');
  });
});

describe('buildEmbeddedCodexQuota', () => {
  it('将启动预热保存的 Codex 用量转换为可直接展示的额度', () => {
    const quota = buildEmbeddedCodexQuota(
      {
        name: 'codex-user.json',
        type: 'codex',
        codex_quota_updated_at_ms: 123456,
        codex_quota: {
          plan_type: 'plus',
          rate_limit: {
            primary_window: {
              used_percent: 35,
              limit_window_seconds: 18000,
              reset_after_seconds: 900,
            },
          },
          rate_limit_reset_credits: { available_count: 2 },
        },
      },
      t
    );

    expect(quota).toMatchObject({
      status: 'success',
      planType: 'plus',
      fetchedAtMs: 123456,
      rateLimitResetCreditsAvailableCount: 2,
    });
    expect(quota?.windows).toHaveLength(1);
    expect(quota?.windows[0]).toMatchObject({ id: 'five-hour', usedPercent: 35 });
  });

  it('没有 SQLite 快照时不伪造额度状态', () => {
    expect(buildEmbeddedCodexQuota({ name: 'codex-user.json', type: 'codex' }, t)).toBeUndefined();
  });

  it('将 429 响应头保存的已用 100% 额度保留为剩余 0% 的有效窗口', () => {
    const quota = buildEmbeddedCodexQuota(
      {
        name: 'codex-exhausted.json',
        type: 'codex',
        codex_quota_updated_at_ms: 123456,
        codex_quota: {
          plan_type: 'plus',
          rate_limit: {
            primary_window: {
              used_percent: 100,
              limit_window_seconds: 604800,
              reset_after_seconds: 3600,
            },
          },
        },
      },
      t
    );

    expect(quota?.windows).toHaveLength(1);
    expect(quota?.windows[0]).toMatchObject({ id: 'weekly', usedPercent: 100 });
  });
});

describe('buildEmbeddedAntigravityQuota', () => {
  it('使用服务端保存的用量摘要与账号类型,时间取摘要拉取时间', () => {
    const quota = buildEmbeddedAntigravityQuota({
      name: 'antigravity-a.json',
      type: 'antigravity',
      subscription_tier: 'free-tier',
      updated_at: '2026-11-20T13:42:08Z',
      antigravity_quota_summary_fetched_at: '2026-11-21T08:00:00Z',
      antigravity_quota_summary: [
        {
          id: 'gemini',
          label: 'Gemini Models',
          windows: [{ id: 'gemini-weekly', window: 'weekly', remainingFraction: 1 }],
        },
      ],
    });

    expect(quota).toMatchObject({
      status: 'success',
      tierId: 'free-tier',
      creditBalance: null,
      fetchedAtMs: Date.parse('2026-11-21T08:00:00Z'),
      groups: [{ id: 'gemini', label: 'Gemini Models', remainingFraction: 1 }],
    });
  });

  it('只有积分时不会用空分组覆盖浏览器缓存', () => {
    const embedded = buildEmbeddedAntigravityQuota({
      name: 'antigravity-b.json',
      type: 'antigravity',
      credit_balance: 0,
      updated_at: '2026-11-20T13:42:08Z',
    });
    const cached = { status: 'success' as const, groups: [{ id: 'g', label: 'G', models: [], remainingFraction: 0.5, windows: [] }] };

    expect(embedded?.fetchedAtMs).toBeUndefined();
    expect(selectEffectiveQuota(cached, embedded)).toBe(cached);
  });

  it('没有服务端额度数据时返回 undefined', () => {
    expect(buildEmbeddedAntigravityQuota({ name: 'antigravity-c.json', type: 'antigravity' })).toBeUndefined();
  });
});

describe('selectEffectiveQuota', () => {
  it('使用时间更新的启动预热额度覆盖旧的页面缓存', () => {
    const cached = { status: 'success', fetchedAtMs: 1000 };
    const startup = { status: 'success', fetchedAtMs: 2000 };

    expect(selectEffectiveQuota(cached, startup)).toBe(startup);
  });

  it('保留时间更新的响应头额度', () => {
    const headers = { status: 'success', observedAtMs: 3000 };
    const startup = { status: 'success', fetchedAtMs: 2000 };

    expect(selectEffectiveQuota(headers, startup)).toBe(headers);
  });

  it('不会用旧的持久化快照覆盖刚刚刷新的额度', () => {
    const refreshed = { status: 'success', fetchedAtMs: 3000 };
    const persisted = { status: 'success', fetchedAtMs: 2000 };

    expect(selectEffectiveQuota(refreshed, persisted)).toBe(refreshed);
  });
});

describe('preserveCodexPlanType', () => {
  it('刷新期间保留 Codex 套餐，避免依赖套餐的卡片排序跳动', () => {
    expect(
      preserveCodexPlanType(
        'codex',
        { status: 'success', planType: 'team' },
        { status: 'loading', windows: [] }
      )
    ).toEqual({ status: 'loading', windows: [], planType: 'team' });
  });

  it('刷新失败后继续保留 Codex 套餐', () => {
    expect(
      preserveCodexPlanType(
        'codex',
        { status: 'loading', planType: 'team' },
        { status: 'error', error: 'upstream failed' }
      )
    ).toEqual({ status: 'error', error: 'upstream failed', planType: 'team' });
  });
});

describe('preserveQuotaSortMetadata', () => {
  it('Antigravity 加载与失败状态保留 tierId 和 creditBalance', () => {
    const previous = {
      status: 'success',
      groups: [],
      tierId: 'g1-ultra-tier',
      creditBalance: 2500,
    };

    expect(
      preserveQuotaSortMetadata('antigravity', previous, { status: 'loading', groups: [] })
    ).toEqual({
      status: 'loading',
      groups: [],
      tierId: 'g1-ultra-tier',
      creditBalance: 2500,
    });

    expect(
      preserveQuotaSortMetadata('antigravity', previous, {
        status: 'error',
        groups: [],
        error: 'rate limited',
      })
    ).toEqual({
      status: 'error',
      groups: [],
      error: 'rate limited',
      tierId: 'g1-ultra-tier',
      creditBalance: 2500,
    });
  });

  it('Antigravity 成功响应 tierId 为空时保留旧 tierId，有新值时采用新 tierId 和积分', () => {
    const previous = {
      status: 'success',
      groups: [],
      tierId: 'free-tier',
      creditBalance: 100,
    };

    expect(
      preserveQuotaSortMetadata('antigravity', previous, {
        status: 'success',
        groups: [],
        tierId: null,
        creditBalance: null,
      })
    ).toEqual({
      status: 'success',
      groups: [],
      tierId: 'free-tier',
      creditBalance: null,
    });

    expect(
      preserveQuotaSortMetadata('antigravity', previous, {
        status: 'success',
        groups: [],
        tierId: 'g1-pro-tier',
        creditBalance: 1500,
      })
    ).toEqual({
      status: 'success',
      groups: [],
      tierId: 'g1-pro-tier',
      creditBalance: 1500,
    });
  });

  it('Codex 在加载、失败及成功缺少 planType 时均保留已有 planType', () => {
    const previous = { status: 'success', planType: 'pro', windows: [] };

    expect(
      preserveQuotaSortMetadata('codex', previous, { status: 'loading', windows: [] })
    ).toEqual({ status: 'loading', windows: [], planType: 'pro' });

    expect(
      preserveQuotaSortMetadata('codex', previous, { status: 'error', windows: [], error: 'err' })
    ).toEqual({ status: 'error', windows: [], error: 'err', planType: 'pro' });

    expect(
      preserveQuotaSortMetadata('codex', previous, { status: 'success', windows: [], planType: null })
    ).toEqual({ status: 'success', windows: [], planType: 'pro' });
  });
});

describe('antigravity recorded account problem', () => {
  const file = {
    name: 'antigravity-d.json',
    type: 'antigravity',
    credit_balance: 0,
    antigravity_quota_error: {
      status: 403,
      message: 'Verify your account to continue.',
      observed_at: '2026-12-05T15:20:00Z',
    },
  };

  it('shows the server record after a page reload', () => {
    const embedded = buildEmbeddedAntigravityQuota(file);

    expect(selectEffectiveQuota(undefined, embedded)).toMatchObject({
      status: 'error',
      errorStatus: 403,
      error: '403 Verify your account to continue.',
    });
  });

  it('keeps a successful refresh that is newer than the record', () => {
    const newer = { status: 'success', fetchedAtMs: Date.parse('2026-12-05T16:00:00Z') };

    expect(selectEffectiveQuota(newer, buildEmbeddedAntigravityQuota(file))).toBe(newer);
  });
});
