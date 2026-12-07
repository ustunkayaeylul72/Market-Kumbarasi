import React from 'react';
import { BellPlus, CheckCircle2, ExternalLink } from 'lucide-react';
import { CampaignItem } from '../types';
import { STORES } from '../data/stores';
import { formatTL } from '../utils/matcher';

interface CampaignCardProps {
  item: CampaignItem;
  onBought: (item: CampaignItem) => void;
  onWatchPrice: (item: CampaignItem) => void;
  compact?: boolean;
}

const PROMO_BADGE: Record<CampaignItem['promoType'], { label: string; cls: string }> = {
  '1_alana_1_bedava': { label: '1 Alana 1 Bedava', cls: 'bg-violet-600 text-white' },
  '2_al_1_ode': { label: '2 Al 1 Öde', cls: 'bg-violet-600 text-white' },
  ikincisi_indirimli: { label: '2.si İndirimli', cls: 'bg-purple-600 text-white' },
  standart_indirim: { label: 'İndirimli', cls: 'bg-amber-500 text-white' },
  aktuel: { label: 'Aktüel', cls: 'bg-slate-800 text-white' },
};

export const CampaignCard: React.FC<CampaignCardProps> = ({ item, onBought, onWatchPrice, compact = false }) => {
  const store = STORES[item.storeId];
  const promo = PROMO_BADGE[item.promoType];
  const savings = item.originalPrice && item.originalPrice > item.price ? item.originalPrice - item.price : 0;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-violet-300 hover:shadow-md">
      <div>
        {/* Top row: Store + Promo badge */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${store.bgLight} ${store.textColor}`}
          >
            {store.name}
          </span>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${promo.cls}`}>
            {promo.label}
          </span>
        </div>

        {/* Product row */}
        <div className="flex items-center gap-3">
          {!compact && (
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-center">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-contain p-1"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <span className="text-xs font-bold text-slate-400">{store.shortName}</span>
              )}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900">
              {item.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {item.unitQuantity} • {item.category}
            </p>
          </div>
        </div>

        {/* Clean Price Box */}
        <div className="mt-3 rounded-xl bg-violet-50/70 p-3 border border-violet-100">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-violet-800">{formatTL(item.price)}</span>
              {item.originalPrice && (
                <span className="text-xs text-slate-400 line-through">{formatTL(item.originalPrice)}</span>
              )}
            </div>
            <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-violet-700 border border-violet-100">
              Birim: {item.unitPriceLabel}
            </span>
          </div>
          {savings > 0 && (
            <p className="mt-1 text-[11px] font-semibold text-violet-700">
              Kazancın: +{formatTL(savings)} ({item.promoSummary.split('•')[0].trim()})
            </p>
          )}
        </div>

        {/* Minimal 1-line validity + condition */}
        <p className="mt-2.5 truncate text-[11px] text-slate-500">
          {item.validUntil} • {item.cardCondition}
        </p>
      </div>

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onBought(item)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-violet-700 active:scale-[0.98]"
        >
          <CheckCircle2 className="h-4 w-4" />
          Aldım
        </button>
        <button
          type="button"
          onClick={() => onWatchPrice(item)}
          title="Hedef fiyat takibine ekle"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-violet-50 hover:border-violet-300 hover:text-violet-700"
        >
          <BellPlus className="h-4 w-4" />
        </button>
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Resmî mağaza kaynağını aç"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </article>
  );
};
