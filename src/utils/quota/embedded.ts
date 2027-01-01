/**
 * Quota snapshots the server stores on auth files, merged with the browser cache.
 */

import type { AntigravityQuotaState, AuthFileItem } from '@/types';
import { parseTimestampMs } from '@/utils/timestamp';
import { parseStoredAntigravityQuotaSummaryGroups } from './builders';
import { normalizeNumberValue } from './parsers';

export const buildEmbeddedAntigravityQuota = (
  file: AuthFileItem
): AntigravityQuotaState | undefined => {
  const creditBalance = normalizeNumberValue(file.credit_balance ?? file.creditBalance);
  const problem = file.antigravity_quota_error;
  if (problem) {
    return {
      status: 'error',
      groups: [],
      creditBalance,
      error: `${problem.status} ${problem.message}`,
      errorStatus: problem.status,
      upstreamError: true,
      fetchedAtMs: parseTimestampMs(problem.observed_at),
    };
  }
  const groups = parseStoredAntigravityQuotaSummaryGroups(file.antigravity_quota_summary);
  if (creditBalance === null && groups.length === 0) return undefined;
  const tierId =
    typeof file.subscription_tier === 'string' && file.subscription_tier.trim()
      ? file.subscription_tier.trim()
      : null;
  // The auth file is only rewritten when values change, so only the fetch time says how fresh
  // the snapshot is. A snapshot without it, or without quota groups, never replaces the cache.
  const updatedAtMs =
    groups.length > 0
      ? parseTimestampMs(file.antigravity_quota_summary_fetched_at)
      : Number.NaN;
  return {
    status: 'success',
    groups,
    creditBalance,
    tierId,
    ...(Number.isFinite(updatedAtMs) ? { fetchedAtMs: updatedAtMs } : {}),
  };
};

type TimedQuotaState = { status?: string };

export const selectEffectiveQuota = <T extends TimedQuotaState, U extends TimedQuotaState>(
  quota: T | undefined,
  embeddedQuota: U | undefined
): T | U | undefined => {
  if (!quota) return embeddedQuota;
  // A recorded server problem replaces an older successful cache like a newer snapshot does.
  if (
    !embeddedQuota ||
    quota.status !== 'success' ||
    (embeddedQuota.status !== 'success' && embeddedQuota.status !== 'error')
  ) {
    return quota;
  }
  const quotaTime =
    'observedAtMs' in quota && typeof quota.observedAtMs === 'number'
      ? quota.observedAtMs
      : 'fetchedAtMs' in quota && typeof quota.fetchedAtMs === 'number'
        ? quota.fetchedAtMs
        : 0;
  const embeddedTime =
    'fetchedAtMs' in embeddedQuota && typeof embeddedQuota.fetchedAtMs === 'number'
      ? embeddedQuota.fetchedAtMs
      : 0;
  return embeddedTime > quotaTime ? embeddedQuota : quota;
};
