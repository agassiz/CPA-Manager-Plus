/**
 * Quota configuration definitions.
 */

import React from 'react';
import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import type {
  AntigravityQuotaState,
  AntigravityQuotaWindow,
  AuthFileItem,
  ClaudeExtraUsage,
  ClaudeQuotaState,
  ClaudeQuotaWindow,
  ClineBalance,
  ClineQuotaState,
  CodexRateLimitResetCredit,
  CodexQuotaState,
  CodexQuotaWindow,
  CopilotQuotaData,
  CopilotQuotaState,
  CursorQuotaData,
  CursorQuotaState,
  DevinQuotaData,
  DevinQuotaState,
  GeminiCliQuotaBucketState,
  GeminiCliQuotaState,
  KiroQuotaState,
  KimiQuotaRow,
  KimiQuotaState,
  MetaQuotaData,
  MetaQuotaState,
  XaiBillingSummary,
  XaiQuotaState,
} from '@/types';
import { useQuotaStore } from '@/stores';
import { formatClineCredits } from '@/services/api/clineQuota';
import { buildCursorQuotaRows } from '@/services/api/cursorQuota';
import {
  normalizePlanType,
  type AntigravityQuotaData,
  resolveCodexChatgptAccountId,
  resolveCodexPlanType,
  formatQuotaResetTime,
  formatKimiResetHint,
  fetchAntigravityQuota,
  buildEmbeddedAntigravityQuota,
  fetchClaudeQuota,
  fetchClineQuota,
  fetchCodexQuota,
  fetchCopilotQuota,
  fetchCursorQuota,
  fetchDevinQuota,
  fetchGeminiCliCodeAssist,
  fetchGeminiCliQuotaBuckets,
  fetchKiroQuota,
  fetchKimiQuota,
  fetchMetaQuota,
  fetchXaiQuota,
  isAntigravityFile,
  isClaudeFile,
  isClineFile,
  isCodexFile,
  isCopilotFile,
  isCursorFile,
  isDevinFile,
  isDisabledAuthFile,
  isGeminiCliFile,
  isKiroFile,
  isKimiFile,
  isMetaFile,
  isRuntimeOnlyAuthFile,
  isXaiFile,
  resetCodexQuota,
} from '@/utils/quota';
import type { QuotaRenderHelpers } from './QuotaCard';
import styles from '@/features/quota/QuotaPage.module.scss';

type QuotaUpdater<T> = T | ((prev: T) => T);

type QuotaType =
  | 'antigravity'
  | 'claude'
  | 'cline'
  | 'codex'
  | 'copilot'
  | 'cursor'
  | 'devin'
  | 'gemini-cli'
  | 'kiro'
  | 'kimi'
  | 'meta'
  | 'xai';
export type QuotaSortMode = 'default' | 'name-asc' | 'plan-desc' | 'plan-asc';

const QUOTA_PROGRESS_HIGH_THRESHOLD = 70;
const QUOTA_PROGRESS_MEDIUM_THRESHOLD = 30;
const geminiCliSupplementaryRequestIds = new Map<string, number>();
const geminiCliSupplementaryCache = new Map<
  string,
  {
    requestId: number;
    tierLabel: string | null;
    tierId: string | null;
    creditBalance: number | null;
  }
>();

export interface QuotaStore {
  antigravityQuota: Record<string, AntigravityQuotaState>;
  claudeQuota: Record<string, ClaudeQuotaState>;
  clineQuota: Record<string, ClineQuotaState>;
  codexQuota: Record<string, CodexQuotaState>;
  copilotQuota: Record<string, CopilotQuotaState>;
  cursorQuota: Record<string, CursorQuotaState>;
  devinQuota: Record<string, DevinQuotaState>;
  geminiCliQuota: Record<string, GeminiCliQuotaState>;
  kiroQuota: Record<string, KiroQuotaState>;
  kimiQuota: Record<string, KimiQuotaState>;
  metaQuota: Record<string, MetaQuotaState>;
  xaiQuota: Record<string, XaiQuotaState>;
  setAntigravityQuota: (updater: QuotaUpdater<Record<string, AntigravityQuotaState>>) => void;
  setClaudeQuota: (updater: QuotaUpdater<Record<string, ClaudeQuotaState>>) => void;
  setClineQuota: (updater: QuotaUpdater<Record<string, ClineQuotaState>>) => void;
  setCodexQuota: (updater: QuotaUpdater<Record<string, CodexQuotaState>>) => void;
  setCopilotQuota: (updater: QuotaUpdater<Record<string, CopilotQuotaState>>) => void;
  setCursorQuota: (updater: QuotaUpdater<Record<string, CursorQuotaState>>) => void;
  setDevinQuota: (updater: QuotaUpdater<Record<string, DevinQuotaState>>) => void;
  setGeminiCliQuota: (updater: QuotaUpdater<Record<string, GeminiCliQuotaState>>) => void;
  setKiroQuota: (updater: QuotaUpdater<Record<string, KiroQuotaState>>) => void;
  setKimiQuota: (updater: QuotaUpdater<Record<string, KimiQuotaState>>) => void;
  setMetaQuota: (updater: QuotaUpdater<Record<string, MetaQuotaState>>) => void;
  setXaiQuota: (updater: QuotaUpdater<Record<string, XaiQuotaState>>) => void;
  clearQuotaCache: () => void;
}

