import React, { useState } from 'react';
import { Coins, Sparkles, X } from 'lucide-react';
import { CampaignItem, PurchaseRecord, StoreId } from '../types';
import { STORE_LIST } from '../data/stores';
import { formatTL } from '../utils/matcher';

interface BoughtModalProps {
  initialItem?: CampaignItem | null;
  onClose: () => void;
  onSave: (record: PurchaseRecord, goToRecipes: boolean) => void;
}

export const BoughtModal: React.FC<BoughtModalProps> = ({ initialItem, onClose, onSave }) => {
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [storeId, setStoreId] = useState<StoreId>(initialItem?.storeId ?? 'bim');
  const [paidAmount, setPaidAmount] = useState(initialItem ? String(initialItem.price) : '');
  const [normalAmount, setNormalAmount] = useState(
    initialItem?.originalPrice ? String(initialItem.originalPrice) : '',
  );
  const [quantityNote, setQuantityNote] = useState(initialItem?.unitQuantity ?? '1 Adet');

  const paid = parseFloat(paidAmount) || 0;
  const hasNormal = normalAmount.trim() !== '' && !Number.isNaN(parseFloat(normalAmount));
  const normal = hasNormal ? parseFloat(normalAmount) : null;
  const savings = normal !== null ? Math.max(0, Number((normal - paid).toFixed(2))) : null;

  const handleSubmit = (goToRecipes: boolean) => {
    if (!title.trim() || paid <= 0) return;
    const record: PurchaseRecord = {
      id: `pr-${Date.now()}`,
      title: title.trim(),
      storeId,
      paidAmount: paid,
      normalAmount: normal,
      savings,
      quantityNote: quantityNote.trim() || '1 Adet',
      purchasedAt: new Date().toISOString(),
    };
    onSave(record, goToRecipes);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Aldım & Kumbaraya Ekle</h2>
              <p className="text-xs text-slate-500">Ödediğin tutarı ve varsa normal fiyatını gir</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ürün Adı</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: İçim Süzme Peynir 750 g"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mağaza</label>
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value as StoreId)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              >
                {STORE_LIST.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Miktar / Gramaj</label>
              <input
                type="text"
                value={quantityNote}
                onChange={(e) => setQuantityNote(e.target.value)}
                placeholder="Örn: 750 g"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ödediğin Tutar (TL)</label>
              <input
                type="number"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder="80"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-violet-700 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Referans Fiyat (Opsiyonel)</label>
              <input
                type="number"
                step="0.01"
                value={normalAmount}
                onChange={(e) => setNormalAmount(e.target.value)}
                placeholder="Boş bırakılabilir"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-violet-50 border border-violet-200 p-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-900">Kumbaraya Eklenecek Tasarruf</span>
            <span className="text-sm font-extrabold text-violet-700">
              {savings !== null ? `+${formatTL(savings)}` : 'Hesaplanmadı'}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-violet-700 active:scale-[0.99]"
          >
            Kumbaraya Kaydet
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            <Sparkles className="h-4 w-4 text-amber-600" />
            Kaydet & “Evdekilerle Ne Yapabilirim?”e Geç
          </button>
        </div>
      </div>
    </div>
  );
};
