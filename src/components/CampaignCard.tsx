import React from 'react';
import { BellPlus, CheckCircle2, ExternalLink } from 'lucide-react';
import { CampaignItem } from '../types';
import { STORES } from '../data/stores';
import { formatDateStatusLabel, formatTL } from '../utils/matcher';

interface CampaignCardProps {
  item: CampaignItem;
  onBought: (item: CampaignItem) => void;
  onWatchPrice: (item: CampaignItem) => void;
  compact?: boolean;
  isBestOffer?: boolean;
}

const PROMO_BADGE: Record<CampaignItem['promoType'], { label: string; cls: string }> = {
  '1_alana_1_bedava': { label: '1 Alana 1 Bedava', cls: 'bg-violet-600 text-white' },
  '2_al_1_ode': { label: '2 Al 1 Öde', cls: 'bg-violet-600 text-white' },
  ikincisi_indirimli: { label: '2.si İndirimli', cls: 'bg-purple-600 text-white' },
  standart_indirim: { label: 'İndirimli', cls: 'bg-amber-500 text-white' },
  aktuel: { label: 'Aktüel', cls: 'bg-slate-800 text-white' },
};

export const CampaignCard: React.FC<CampaignCardProps> = ({
  item,
  onBought,
  onWatchPrice,
  compact = false,
  isBestOffer = false,
}) => {
  const store = STORES[item.storeId];
  const promo = PROMO_BADGE[item.promoType];
  const savings = item.originalPrice && item.originalPrice > item.price ? item.originalPrice - item.price : 0;
  const dateLabel = formatDateStatusLabel(item.dateStatus, item.validFrom, item.validUntil);

  const is1Plus1 = item.promoType === '1_alana_1_bedava';
  const perItem1p1 = is1Plus1 ? Math.floor((item.price / 2) * 100) / 100 : null;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-violet-300 hover:shadow-md">
      <div>
        {/* Top row: Store + Promo + Best badge */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${store.bgLight} ${store.textColor}`}
            >
              {store.name}
            </span>
            {item.dateStatus === 'upcoming' && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                Yakında
              </span>
            )}
          </div>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${promo.cls}`}>
            {promo.label}
          </span>
        </div>

        {isBestOffer && (
          <div className="mb-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            Bulunan teklifler arasında en uygun
          </div>
        )}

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
            <p className="mt-0.5 text-xs text-slate-500">
              {item.brand} · {item.unitQuantity}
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

          {is1Plus1 && perItem1p1 !== null && (
            <p className="mt-1 text-xs font-bold text-violet-900">
              Kasada {formatTL(item.price)} · 2 adet · Adet başına {formatTL(perItem1p1)}
            </p>
          )}

          {savings > 0 && !is1Plus1 && (
            <p className="mt-1 text-[11px] font-semibold text-violet-700">
              Kazancın: +{formatTL(savings)}
            </p>
          )}
        </div>

        {/* Conditions, Date, Source */}
        <div className="mt-2.5 space-y-0.5 text-[11px] text-slate-500">
          <p className="truncate">
            <strong className="text-slate-700">Koşul:</strong> {item.cardCondition}
            {item.regionConstraint ? ` · ${item.regionConstraint}` : ''}
          </p>
          <p className="truncate">
            <strong className="text-slate-700">Tarih:</strong> {dateLabel}
            {item.salesChannel ? ` · Kanal: ${item.salesChannel}` : ''}
          </p>
          <p className="truncate text-[10px] text-slate-400">
            Son doğrulama: {new Date(item.verifiedAt).toLocaleDateString('tr-TR')}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onBought(item)}
          className="inline-flex items-center justify-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-violet-700 active:scale-[0.98]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Aldım
        </button>
        <button
          type="button"
          onClick={() => onWatchPrice(item)}
          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-2.5 py-2 text-xs font-bold text-violet-800 transition hover:bg-violet-100"
        >
          <BellPlus className="h-3.5 w-3.5" />
          Fiyatı takip et
        </button>
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Resmî mağaza kaynağını aç"
          title="Resmî mağaza kaynağını aç"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </article>
  );
};