export interface QuotaConfig<TState, TData> {
  type: QuotaType;
  i18nPrefix: string;
  cardIdleMessageKey?: string;
  filterFn: (file: AuthFileItem) => boolean;
  fetchQuota: (file: AuthFileItem, t: TFunction) => Promise<TData>;
  /** Snapshot the server stored on the auth file. */
  getEmbeddedQuota?: (file: AuthFileItem) => TState | undefined;
  resetQuota?: (file: AuthFileItem, t: TFunction) => Promise<TData>;
  canResetQuota?: (quota: TState) => boolean;
  storeSelector: (state: QuotaStore) => Record<string, TState>;
  storeSetter: keyof QuotaStore;
  buildLoadingState: () => TState;
  buildSuccessState: (data: TData) => TState;
  buildErrorState: (message: string, status?: number, upstreamError?: boolean) => TState;
  cardClassName: string;
  controlsClassName: string;
  controlClassName: string;
  gridClassName: string;
  getSearchText?: (file: AuthFileItem, quota: TState | undefined, t: TFunction) => unknown[];
  getPlanSortRank?: (file: AuthFileItem, quota: TState | undefined) => number | null;
  renderQuotaItems: (quota: TState, t: TFunction, helpers: QuotaRenderHelpers) => ReactNode;
}

const readGeminiCliSupplementarySnapshot = (
  fileName: string,
  requestId: number
): { tierLabel: string | null; tierId: string | null; creditBalance: number | null } => {
  const cached = geminiCliSupplementaryCache.get(fileName);
  if (!cached || cached.requestId !== requestId) {
    return { tierLabel: null, tierId: null, creditBalance: null };
  }

  return {
    tierLabel: cached.tierLabel,
    tierId: cached.tierId,
    creditBalance: cached.creditBalance,
  };
};

const scheduleGeminiCliSupplementaryRefresh = (
  fileName: string,
  authIndex: string,
  projectId: string,
  t: TFunction
): number => {
  const requestId = (geminiCliSupplementaryRequestIds.get(fileName) ?? 0) + 1;
  geminiCliSupplementaryRequestIds.set(fileName, requestId);
  geminiCliSupplementaryCache.delete(fileName);

  void (async () => {
    const supplementary = await fetchGeminiCliCodeAssist(authIndex, projectId, t);
    if (geminiCliSupplementaryRequestIds.get(fileName) !== requestId) {
      return;
    }

    geminiCliSupplementaryCache.set(fileName, { requestId, ...supplementary });

    useQuotaStore.getState().setGeminiCliQuota((prev) => {
      const current = prev[fileName];
      if (!current || current.status !== 'success') {
        return prev;
      }

      if (
        current.tierLabel === supplementary.tierLabel &&
        current.tierId === supplementary.tierId &&
        current.creditBalance === supplementary.creditBalance
      ) {
        return prev;
      }

      return {
        ...prev,
        [fileName]: {
          ...current,
          tierLabel: supplementary.tierLabel,
          tierId: supplementary.tierId,
          creditBalance: supplementary.creditBalance,
        },
      };
    });
  })();

  return requestId;
};

const fetchGeminiCliQuota = async (
  file: AuthFileItem,
  t: TFunction
): Promise<{
  fileName: string;
  supplementaryRequestId: number;
  buckets: GeminiCliQuotaBucketState[];
  tierLabel: string | null;
  tierId: string | null;
  creditBalance: number | null;
}> => {
  const quotaData = await fetchGeminiCliQuotaBuckets(file, t);
  const supplementaryRequestId = scheduleGeminiCliSupplementaryRefresh(
    file.name,
    quotaData.authIndex,
    quotaData.projectId,
    t
  );
  const supplementarySnapshot = readGeminiCliSupplementarySnapshot(
    file.name,
    supplementaryRequestId
  );

  return {
    fileName: file.name,
    supplementaryRequestId,
    buckets: quotaData.buckets,
    tierLabel: supplementarySnapshot.tierLabel,
    tierId: supplementarySnapshot.tierId,
    creditBalance: supplementarySnapshot.creditBalance,
  };
};

const getAntigravityWindowLabel = (window: AntigravityQuotaWindow, t: TFunction): string => {
  switch (window.window.toLowerCase()) {
    case 'weekly':
      return t('antigravity_quota.window_weekly');
    case '5h':
      return t('antigravity_quota.window_5h');
    default:
      return window.label || window.window;
  }
};

