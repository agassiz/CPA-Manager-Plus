import type { CursorOnDemandUsage, CursorQuotaData, CursorQuotaWindow } from '@/types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

// Connect JSON encodes 64-bit integers as strings, so cents and timestamps arrive in both forms.
const readAmount = (value: unknown): number | null => {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const readSpent = (used: unknown, remaining: unknown, limit: number | null): number | null => {
  const reported = readAmount(used);
  if (reported !== null) return reported;
  const left = readAmount(remaining);
  return left === null || limit === null ? null : Math.max(0, limit - left);
};

const readTotalPercent = (plan: Record<string, unknown>, isTeamPlan: boolean): number | null => {
  const reported = readAmount(plan.totalPercentUsed);
  // Team seats keep reporting an old dollar allowance that says nothing about their real limit.
  if (reported !== null || isTeamPlan) return reported;
  const limit = readAmount(plan.limit);
  const spent = readSpent(plan.totalSpend, plan.remaining, limit);
  return limit && spent !== null ? (spent / limit) * 100 : null;
};

const readModelPools = (
  plan: Record<string, unknown>,
  totalPercent: number | null
): CursorQuotaWindow[] => {
  const cursorModels = readAmount(plan.autoPercentUsed);
  const otherModels = readAmount(plan.apiPercentUsed);
  // A plan with one shared pool reports only the first value, which repeats the total.
  if (cursorModels === null || otherModels === null) return [];
  // Two empty pools next to a used total mean that the plan does not meter pools.
  if (cursorModels === 0 && otherModels === 0 && totalPercent) return [];
  return [
    { id: 'cursor_models', usedPercent: cursorModels },
    { id: 'other_models', usedPercent: otherModels },
  ];
};

const readOnDemand = (spending: Record<string, unknown>): CursorOnDemandUsage | null => {
  const scope =
    readAmount(spending.individualLimit) === null && readAmount(spending.pooledLimit)
      ? 'pooled'
      : 'individual';
  const limitCents = readAmount(spending[`${scope}Limit`]);
  const usedCents = readSpent(spending[`${scope}Used`], spending[`${scope}Remaining`], limitCents);
  if (usedCents === null || (!limitCents && !usedCents)) return null;
  return { usedCents, limitCents: limitCents || null };
};

/**
 * Reads the plan usage from `DashboardService/GetCurrentPeriodUsage`. Values the response does
 * not report are left out instead of being shown as unused; null means it reports no usage at all.
 */
export function parseCursorUsage(body: unknown): Omit<CursorQuotaData, 'planName'> | null {
  if (!isRecord(body) || body.enabled === false || !isRecord(body.planUsage)) return null;
  const spending = isRecord(body.spendLimitUsage) ? body.spendLimitUsage : {};
  const isTeamPlan = spending.limitType === 'team' || Boolean(readAmount(spending.pooledLimit));
  const totalPercent = readTotalPercent(body.planUsage, isTeamPlan);
  const windows: CursorQuotaWindow[] = [
    ...(totalPercent === null ? [] : [{ id: 'total' as const, usedPercent: totalPercent }]),
    ...readModelPools(body.planUsage, totalPercent),
  ];
  const onDemand = readOnDemand(spending);
  if (windows.length === 0 && !onDemand) return null;
  return { windows, onDemand, resetAtMs: readAmount(body.billingCycleEnd) || null };
}

/** Reads the plan name from `DashboardService/GetPlanInfo`. */
export function parseCursorPlanName(body: unknown): string | null {
  const plan = isRecord(body) && isRecord(body.planInfo) ? body.planInfo.planName : null;
  return typeof plan === 'string' && plan.trim() ? plan.trim() : null;
}

export type CursorQuotaRow = {
  id: CursorQuotaWindow['id'] | 'on_demand';
  /** Null when there is no limit to compare the usage with. */
  remainingPercent: number | null;
  /** Spent and allowed dollars, for usage billed beyond the plan. */
  amount: string | null;
};

const formatUsd = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const toRemainingPercent = (usedPercent: number): number =>
  Number(Math.max(0, 100 - usedPercent).toFixed(1));

/** Display rows shared by the quota card, the credential card and the credential table. */
export function buildCursorQuotaRows(data: CursorQuotaData): CursorQuotaRow[] {
  const rows: CursorQuotaRow[] = data.windows.map((window) => ({
    id: window.id,
    remainingPercent: toRemainingPercent(window.usedPercent),
    amount: null,
  }));
  if (data.onDemand) {
    const { usedCents, limitCents } = data.onDemand;
    rows.push({
      id: 'on_demand',
      remainingPercent: limitCents ? toRemainingPercent((usedCents / limitCents) * 100) : null,
      amount: limitCents
        ? `${formatUsd(usedCents)} / ${formatUsd(limitCents)}`
        : formatUsd(usedCents),
    });
  }
  return rows;
}
