/**
 * Quota management types.
 */

// Theme types
export type ThemeColors = { bg: string; text: string; border?: string };
export type TypeColorSet = { light: ThemeColors; dark?: ThemeColors };
export type ResolvedTheme = 'light' | 'dark';

// API payload types
export interface GeminiCliQuotaBucket {
  modelId?: string;
  model_id?: string;
  tokenType?: string;
  token_type?: string;
  remainingFraction?: number | string;
  remaining_fraction?: number | string;
  remainingAmount?: number | string;
  remaining_amount?: number | string;
  resetTime?: string;
  reset_time?: string;
}

export interface GeminiCliQuotaPayload {
  buckets?: GeminiCliQuotaBucket[];
}

export interface GeminiCliCredits {
  creditType?: string;
  credit_type?: string;
  creditAmount?: string | number;
  credit_amount?: string | number;
}

export interface GeminiCliUserTier {
  id?: string;
  name?: string;
  description?: string;
  availableCredits?: GeminiCliCredits[];
  available_credits?: GeminiCliCredits[];
}

export interface GeminiCliCodeAssistPayload {
  currentTier?: GeminiCliUserTier | null;
  current_tier?: GeminiCliUserTier | null;
  paidTier?: GeminiCliUserTier | null;
  paid_tier?: GeminiCliUserTier | null;
}

export interface GeminiCliQuotaGroupDefinition {
  id: string;
  label: string;
  preferredModelId?: string;
  modelIds: string[];
}

export interface GeminiCliParsedBucket {
  modelId: string;
  tokenType: string | null;
  remainingFraction: number | null;
  remainingAmount: number | null;
  resetTime: string | undefined;
}

export interface CodexUsageWindow {
  used_percent?: number | string;
  usedPercent?: number | string;
  limit_window_seconds?: number | string;
  limitWindowSeconds?: number | string;
  reset_after_seconds?: number | string;
  resetAfterSeconds?: number | string;
  reset_at?: number | string;
  resetAt?: number | string;
}

export interface CodexRateLimitInfo {
  allowed?: boolean;
  limit_reached?: boolean;
  limitReached?: boolean;
  primary_window?: CodexUsageWindow | null;
  primaryWindow?: CodexUsageWindow | null;
  secondary_window?: CodexUsageWindow | null;
  secondaryWindow?: CodexUsageWindow | null;
}

export interface CodexAdditionalRateLimit {
  limit_name?: string;
  limitName?: string;
  metered_feature?: string;
  meteredFeature?: string;
  rate_limit?: CodexRateLimitInfo | null;
  rateLimit?: CodexRateLimitInfo | null;
}

export interface CodexCreditsInfo {
  has_credits?: boolean;
  hasCredits?: boolean;
  unlimited?: boolean;
  overage_limit_reached?: boolean;
  overageLimitReached?: boolean;
  balance?: number | string | null;
  approx_local_messages?: number | string | null;
  approxLocalMessages?: number | string | null;
  approx_cloud_messages?: number | string | null;
  approxCloudMessages?: number | string | null;
}

export interface CodexSpendControlInfo {
  reached?: boolean;
  individual_limit?: number | string | null;
  individualLimit?: number | string | null;
}

export interface CodexRateLimitResetCreditsInfo {
  available_count?: number | string;
  availableCount?: number | string;
}

export interface CodexRateLimitResetCredit {
  id: string;
  status: string;
  grantedAt: string;
  expiresAt: string;
}

export interface CodexUsagePayload {
  user_id?: string;
  userId?: string;
  account_id?: string;
  accountId?: string;
  email?: string;
  plan_type?: string;
  planType?: string;
  rate_limit?: CodexRateLimitInfo | null;
  rateLimit?: CodexRateLimitInfo | null;
  code_review_rate_limit?: CodexRateLimitInfo | null;
  codeReviewRateLimit?: CodexRateLimitInfo | null;
  additional_rate_limits?: CodexAdditionalRateLimit[] | null;
  additionalRateLimits?: CodexAdditionalRateLimit[] | null;
  credits?: CodexCreditsInfo | null;
  spend_control?: CodexSpendControlInfo | null;
  spendControl?: CodexSpendControlInfo | null;
  rate_limit_reached_type?: string | null;
  rateLimitReachedType?: string | null;
  promo?: unknown;
  referral_beacon?: unknown;
  referralBeacon?: unknown;
  rate_limit_reset_credits?: CodexRateLimitResetCreditsInfo | null;
  rateLimitResetCredits?: CodexRateLimitResetCreditsInfo | null;
}

// Claude API payload types
export interface ClaudeUsageWindow {
  utilization: number;
  resets_at: string;
}

export interface ClaudeExtraUsage {
  is_enabled: boolean;
  monthly_limit: number;
  used_credits: number;
  utilization: number | null;
}

