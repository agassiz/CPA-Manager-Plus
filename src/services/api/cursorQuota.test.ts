import { describe, expect, it } from 'vitest';
import { buildCursorQuotaRows, parseCursorPlanName, parseCursorUsage } from './cursorQuota';

const usage = (planUsage: unknown, extra: Record<string, unknown> = {}) => ({
  billingCycleStart: '1795333076119',
  billingCycleEnd: '1797925076119',
  enabled: true,
  planUsage,
  ...extra,
});

describe('Cursor usage response', () => {
  it('reads a personal plan with model pools and a spend limit', () => {
    expect(
      parseCursorUsage(
        usage(
          { totalPercentUsed: 25, autoPercentUsed: 20, apiPercentUsed: 40, limit: 40000 },
          { spendLimitUsage: { individualLimit: 50000, individualRemaining: 38000 } }
        )
      )
    ).toEqual({
      windows: [
        { id: 'total', usedPercent: 25 },
        { id: 'cursor_models', usedPercent: 20 },
        { id: 'other_models', usedPercent: 40 },
      ],
      onDemand: { usedCents: 12000, limitCents: 50000 },
      resetAtMs: 1797925076119,
    });
  });

  it('shows one pool for a plan merged with Grok, where the first pool repeats the total', () => {
    expect(
      parseCursorUsage(
        usage(
          { autoPercentUsed: 0.108, totalPercentUsed: 0.108 },
          { spendLimitUsage: { limitType: 'user' } }
        )
      )
    ).toMatchObject({ windows: [{ id: 'total', usedPercent: 0.108 }], onDemand: null });
  });

  it('derives the total from the allowance only for personal plans', () => {
    expect(parseCursorUsage(usage({ limit: '2000', remaining: '500' }))?.windows).toEqual([
      { id: 'total', usedPercent: 75 },
    ]);
    expect(parseCursorUsage(usage({ limit: 2000, totalSpend: 0 }))?.windows).toEqual([
      { id: 'total', usedPercent: 0 },
    ]);
    expect(
      parseCursorUsage(
        usage({ limit: 2000, remaining: 500 }, { spendLimitUsage: { limitType: 'team' } })
      )
    ).toBeNull();
  });

  it('reads the pooled spend of a team without an individual limit', () => {
    expect(
      parseCursorUsage(
        usage(
          { totalPercentUsed: 7 },
          { spendLimitUsage: { pooledLimit: 20000, pooledUsed: 1500 } }
        )
      )?.onDemand
    ).toEqual({ usedCents: 1500, limitCents: 20000 });
  });

  it('does not invent usage for values the response leaves out', () => {
    expect(parseCursorUsage(usage({ limit: 2000 }))).toBeNull();
    expect(
      parseCursorUsage(usage({ totalPercentUsed: 50, autoPercentUsed: 0, apiPercentUsed: 0 }))
        ?.windows
    ).toEqual([{ id: 'total', usedPercent: 50 }]);
    expect(
      parseCursorUsage(
        usage({ totalPercentUsed: 50 }, { spendLimitUsage: { individualLimit: 500 } })
      )?.onDemand
    ).toBeNull();
    for (const body of [
      null,
      'text',
      {},
      usage({}),
      usage(undefined),
      usage({ totalPercentUsed: 'many' }),
      usage({ totalPercentUsed: -1 }),
      { ...usage({ totalPercentUsed: 10 }), enabled: false },
    ]) {
      expect(parseCursorUsage(body)).toBeNull();
    }
  });

  it('reads the plan name', () => {
    expect(parseCursorPlanName({ planInfo: { planName: ' Ultra ' } })).toBe('Ultra');
    for (const body of [null, {}, { planInfo: {} }, { planInfo: { planName: '' } }]) {
      expect(parseCursorPlanName(body)).toBeNull();
    }
  });
});

describe('Cursor quota rows', () => {
  it('turns used into remaining percents and formats spending', () => {
    expect(
      buildCursorQuotaRows({
        planName: 'Pro',
        windows: [
          { id: 'total', usedPercent: 33.333 },
          { id: 'other_models', usedPercent: 130 },
        ],
        onDemand: { usedCents: 1234, limitCents: 5000 },
        resetAtMs: null,
      })
    ).toEqual([
      { id: 'total', remainingPercent: 66.7, amount: null },
      { id: 'other_models', remainingPercent: 0, amount: null },
      { id: 'on_demand', remainingPercent: 75.3, amount: '$12.34 / $50.00' },
    ]);
  });

  it('shows spending without a limit as an amount only', () => {
    expect(
      buildCursorQuotaRows({
        planName: null,
        windows: [],
        onDemand: { usedCents: 250, limitCents: null },
        resetAtMs: null,
      })
    ).toEqual([{ id: 'on_demand', remainingPercent: null, amount: '$2.50' }]);
  });
});
