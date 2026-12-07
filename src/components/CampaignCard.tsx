import React from 'react';
import { BellPlus, CheckCircle2, ExternalLink, MapPin, CreditCard, Calendar, Tag } from 'lucide-react';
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
  '1_alana_1_bedava': { label: '1 Alana 1 Bedava', cls: 'bg-emerald-600 text-white' },
  '2_al_1_ode': { label: '2 Al 1 Öde', cls: 'bg-emerald-600 text-white' },
  ikincisi_indirimli: { label: '2.si İndirimli', cls: 'bg-teal-600 text-white' },
  standart_indirim: { label: 'İndirimli', cls: 'bg-amber-500 text-white' },
  aktuel: { label: 'Aktüel Fırsat', cls: 'bg-slate-800 text-white' },
};

export const CampaignCard: React.FC<CampaignCardProps> = ({ item, onBought, onWatchPrice, compact = false }) => {
  const store = STORES[item.storeId];
  const promo = PROMO_BADGE[item.promoType];
  const savings = item.originalPrice && item.originalPrice > item.price ? item.originalPrice - item.price : 0;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition hover:border-emerald-300 hover:shadow-md">
      <div>
        {/* Header badges */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${store.bgLight} ${store.textColor}`}
          >
            {store.name}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${promo.cls}`}>
            <Tag className="h-3 w-3" />
            {promo.label}
          </span>
        </div>

        {/* Product info row */}
        <div className="flex gap-3">
          {!compact && (
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-center">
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
            <p className="text-[11px] font-medium text-slate-500">{item.category}</p>
            <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
              {item.title}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-600">{item.unitQuantity}</p>
          </div>
        </div>

        {/* Price & Unit Price Highlight */}
        <div className="mt-3 rounded-xl bg-emerald-50/80 p-2.5 border border-emerald-100">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-emerald-700">{formatTL(item.price)}</span>
              {item.originalPrice && (
                <span className="text-xs text-slate-400 line-through">{formatTL(item.originalPrice)}</span>
              )}
            </div>
            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800 shadow-2xs">
              Birim: {item.unitPriceLabel}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-emerald-900">{item.promoSummary}</p>
          {savings > 0 && (
            <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
              Tahmini avantaj: +{formatTL(savings)}
            </p>
          )}
        </div>

        {/* Verifiable conditions */}
        <div className="mt-2.5 space-y-1 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">Geçerlilik: {item.validUntil}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">Şart: {item.cardCondition}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{item.regionConstraint}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-3.5 flex items-center gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onBought(item)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-[0.98]"
        >
          <CheckCircle2 className="h-4 w-4" />
          Aldım
        </button>
        <button
          type="button"
          onClick={() => onWatchPrice(item)}
          title="Hedef fiyat takibine ekle"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 transition hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700"
        >
          <BellPlus className="h-4 w-4" />
        </button>
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Resmî mağaza kaynağını aç"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 transition hover:bg-slate-100"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </article>
  );
};