export interface ClaudeUsagePayload {
  five_hour?: ClaudeUsageWindow | null;
  seven_day?: ClaudeUsageWindow | null;
  seven_day_oauth_apps?: ClaudeUsageWindow | null;
  seven_day_opus?: ClaudeUsageWindow | null;
  seven_day_sonnet?: ClaudeUsageWindow | null;
  seven_day_cowork?: ClaudeUsageWindow | null;
  iguana_necktie?: ClaudeUsageWindow | null;
  extra_usage?: ClaudeExtraUsage | null;
}

export interface ClaudeProfileResponse {
  account?: {
    uuid?: string;
    full_name?: string;
    display_name?: string;
    email?: string;
    has_claude_max?: boolean;
    has_claude_pro?: boolean;
    created_at?: string;
  };
  organization?: {
    uuid?: string;
    name?: string;
    organization_type?: string;
    billing_type?: string;
    rate_limit_tier?: string;
    has_extra_usage_enabled?: boolean;
    subscription_status?: string;
    subscription_created_at?: string;
  };
}

export interface ClaudeQuotaWindow {
  id: string;
  label: string;
  labelKey?: string;
  usedPercent: number | null;
  resetLabel: string;
}

export interface ClaudeQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  windows: ClaudeQuotaWindow[];
  extraUsage?: ClaudeExtraUsage | null;
  planType?: string | null;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

// Quota state types
/** One limit of an Antigravity usage summary group, e.g. the weekly or the 5-hour limit. */
export interface AntigravityQuotaWindow {
  id: string;
  /** Window kind reported by retrieveUserQuotaSummary: "weekly", "5h", or a future value. */
  window: string;
  label: string;
  remainingFraction: number;
  resetTime?: string;
}

export interface AntigravityQuotaGroup {
  id: string;
  label: string;
  models: string[];
  remainingFraction: number;
  resetTime?: string;
  /** Limits of a usage summary group; absent for groups built from fetchAvailableModels. */
  windows: AntigravityQuotaWindow[];
}

export interface AntigravityQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  groups: AntigravityQuotaGroup[];
  creditBalance?: number | null;
  tierId?: string | null;
  fetchedAtMs?: number;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export interface GeminiCliQuotaBucketState {
  id: string;
  label: string;
  remainingFraction: number | null;
  remainingAmount: number | null;
  resetTime: string | undefined;
  tokenType: string | null;
  modelIds?: string[];
}

export interface GeminiCliQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  buckets: GeminiCliQuotaBucketState[];
  tierLabel?: string | null;
  tierId?: string | null;
  creditBalance?: number | null;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export interface CodexQuotaWindow {
  id: string;
  label: string;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  usedPercent: number | null;
  resetLabel: string;
  limitWindowSeconds?: number | null;
}

export interface CodexQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  windows: CodexQuotaWindow[];
  planType?: string | null;
  rateLimitResetCreditsAvailableCount?: number | null;
  rateLimitResetCredits?: CodexRateLimitResetCredit[];
  rateLimitResetCreditsError?: string;
  fetchedAtMs?: number;
  observedFromUsageHeaders?: boolean;
  observedAtMs?: number;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export interface DevinQuotaWindow {
  id: 'daily' | 'weekly';
  label?: string;
  remainingPercent: number | null;
  resetAtMs: number | null;
  periodHours: number;
}

export interface DevinQuotaData {
  windows: DevinQuotaWindow[];
  observedAtMs: number | null;
  plan: string | null;
  planStartMs: number | null;
  planEndMs: number | null;
}

