'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { explorer } from '@/lib/config';
import { formatAmount, shortAddress } from '@/lib/format';
import type { SponsorPoolData } from '@/lib/stellar/balance';

export function SponsorPool({ pool }: { pool: SponsorPoolData | null | undefined }) {
  const { t } = useI18n();
  if (!pool) return null;

  const pct =
    pool.ratioBps % 100 === 0 ? String(pool.ratioBps / 100) : (pool.ratioBps / 100).toFixed(2);
  const cap = formatAmount(pool.cap);
  const rule =
    pool.remaining <= 0n
      ? t('sponsorPool.ruleUsed', { pct, cap })
      : pool.ratioBps === 10_000
        ? t('sponsorPool.ruleFull', { cap })
        : t('sponsorPool.rulePartial', { pct, cap });

  return (
    <section className="border-l-2 border-ink pl-4">
      <p className="kicker">{t('sponsorPool.kicker')}</p>
      <p className="mt-2 text-[0.9375rem] text-ink">{rule}</p>
      <dl className="mt-3 space-y-1.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-muted">{t('sponsorPool.sponsor')}</dt>
          <dd>
            <a
              href={explorer.account(pool.sponsor)}
              target="_blank"
              rel="noreferrer"
              className="link figure"
            >
              {shortAddress(pool.sponsor, 5)}
            </a>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-muted">{t('sponsorPool.left')}</dt>
          <dd className="figure text-ink">
            {t('sponsorPool.leftOf', {
              remaining: formatAmount(pool.remaining),
              cap,
            })}
          </dd>
        </div>
      </dl>
    </section>
  );
}