const renderAntigravityItems = (
  quota: AntigravityQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const groups = quota.groups ?? [];
  const creditBalance = quota.creditBalance ?? null;

  if (groups.length === 0 && creditBalance === null) {
    return h('div', { className: styleMap.quotaMessage }, t('antigravity_quota.empty_models'));
  }

  const renderRow = (
    key: string,
    label: string,
    remainingFraction: number,
    resetTime: string | undefined
  ) => {
    const clamped = Math.max(0, Math.min(1, remainingFraction));
    const percent = Math.round(clamped * 100);
    const resetLabel = formatQuotaResetTime(resetTime);

    return h(
      'div',
      { key, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, label),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, `${percent}%`),
          h('span', { className: styleMap.quotaReset }, resetLabel)
        )
      ),
      h(QuotaProgressBar, {
        percent,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
      })
    );
  };

  // One row per limit (weekly, 5-hour), like the native usage panel.
  const nodes = groups.flatMap((group) =>
    group.windows.map((window, index) => {
      const windowLabel = getAntigravityWindowLabel(window, t);
      const label = `${group.label} · ${windowLabel}`;
      return renderRow(
        `${group.id}:${window.id || index}`,
        window.remainingFraction <= 0
          ? t('antigravity_quota.window_exhausted', { label })
          : label,
        window.remainingFraction,
        window.resetTime
      );
    })
  );

  if (creditBalance !== null) {
    nodes.push(
      h(
        'div',
        { key: 'credits', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('antigravity_quota.credit_label')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          t('antigravity_quota.credit_amount', { count: creditBalance })
        )
      )
    );
  }

  return h(Fragment, null, ...nodes);
};

const PREMIUM_GEMINI_CLI_TIER_IDS = new Set(['g1-ultra-tier']);
const PREMIUM_CODEX_PLAN_TYPES = new Set(['pro', 'prolite', 'pro-lite', 'pro_lite']);

const getCodexPlanLabel = (planType: string | null | undefined, t: TFunction): string | null => {
  const normalized = normalizePlanType(planType);
  if (!normalized) return null;
  if (normalized === 'pro') return t('codex_quota.plan_pro');
  if (PREMIUM_CODEX_PLAN_TYPES.has(normalized) && normalized !== 'pro') {
    return t('codex_quota.plan_prolite');
  }
  if (normalized === 'plus') return t('codex_quota.plan_plus');
  if (normalized === 'team') return t('codex_quota.plan_team');
  if (normalized === 'free') return t('codex_quota.plan_free');
  return planType || normalized;
};

const getCodexEffectivePlanType = (file: AuthFileItem, quota?: CodexQuotaState): string | null =>
  quota?.planType ?? resolveCodexPlanType(file) ?? null;

const getCodexPlanSortRank = (file: AuthFileItem, quota?: CodexQuotaState): number | null => {
  const normalized = normalizePlanType(getCodexEffectivePlanType(file, quota));
  if (!normalized) return null;
  if (normalized === 'pro') return 50;
  if (PREMIUM_CODEX_PLAN_TYPES.has(normalized) && normalized !== 'pro') return 40;
  if (normalized === 'team') return 30;
  if (normalized === 'plus') return 20;
  if (normalized === 'free') return 10;
  return 0;
};

const getCodexSearchText = (
  file: AuthFileItem,
  quota: CodexQuotaState | undefined,
  t: TFunction
): unknown[] => {
  const planType = getCodexEffectivePlanType(file, quota);
  const planLabel = getCodexPlanLabel(planType, t);
  const accountId = resolveCodexChatgptAccountId(file);
  return [planType, planLabel, accountId];
};