export interface DevinQuotaState extends DevinQuotaData {
  status: 'idle' | 'loading' | 'success' | 'error';
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

/** Cline credit balance in millionths of a US dollar (the unit the balance API returns). */
export interface ClineBalance {
  balanceMicroUsd: number;
}

export interface ClineQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  balance: ClineBalance | null;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

/** GitHub Copilot premium interactions snapshot from `GET /copilot_internal/user`. */
export interface CopilotQuotaData {
  remaining: number;
  entitlement: number;
  percentRemaining: number;
}

export interface CopilotQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: CopilotQuotaData;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export interface CursorQuotaWindow {
  id: 'total' | 'cursor_models' | 'other_models';
  usedPercent: number;
}

/** Usage billed beyond the plan, in US cents. */
export interface CursorOnDemandUsage {
  usedCents: number;
  /** Null when no spend limit is set. */
  limitCents: number | null;
}

/** Cursor plan usage of the current billing period. */
export interface CursorQuotaData {
  planName: string | null;
  windows: CursorQuotaWindow[];
  onDemand: CursorOnDemandUsage | null;
  resetAtMs: number | null;
}

export interface CursorQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: CursorQuotaData;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

export interface MetaQuotaWindow {
  id: 'window' | 'weekly';
  usedPercent: number | null;
  resetAt?: number;
  durationMinutes?: number;
}

export interface MetaQuotaData {
  planName?: string;
  isSubscriptionActive?: boolean;
  windows: MetaQuotaWindow[];
}

export interface MetaQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: MetaQuotaData;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

// Kimi API payload types
export interface KimiUsageDetail {
  used?: number;
  limit?: number;
  remaining?: number;
  name?: string;
  title?: string;
  resetAt?: string;
  reset_at?: string;
  resetTime?: string;
  reset_time?: string;
  resetIn?: number;
  reset_in?: number;
  ttl?: number;
}

export interface KimiLimitWindow {
  duration?: number;
  timeUnit?: string;
}

export interface KimiLimitItem {
  name?: string;
  title?: string;
  scope?: string;
  detail?: KimiUsageDetail;
  window?: KimiLimitWindow;
  used?: number;
  limit?: number;
  remaining?: number;
  duration?: number;
  timeUnit?: string;
  resetAt?: string;
  reset_at?: string;
  resetIn?: number;
  reset_in?: number;
  ttl?: number;
}

export interface KimiUsagePayload {
  usage?: KimiUsageDetail;
  limits?: KimiLimitItem[];
}

export interface KimiQuotaRow {
  id: string;
  label?: string;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  used: number;
  limit: number;
  resetHint?: string;
}

export interface KimiQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  rows: KimiQuotaRow[];
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

// xAI/Grok API payload types
export interface XaiBillingCent {
  val?: number | string;
}

export interface XaiBillingConfig {
  creditUsagePercent?: number | string | null;
  monthlyLimit?: XaiBillingCent | number | string | null;
  monthly_limit?: XaiBillingCent | number | string | null;
  used?: XaiBillingCent | number | string | null;
  onDemandCap?: XaiBillingCent | number | string | null;
  on_demand_cap?: XaiBillingCent | number | string | null;
  billingPeriodStart?: string;
  billing_period_start?: string;
  billingPeriodEnd?: string;
  billing_period_end?: string;
  currentPeriod?: XaiUsagePeriod | null;
  current_period?: XaiUsagePeriod | null;
  productUsage?: XaiProductUsage[] | null;
  product_usage?: XaiProductUsage[] | null;
}

export interface XaiUsagePeriod {
  type?: string;
  start?: string;
  end?: string;
}

export interface XaiProductUsage {
  product?: string;
  usagePercent?: number | string | null;
  usage_percent?: number | string | null;
}

export interface XaiBillingPayload {
  config?: XaiBillingConfig | null;
  subscriptionTier?: string;
  subscription_tier?: string;
}

export interface XaiBillingSummary {
  monthlyLimitCents: number | null;
  usedCents: number | null;
  onDemandCapCents: number | null;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  usedPercent: number | null;
  subscriptionTier?: string;
  usesIncludedUsage?: boolean;
}

export interface XaiQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  billing: XaiBillingSummary | null;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}

// Kiro (AWS CodeWhisperer) API payload types
export interface KiroSubscriptionInfo {
  subscriptionTitle: string;
  type?: string;
  overageCapability?: string;
  subscriptionManagementTarget?: string;
  upgradeCapability?: string;
}

export interface KiroFreeTrialInfo {
  freeTrialStatus: string;
  usageLimitWithPrecision: number;
  currentUsageWithPrecision: number;
  freeTrialExpiry: number;
}

export interface KiroUsageBreakdown {
  resourceType: string;
  usageLimitWithPrecision: number;
  currentUsageWithPrecision: number;
  currentOverages?: number;
  currentOveragesWithPrecision?: number;
  nextDateReset?: number;
  freeTrialInfo?: KiroFreeTrialInfo;
  overageCap?: number;
  overageCapWithPrecision?: number;
  displayName?: string;
  displayNamePlural?: string;
}

export interface KiroOverageConfiguration {
  overageStatus?: string;
}

export interface KiroQuotaPayload {
  daysUntilReset?: number;
  nextDateReset: number;
  overageConfiguration?: KiroOverageConfiguration;
  subscriptionInfo: KiroSubscriptionInfo;
  usageBreakdownList: KiroUsageBreakdown[];
  userInfo?: { userId: string };
}

export interface KiroBaseQuota {
  used: number;
  limit: number;
  resetTime: number;
}

export interface KiroFreeTrialQuota {
  used: number;
  limit: number;
  expiry: number;
  status: string;
}

export interface KiroOverageQuota {
  status: string | null;
  currentOverages: number | null;
  cap: number | null;
  unitLabel: string | null;
}

export interface KiroQuotaState {
  status: 'idle' | 'loading' | 'success' | 'error';
  subscriptionTitle: string | null;
  baseQuota: KiroBaseQuota | null;
  freeTrialQuota: KiroFreeTrialQuota | null;
  overageQuota: KiroOverageQuota | null;
  overageStatus?: string | null;
  error?: string;
  errorStatus?: number;
  upstreamError?: boolean;
}
