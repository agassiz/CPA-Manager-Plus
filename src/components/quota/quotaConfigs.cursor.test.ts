import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { CURSOR_CONFIG } from './quotaConfigs';
import type { QuotaRenderHelpers } from './QuotaCard';

const t = ((key: string, options?: { percent?: number }) =>
  options?.percent === undefined ? key : `${key}:${options.percent}`) as unknown as TFunction;
const helpers = { styles: {}, QuotaProgressBar: () => null } as unknown as QuotaRenderHelpers;
const render = (quota: Parameters<typeof CURSOR_CONFIG.renderQuotaItems>[0]) =>
  renderToStaticMarkup(CURSOR_CONFIG.renderQuotaItems(quota, t, helpers) as ReactElement);

describe('Cursor quota config', () => {
  it('selects only enabled Cursor OAuth credentials', () => {
    expect(CURSOR_CONFIG.filterFn({ name: 'cursor.json', type: 'cursor' })).toBe(true);
    expect(CURSOR_CONFIG.filterFn({ name: 'web.json', type: 'cursor-web' })).toBe(false);
    expect(CURSOR_CONFIG.filterFn({ name: 'off.json', type: 'cursor', disabled: true })).toBe(
      false
    );
  });

  it('renders the plan, every reported pool and the spending', () => {
    const html = render({
      status: 'success',
      data: {
        planName: 'Ultra',
        windows: [
          { id: 'total', usedPercent: 25 },
          { id: 'cursor_models', usedPercent: 20 },
          { id: 'other_models', usedPercent: 40 },
        ],
        onDemand: { usedCents: 12000, limitCents: 50000 },
        resetAtMs: 1797925076119,
      },
    });
    for (const text of ['Ultra', 'remaining:75', 'remaining:80', 'remaining:60', 'remaining:76']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('cursor_quota.on_demand');
    expect(html).toContain('$120.00 / $500.00');
  });

  it('leaves out what the account does not report', () => {
    const html = render({
      status: 'success',
      data: {
        planName: null,
        windows: [{ id: 'total', usedPercent: 0 }],
        onDemand: null,
        resetAtMs: null,
      },
    });
    expect(html).toContain('remaining:100');
    expect(html).not.toMatch(/cursor_quota\.(plan|cursor_models|other_models|on_demand)/);
    expect(render({ status: 'success' })).toContain('cursor_quota.empty_data');
  });
});