const renderCodexItems = (
  quota: CodexQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const windows = quota.windows ?? [];
  const nodes: ReactNode[] = [];

  if (windows.length === 0) {
    nodes.push(
      h('div', { key: 'empty', className: styleMap.quotaMessage }, t('codex_quota.empty_windows'))
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...windows.map((window) => {
      const used = window.usedPercent;
      const clampedUsed = used === null ? null : Math.max(0, Math.min(100, used));
      const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
      const percentLabel = remaining === null ? '--' : `${Math.round(remaining)}%`;
      const windowLabel = window.labelKey
        ? t(window.labelKey, window.labelParams as Record<string, string | number>)
        : window.label;

      return h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, windowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            h('span', { className: styleMap.quotaReset }, window.resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

const renderGeminiCliItems = (
  quota: GeminiCliQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const buckets = quota.buckets ?? [];
  const tierLabel = quota.tierLabel ?? null;
  const tierId = quota.tierId ?? null;
  const creditBalance = quota.creditBalance ?? null;
  const isPremiumTier = tierId !== null && PREMIUM_GEMINI_CLI_TIER_IDS.has(tierId);
  const nodes: ReactNode[] = [];

  if (tierLabel) {
    const valueClass = isPremiumTier ? styleMap.premiumPlanValue : styleMap.codexPlanValue;
    nodes.push(
      h(
        'div',
        { key: 'tier', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('gemini_cli_quota.tier_label')),
        h('span', { className: valueClass }, tierLabel)
      )
    );
  }

  if (creditBalance !== null) {
    nodes.push(
      h(
        'div',
        { key: 'credits', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('gemini_cli_quota.credit_label')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          t('gemini_cli_quota.credit_amount', { count: creditBalance })
        )
      )
    );
  }

  if (buckets.length === 0) {
    nodes.push(
      h(
        'div',
        { key: 'empty', className: styleMap.quotaMessage },
        t('gemini_cli_quota.empty_buckets')
      )
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...buckets.map((bucket) => {
      const fraction = bucket.remainingFraction;
      const clamped = fraction === null ? null : Math.max(0, Math.min(1, fraction));
      const percent = clamped === null ? null : Math.round(clamped * 100);
      const percentLabel = percent === null ? '--' : `${percent}%`;
      const remainingAmountLabel =
        bucket.remainingAmount === null || bucket.remainingAmount === undefined
          ? null
          : t('gemini_cli_quota.remaining_amount', {
              count: bucket.remainingAmount,
            });
      const titleBase =
        bucket.modelIds && bucket.modelIds.length > 0 ? bucket.modelIds.join(', ') : bucket.label;
      const title = bucket.tokenType ? `${titleBase} (${bucket.tokenType})` : titleBase;

      const resetLabel = formatQuotaResetTime(bucket.resetTime);

      return h(
        'div',
        { key: bucket.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel, title }, bucket.label),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            remainingAmountLabel
              ? h('span', { className: styleMap.quotaAmount }, remainingAmountLabel)
              : null,
            h('span', { className: styleMap.quotaReset }, resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

const renderClaudeItems = (
  quota: ClaudeQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const windows = quota.windows ?? [];
  const extraUsage = quota.extraUsage ?? null;
  const planType = quota.planType ?? null;
  const nodes: ReactNode[] = [];

  if (planType) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('claude_quota.plan_label')),
        h('span', { className: styleMap.codexPlanValue }, t(`claude_quota.${planType}`))
      )
    );
  }

  if (extraUsage && extraUsage.is_enabled) {
    const usedLabel = `$${(extraUsage.used_credits / 100).toFixed(2)} / $${(extraUsage.monthly_limit / 100).toFixed(2)}`;
    nodes.push(
      h(
        'div',
        { key: 'extra', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('claude_quota.extra_usage_label')),
        h('span', { className: styleMap.codexPlanValue }, usedLabel)
      )
    );
  }

  if (windows.length === 0) {
    nodes.push(
      h('div', { key: 'empty', className: styleMap.quotaMessage }, t('claude_quota.empty_windows'))
    );
    return h(Fragment, null, ...nodes);
  }

  nodes.push(
    ...windows.map((window) => {
      const used = window.usedPercent;
      const clampedUsed = used === null ? null : Math.max(0, Math.min(100, used));
      const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
      const percentLabel = remaining === null ? '--' : `${Math.round(remaining)}%`;
      const windowLabel = window.labelKey ? t(window.labelKey) : window.label;

      return h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, windowLabel),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, percentLabel),
            h('span', { className: styleMap.quotaReset }, window.resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );

  return h(Fragment, null, ...nodes);
};

export const CLAUDE_CONFIG: QuotaConfig<
  ClaudeQuotaState,
  { windows: ClaudeQuotaWindow[]; extraUsage?: ClaudeExtraUsage | null; planType?: string | null }
> = {
  type: 'claude',
  i18nPrefix: 'claude_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isClaudeFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchClaudeQuota,
  storeSelector: (state) => state.claudeQuota,
  storeSetter: 'setClaudeQuota',
  buildLoadingState: () => ({ status: 'loading', windows: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    windows: data.windows,
    extraUsage: data.extraUsage,
    planType: data.planType,
  }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    windows: [],
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.claudeCard,
  controlsClassName: styles.claudeControls,
  controlClassName: styles.claudeControl,
  gridClassName: styles.claudeGrid,
  renderQuotaItems: renderClaudeItems,
};

export const ANTIGRAVITY_CONFIG: QuotaConfig<AntigravityQuotaState, AntigravityQuotaData> = {
  type: 'antigravity',
  i18nPrefix: 'antigravity_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isAntigravityFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchAntigravityQuota,
  getEmbeddedQuota: buildEmbeddedAntigravityQuota,
  storeSelector: (state) => state.antigravityQuota,
  storeSetter: 'setAntigravityQuota',
  buildLoadingState: () => ({ status: 'loading', groups: [] }),
  buildSuccessState: (data) => ({
    status: 'success',
    groups: data.groups,
    creditBalance: data.creditBalance,
    tierId: data.tierId,
    fetchedAtMs: Date.now(),
  }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    groups: [],
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.antigravityCard,
  controlsClassName: styles.antigravityControls,
  controlClassName: styles.antigravityControl,
  gridClassName: styles.antigravityGrid,
  renderQuotaItems: renderAntigravityItems,
};

export const CODEX_CONFIG: QuotaConfig<
  CodexQuotaState,
  {
    planType: string | null;
    rateLimitResetCreditsAvailableCount?: number | null;
    rateLimitResetCredits: CodexRateLimitResetCredit[];
    rateLimitResetCreditsError: string;
    windows: CodexQuotaWindow[];
  }
> = {
  type: 'codex',
  i18nPrefix: 'codex_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCodexFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCodexQuota,
  resetQuota: resetCodexQuota,
  canResetQuota: (quota) => quota.rateLimitResetCreditsAvailableCount != null,
  storeSelector: (state) => state.codexQuota,
  storeSetter: 'setCodexQuota',
  buildLoadingState: () => ({
    status: 'loading',
    windows: [],
    rateLimitResetCredits: [],
    rateLimitResetCreditsError: '',
  }),
  buildSuccessState: (data) => ({
    status: 'success',
    windows: data.windows,
    planType: data.planType,
    fetchedAtMs: Date.now(),
    rateLimitResetCreditsAvailableCount: data.rateLimitResetCreditsAvailableCount,
    rateLimitResetCredits: data.rateLimitResetCredits,
    rateLimitResetCreditsError: data.rateLimitResetCreditsError,
  }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    windows: [],
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.codexCard,
  controlsClassName: styles.codexControls,
  controlClassName: styles.codexControl,
  gridClassName: styles.codexGrid,
  getSearchText: getCodexSearchText,
  getPlanSortRank: getCodexPlanSortRank,
  renderQuotaItems: renderCodexItems,
};

const formatQuotaTimestamp = (value: number | null | undefined): string => {
  if (!value || !Number.isFinite(value)) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString(undefined, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const renderDevinItems = (
  quota: DevinQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const nodes: ReactNode[] = [];

  if (quota.plan) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('devin_quota.plan_label')),
        h('span', { className: styleMap.codexPlanValue }, quota.plan),
        quota.planEndMs
          ? h(
              'span',
              { className: styleMap.quotaReset },
              `${t('devin_quota.plan_end')}: ${formatQuotaTimestamp(quota.planEndMs)}`
            )
          : null
      )
    );
  }

  nodes.push(
    ...quota.windows.map((window) =>
      h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t(`devin_quota.${window.id}`)),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h(
              'span',
              { className: styleMap.quotaPercent },
              window.remainingPercent === null ? '--' : `${window.remainingPercent}%`
            ),
            h(
              'span',
              { className: styleMap.quotaReset },
              window.resetAtMs
                ? formatQuotaTimestamp(window.resetAtMs)
                : t('devin_quota.reset_unknown')
            )
          )
        ),
        h(QuotaProgressBar, {
          percent: window.remainingPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      )
    )
  );
  return h(Fragment, null, ...nodes);
};

export const DEVIN_CONFIG: QuotaConfig<DevinQuotaState, DevinQuotaData> = {
  type: 'devin',
  i18nPrefix: 'devin_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isDevinFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchDevinQuota,
  storeSelector: (state) => state.devinQuota,
  storeSetter: 'setDevinQuota',
  buildLoadingState: () => ({
    status: 'loading',
    windows: [],
    observedAtMs: null,
    plan: null,
    planStartMs: null,
    planEndMs: null,
  }),
  buildSuccessState: (data) => ({ status: 'success', ...data }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    windows: [],
    observedAtMs: null,
    plan: null,
    planStartMs: null,
    planEndMs: null,
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  getSearchText: (_file, quota) => [quota?.plan],
  renderQuotaItems: renderDevinItems,
};

const renderClineItems = (
  quota: ClineQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap } = helpers;
  const { createElement: h } = React;
  if (!quota.balance) {
    return h('div', { className: styleMap.quotaMessage }, t('cline_quota.empty_data'));
  }
  return h(
    'div',
    { key: 'balance', className: styleMap.codexPlan },
    h('span', { className: styleMap.codexPlanLabel }, t('cline_quota.balance_label')),
    h('span', { className: styleMap.codexPlanValue }, formatClineCredits(quota.balance))
  );
};

export const CLINE_CONFIG: QuotaConfig<ClineQuotaState, ClineBalance> = {
  type: 'cline',
  i18nPrefix: 'cline_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isClineFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchClineQuota,
  storeSelector: (state) => state.clineQuota,
  storeSetter: 'setClineQuota',
  buildLoadingState: () => ({ status: 'loading', balance: null }),
  buildSuccessState: (balance) => ({ status: 'success', balance }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    balance: null,
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderClineItems,
};

const renderCopilotItems = (
  quota: CopilotQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;
  const data = quota.data;
  if (!data) {
    return h('div', { className: styleMap.quotaMessage }, t('copilot_quota.unavailable'));
  }

  const percent = Number(data.percentRemaining.toFixed(1));
  return h(
    'div',
    { key: 'premium', className: styleMap.quotaRow },
    h(
      'div',
      { className: styleMap.quotaRowHeader },
      h('span', { className: styleMap.quotaModel }, t('copilot_quota.premium')),
      h(
        'div',
        { className: styleMap.quotaMeta },
        h('span', { className: styleMap.quotaPercent }, t('copilot_quota.remaining', { percent })),
        h('span', { className: styleMap.quotaAmount }, `${data.remaining} / ${data.entitlement}`)
      )
    ),
    h(QuotaProgressBar, {
      percent,
      highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
      mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
    })
  );
};

export const COPILOT_CONFIG: QuotaConfig<CopilotQuotaState, CopilotQuotaData> = {
  type: 'copilot',
  i18nPrefix: 'copilot_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCopilotFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCopilotQuota,
  storeSelector: (state) => state.copilotQuota,
  storeSetter: 'setCopilotQuota',
  buildLoadingState: () => ({ status: 'loading' }),
  buildSuccessState: (data) => ({ status: 'success', data }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderCopilotItems,
};

const renderCursorItems = (
  quota: CursorQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const data = quota.data;
  if (!data) {
    return h('div', { className: styleMap.quotaMessage }, t('cursor_quota.empty_data'));
  }

  const nodes: ReactNode[] = [];
  if (data.planName) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('cursor_quota.plan')),
        h('span', { className: styleMap.codexPlanValue }, data.planName)
      )
    );
  }
  nodes.push(
    ...buildCursorQuotaRows(data).map((row) =>
      h(
        'div',
        { key: row.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t(`cursor_quota.${row.id}`)),
          h(
            'div',
            { className: styleMap.quotaMeta },
            row.remainingPercent === null
              ? null
              : h(
                  'span',
                  { className: styleMap.quotaPercent },
                  t('cursor_quota.remaining', { percent: row.remainingPercent })
                ),
            row.amount ? h('span', { className: styleMap.quotaAmount }, row.amount) : null,
            !row.amount && data.resetAtMs
              ? h('span', { className: styleMap.quotaReset }, formatQuotaTimestamp(data.resetAtMs))
              : null
          )
        ),
        row.remainingPercent === null
          ? null
          : h(QuotaProgressBar, {
              percent: row.remainingPercent,
              highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
              mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
            })
      )
    )
  );
  return h(Fragment, null, ...nodes);
};

export const CURSOR_CONFIG: QuotaConfig<CursorQuotaState, CursorQuotaData> = {
  type: 'cursor',
  i18nPrefix: 'cursor_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isCursorFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchCursorQuota,
  storeSelector: (state) => state.cursorQuota,
  storeSetter: 'setCursorQuota',
  buildLoadingState: () => ({ status: 'loading' }),
  buildSuccessState: (data) => ({ status: 'success', data }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  getSearchText: (_file, quota) => [quota?.data?.planName],
  renderQuotaItems: renderCursorItems,
};

const renderMetaItems = (
  quota: MetaQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const data = quota.data;
  if (!data) {
    return h('div', { className: styleMap.quotaMessage }, t('meta_quota.empty_data'));
  }

  const nodes: ReactNode[] = [];
  if (data.planName || data.isSubscriptionActive !== undefined) {
    nodes.push(
      h(
        'div',
        { key: 'plan', className: styleMap.codexPlan },
        data.planName ? h('span', { className: styleMap.codexPlanValue }, data.planName) : null,
        data.isSubscriptionActive !== undefined
          ? h(
              'span',
              { className: styleMap.codexPlanValue },
              t(data.isSubscriptionActive ? 'meta_quota.active' : 'meta_quota.inactive')
            )
          : null
      )
    );
  }

  nodes.push(
    ...data.windows.map((window) => {
      const remaining = window.usedPercent === null ? null : 100 - window.usedPercent;
      const label =
        window.id === 'window' && window.durationMinutes
          ? t('meta_quota.window_duration', { minutes: window.durationMinutes })
          : t(`meta_quota.${window.id}`);
      return h(
        'div',
        { key: window.id, className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, label),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h(
              'span',
              { className: styleMap.quotaPercent },
              remaining === null ? '--' : `${Number(remaining.toFixed(1))}%`
            ),
            h(
              'span',
              { className: styleMap.quotaReset },
              window.resetAt ? formatQuotaTimestamp(window.resetAt * 1000) : t('meta_quota.unknown')
            )
          )
        ),
        h(QuotaProgressBar, {
          percent: remaining,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      );
    })
  );
  return h(Fragment, null, ...nodes);
};

export const META_CONFIG: QuotaConfig<MetaQuotaState, MetaQuotaData> = {
  type: 'meta',
  i18nPrefix: 'meta_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isMetaFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchMetaQuota,
  storeSelector: (state) => state.metaQuota,
  storeSetter: 'setMetaQuota',
  buildLoadingState: () => ({ status: 'loading' }),
  buildSuccessState: (data) => ({ status: 'success', data }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  getSearchText: (_file, quota) => [quota?.data?.planName],
  renderQuotaItems: renderMetaItems,
};

export const GEMINI_CLI_CONFIG: QuotaConfig<
  GeminiCliQuotaState,
  {
    fileName: string;
    supplementaryRequestId: number;
    buckets: GeminiCliQuotaBucketState[];
    tierLabel: string | null;
    tierId: string | null;
    creditBalance: number | null;
  }
> = {
  type: 'gemini-cli',
  i18nPrefix: 'gemini_cli_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) =>
    isGeminiCliFile(file) && !isRuntimeOnlyAuthFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchGeminiCliQuota,
  storeSelector: (state) => state.geminiCliQuota,
  storeSetter: 'setGeminiCliQuota',
  buildLoadingState: () => ({
    status: 'loading',
    buckets: [],
    tierLabel: null,
    tierId: null,
    creditBalance: null,
  }),
  buildSuccessState: (data) => {
    const supplementarySnapshot = readGeminiCliSupplementarySnapshot(
      data.fileName,
      data.supplementaryRequestId
    );

    return {
      status: 'success',
      buckets: data.buckets,
      tierLabel: supplementarySnapshot.tierLabel ?? data.tierLabel,
      tierId: supplementarySnapshot.tierId ?? data.tierId,
      creditBalance: supplementarySnapshot.creditBalance ?? data.creditBalance,
    };
  },
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    buckets: [],
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.geminiCliCard,
  controlsClassName: styles.geminiCliControls,
  controlClassName: styles.geminiCliControl,
  gridClassName: styles.geminiCliGrid,
  renderQuotaItems: renderGeminiCliItems,
};

const renderKimiItems = (
  quota: KimiQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;
  const rows = quota.rows ?? [];

  if (rows.length === 0) {
    return h('div', { className: styleMap.quotaMessage }, t('kimi_quota.empty_data'));
  }

  return rows.map((row) => {
    const limit = row.limit;
    const used = row.used;
    const remaining =
      limit > 0
        ? Math.max(0, Math.min(100, Math.round(((limit - used) / limit) * 100)))
        : used > 0
          ? 0
          : null;
    const percentLabel = remaining === null ? '--' : `${remaining}%`;
    const rowLabel = row.labelKey
      ? t(row.labelKey, (row.labelParams ?? {}) as Record<string, string | number>)
      : (row.label ?? '');
    const resetLabel = formatKimiResetHint(t, row.resetHint);

    return h(
      'div',
      { key: row.id, className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h('span', { className: styleMap.quotaModel }, rowLabel),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, percentLabel),
          limit > 0 ? h('span', { className: styleMap.quotaAmount }, `${used} / ${limit}`) : null,
          resetLabel ? h('span', { className: styleMap.quotaReset }, resetLabel) : null
        )
      ),
      h(QuotaProgressBar, {
        percent: remaining,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
      })
    );
  });
};

export const KIMI_CONFIG: QuotaConfig<KimiQuotaState, KimiQuotaRow[]> = {
  type: 'kimi',
  i18nPrefix: 'kimi_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isKimiFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchKimiQuota,
  storeSelector: (state) => state.kimiQuota,
  storeSetter: 'setKimiQuota',
  buildLoadingState: () => ({ status: 'loading', rows: [] }),
  buildSuccessState: (rows) => ({ status: 'success', rows }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    rows: [],
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kiroCard,
  controlsClassName: styles.kiroControls,
  controlClassName: styles.kiroControl,
  gridClassName: styles.kiroGrid,
  renderQuotaItems: renderKimiItems,
};

const formatKiroResetTime = (timestamp: number | undefined): string => {
  if (!timestamp) return '-';
  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return '-';
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
};

const formatKiroNumber = (value: number | null | undefined, digits = 2): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: digits,
  }).format(value);
};

const renderKiroItems = (
  quota: KiroQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h, Fragment } = React;
  const nodes: ReactNode[] = [];

  if (quota.subscriptionTitle) {
    nodes.push(
      h(
        'div',
        { key: 'subscription', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('kiro_quota.subscription_label')),
        h('span', { className: styleMap.codexPlanValue }, quota.subscriptionTitle)
      )
    );
  }

  if (quota.overageStatus) {
    const enabled = quota.overageStatus.toUpperCase() === 'ENABLED';
    nodes.push(
      h(
        'div',
        { key: 'overage-status', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('kiro_quota.overage_status')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          enabled ? t('kiro_quota.overage_enabled') : t('kiro_quota.overage_disabled')
        )
      )
    );
  }

  if (quota.overageQuota) {
    const overage = quota.overageQuota;
    const unitLabel =
      overage.unitLabel && !/^credits?$/i.test(overage.unitLabel)
        ? overage.unitLabel
        : t('kiro_quota.overage_unit');
    const used = Math.max(0, overage.currentOverages ?? 0);
    const cap = Math.max(0, overage.cap ?? 0);
    const remaining = Math.max(0, cap - used);
    const remainingPercent =
      cap > 0 ? Math.max(0, Math.min(100, Math.round((remaining / cap) * 100))) : null;
    const amountLabel =
      overage.currentOverages === null && overage.cap === null
        ? '-'
        : `${formatKiroNumber(remaining)} / ${cap > 0 ? formatKiroNumber(cap, 0) : '-'} ${unitLabel}`;

    nodes.push(
      h(
        'div',
        { key: 'overage-usage', className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t('kiro_quota.overage_usage')),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h(
              'span',
              { className: styleMap.quotaPercent },
              remainingPercent === null ? '--' : `${remainingPercent}%`
            ),
            h('span', { className: styleMap.quotaAmount }, amountLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent: remainingPercent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      )
    );
  }

  if (quota.baseQuota) {
    const { used, limit, resetTime } = quota.baseQuota;
    const remaining = Math.max(0, limit - used);
    const percent = limit > 0 ? Math.round((remaining / limit) * 100) : 0;
    const resetLabel = formatKiroResetTime(resetTime);

    nodes.push(
      h(
        'div',
        { key: 'base', className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h('span', { className: styleMap.quotaModel }, t('kiro_quota.base_quota')),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, `${percent}%`),
            h('span', { className: styleMap.quotaAmount }, `${remaining.toFixed(1)}/${limit}`),
            h('span', { className: styleMap.quotaReset }, resetLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      )
    );
  }

  if (quota.freeTrialQuota) {
    const { used, limit, expiry, status } = quota.freeTrialQuota;
    const remaining = Math.max(0, limit - used);
    const percent = limit > 0 ? Math.round((remaining / limit) * 100) : 0;
    const isActive = status.toUpperCase() === 'ACTIVE';
    const statusLabel = isActive ? t('kiro_quota.trial_active') : t('kiro_quota.trial_expired');
    const expiryLabel = formatKiroResetTime(expiry);

    nodes.push(
      h(
        'div',
        { key: 'trial', className: styleMap.quotaRow },
        h(
          'div',
          { className: styleMap.quotaRowHeader },
          h(
            'span',
            { className: styleMap.quotaModel },
            `${t('kiro_quota.free_trial')} (${statusLabel})`
          ),
          h(
            'div',
            { className: styleMap.quotaMeta },
            h('span', { className: styleMap.quotaPercent }, `${percent}%`),
            h('span', { className: styleMap.quotaAmount }, `${remaining.toFixed(1)}/${limit}`),
            h('span', { className: styleMap.quotaReset }, expiryLabel)
          )
        ),
        h(QuotaProgressBar, {
          percent,
          highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
          mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
        })
      )
    );
  }

  if (nodes.length === 0) {
    return h('div', { className: styleMap.quotaMessage }, t('kiro_quota.empty'));
  }

  return h(Fragment, null, ...nodes);
};

export const KIRO_CONFIG: QuotaConfig<
  KiroQuotaState,
  Awaited<ReturnType<typeof fetchKiroQuota>>
> = {
  type: 'kiro',
  i18nPrefix: 'kiro_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isKiroFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchKiroQuota,
  storeSelector: (state) => state.kiroQuota,
  storeSetter: 'setKiroQuota',
  buildLoadingState: () => ({
    status: 'loading',
    subscriptionTitle: null,
    baseQuota: null,
    freeTrialQuota: null,
    overageQuota: null,
    overageStatus: null,
  }),
  buildSuccessState: (data) => ({
    status: 'success',
    subscriptionTitle: data.subscriptionTitle,
    baseQuota: data.baseQuota,
    freeTrialQuota: data.freeTrialQuota,
    overageQuota: data.overageQuota,
    overageStatus: data.overageStatus,
  }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    subscriptionTitle: null,
    baseQuota: null,
    freeTrialQuota: null,
    overageQuota: null,
    overageStatus: null,
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderKiroItems,
};

const formatXaiCurrency = (value: number | null): string => {
  if (value === null) return '--';
  return `$${(value / 100).toFixed(2)}`;
};

const renderXaiItems = (
  quota: XaiQuotaState,
  t: TFunction,
  helpers: QuotaRenderHelpers
): ReactNode => {
  const { styles: styleMap, QuotaProgressBar } = helpers;
  const { createElement: h } = React;
  const billing = quota.billing;

  if (!billing) {
    return h('div', { className: styleMap.quotaMessage }, t('xai_quota.empty_data'));
  }

  const usedPercent = billing.usedPercent;
  const clampedUsed = usedPercent === null ? null : Math.max(0, Math.min(100, usedPercent));
  const remaining = clampedUsed === null ? null : Math.max(0, Math.min(100, 100 - clampedUsed));
  const percentLabel = remaining === null ? '--' : `${Math.round(remaining)}%`;
  const amountLabel = billing.usesIncludedUsage
    ? t('xai_quota.included_usage', {
        used: usedPercent === null ? '--' : `${Math.round(usedPercent)}%`,
      })
    : t('xai_quota.usage_amount', {
        used: formatXaiCurrency(billing.usedCents),
        limit: formatXaiCurrency(billing.monthlyLimitCents),
      });
  const resetLabel = billing.billingPeriodEnd
    ? formatQuotaResetTime(billing.billingPeriodEnd)
    : t('xai_quota.reset_unknown');

  const nodes: ReactNode[] = [
    h(
      'div',
      { key: 'billing', className: styleMap.quotaRow },
      h(
        'div',
        { className: styleMap.quotaRowHeader },
        h(
          'span',
          { className: styleMap.quotaModel },
          t(
            billing.usesIncludedUsage ? 'xai_quota.included_usage_label' : 'xai_quota.monthly_limit'
          )
        ),
        h(
          'div',
          { className: styleMap.quotaMeta },
          h('span', { className: styleMap.quotaPercent }, percentLabel),
          h('span', { className: styleMap.quotaAmount }, amountLabel),
          h('span', { className: styleMap.quotaReset }, resetLabel)
        )
      ),
      h(QuotaProgressBar, {
        percent: remaining,
        highThreshold: QUOTA_PROGRESS_HIGH_THRESHOLD,
        mediumThreshold: QUOTA_PROGRESS_MEDIUM_THRESHOLD,
      })
    ),
  ];

  if (billing.onDemandCapCents !== null) {
    nodes.push(
      h(
        'div',
        { key: 'on-demand-cap', className: styleMap.codexPlan },
        h('span', { className: styleMap.codexPlanLabel }, t('xai_quota.on_demand_cap')),
        h(
          'span',
          { className: styleMap.codexPlanValue },
          formatXaiCurrency(billing.onDemandCapCents)
        )
      )
    );
  }

  return h(React.Fragment, null, ...nodes);
};

export const XAI_CONFIG: QuotaConfig<XaiQuotaState, XaiBillingSummary> = {
  type: 'xai',
  i18nPrefix: 'xai_quota',
  cardIdleMessageKey: 'quota_management.card_idle_hint',
  filterFn: (file) => isXaiFile(file) && !isDisabledAuthFile(file),
  fetchQuota: fetchXaiQuota,
  storeSelector: (state) => state.xaiQuota,
  storeSetter: 'setXaiQuota',
  buildLoadingState: () => ({ status: 'loading', billing: null }),
  buildSuccessState: (billing) => ({ status: 'success', billing }),
  buildErrorState: (message, status, upstreamError) => ({
    status: 'error',
    billing: null,
    error: message,
    errorStatus: status,
    upstreamError,
  }),
  cardClassName: styles.kimiCard,
  controlsClassName: styles.kimiControls,
  controlClassName: styles.kimiControl,
  gridClassName: styles.kimiGrid,
  renderQuotaItems: renderXaiItems,
};
