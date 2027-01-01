/**
 * Generic quota card component.
 */

import { useState, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { AuthFileItem, ResolvedTheme, ThemeColors } from '@/types';
import { TYPE_COLORS, resolveAntigravityFileTierBadge } from '@/utils/quota';
import {
  QuotaProgressBar,
  type QuotaProgressBarProps,
} from '@/features/authFiles/components/QuotaProgressBar';
import { Button } from '@/components/ui/Button';
import { IconRefreshCw } from '@/components/ui/icons';
import styles from '@/features/authFiles/AuthFilesPage.module.scss';

type QuotaStatus = 'idle' | 'loading' | 'success' | 'error';

export interface QuotaStatusState {
  status: QuotaStatus;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export type { QuotaProgressBarProps };

export interface QuotaRenderHelpers {
  styles: typeof styles;
  QuotaProgressBar: (props: QuotaProgressBarProps) => ReactElement;
}

interface QuotaCardProps<TState extends QuotaStatusState> {
  item: AuthFileItem;
  quota?: TState;
  resolvedTheme: ResolvedTheme;
  i18nPrefix: string;
  cardIdleMessageKey?: string;
  cardClassName: string;
  defaultType: string;
  canRefresh?: boolean;
  onRefresh?: () => void;
  resetQuotaAction?: ReactNode;
  renderQuotaItems: (quota: TState, t: TFunction, helpers: QuotaRenderHelpers) => ReactNode;
}

export function QuotaCard<TState extends QuotaStatusState>({
  item,
  quota,
  resolvedTheme,
  i18nPrefix,
  cardIdleMessageKey,
  cardClassName,
  defaultType,
  canRefresh = false,
  onRefresh,
  resetQuotaAction,
  renderQuotaItems
}: QuotaCardProps<TState>) {
  const { t } = useTranslation();

  const displayType = item.type || item.provider || defaultType;
  const typeColorKey = String(displayType).trim().toLowerCase().replace(/_/g, '-');
  const normalizedTypeColorKey =
    typeColorKey === 'x-ai' || typeColorKey === 'grok' ? 'xai' : typeColorKey;
  const typeColorSet = TYPE_COLORS[normalizedTypeColorKey] || TYPE_COLORS.unknown;
  const typeColor: ThemeColors =
    resolvedTheme === 'dark' && typeColorSet.dark ? typeColorSet.dark : typeColorSet.light;

  const quotaStatus = quota?.status ?? 'idle';
  // While a refresh runs, keep showing the last loaded quota (dimmed) so the card keeps its height.
  const [lastSuccessQuota, setLastSuccessQuota] = useState<TState | undefined>(undefined);
  if (quota?.status === 'success' && quota !== lastSuccessQuota) {
    setLastSuccessQuota(quota);
  }
  const refreshingQuota = quotaStatus === 'loading' ? lastSuccessQuota : undefined;
  const tierBadge =
    defaultType === 'antigravity'
      ? resolveAntigravityFileTierBadge(item, quota as { tierId?: string | null } | undefined)
      : null;
  const quotaErrorMessage = resolveQuotaErrorMessage(
    t,
    quota?.errorStatus,
    quota?.error || t('common.unknown_error'),
    quota?.upstreamError
  );
  const idleMessageKey = onRefresh ? `${i18nPrefix}.idle` : (cardIdleMessageKey ?? `${i18nPrefix}.idle`);

  const getTypeLabel = (type: string): string => {
    const key = `auth_files.filter_${type}`;
    const translated = t(key);
    if (translated !== key) return translated;
    if (type.toLowerCase() === 'iflow') return 'iFlow';
    return type.charAt(0).toUpperCase() + type.slice(1);
  };

  return (
    <div className={`${styles.fileCard} ${cardClassName}`}>
      <div className={styles.fileCardMain}>
        <div className={styles.cardHeader}>
          <div className={styles.cardHeaderContent}>
            <div className={styles.cardBadgeRow}>
              <span
                className={styles.typeBadge}
                style={{
                  backgroundColor: typeColor.bg,
                  color: typeColor.text,
                  ...(typeColor.border ? { border: typeColor.border } : {}),
                }}
              >
                {getTypeLabel(displayType)}
              </span>
              {tierBadge && (
                <span className={`${styles.stateBadge} ${styles.antigravityTierBadge}`}>
                  {tierBadge}
                </span>
              )}
            </div>
            <span className={styles.fileName} title={item.name}>
              {item.name}
            </span>
          </div>
        </div>

        <div className={styles.cardInsights}>
          <div
            className={
              refreshingQuota
                ? `${styles.quotaSection} ${styles.quotaSectionRefreshing}`
                : styles.quotaSection
            }
            aria-busy={quotaStatus === 'loading'}
          >
            {refreshingQuota ? (
              renderQuotaItems(refreshingQuota, t, { styles, QuotaProgressBar })
            ) : quotaStatus === 'loading' ? (
              <div className={styles.quotaMessage}>{t(`${i18nPrefix}.loading`)}</div>
            ) : quotaStatus === 'idle' ? (
              onRefresh ? (
                <button
                  type="button"
                  className={`${styles.quotaMessage} ${styles.quotaMessageAction}`}
                  onClick={onRefresh}
                  disabled={!canRefresh}
                >
                  {t(idleMessageKey)}
                </button>
              ) : (
                <div className={styles.quotaMessage}>{t(idleMessageKey)}</div>
              )
            ) : quotaStatus === 'error' ? (
              <div className={styles.quotaError}>
                {t(`${i18nPrefix}.load_failed`, {
                  message: quotaErrorMessage,
                })}
              </div>
            ) : quota ? (
              renderQuotaItems(quota, t, { styles, QuotaProgressBar })
            ) : (
              <div className={styles.quotaMessage}>{t(idleMessageKey)}</div>
            )}
          </div>
        </div>

        {(resetQuotaAction || onRefresh) && (
          <div className={styles.cardActions}>
            <div className={styles.cardActionsMain}>
              <div className={styles.cardUtilityActions}>
                {onRefresh && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className={styles.iconButton}
                    onClick={onRefresh}
                    disabled={!canRefresh || quotaStatus === 'loading'}
                    loading={quotaStatus === 'loading'}
                    title={t('auth_files.quota_refresh_single')}
                    aria-label={t('auth_files.quota_refresh_single')}
                  >
                    {quotaStatus !== 'loading' && (
                      <IconRefreshCw className={styles.actionIcon} size={16} />
                    )}
                  </Button>
                )}
                {resetQuotaAction}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const resolveQuotaErrorMessage = (
  t: TFunction,
  status: number | undefined,
  fallback: string,
  upstreamError?: boolean
): string => {
  // A 404/403 from the management API itself (old CPA missing endpoints) maps to
  // canned hints. The same codes coming from the official upstream through the
  // api-call passthrough describe the provider network, so show the real error.
  if (status === 404 && !upstreamError) return t('common.quota_update_required');
  if (status === 403 && !upstreamError) return t('common.quota_check_credential');
  return fallback;
};
