import { PriceAlert, PurchaseRecord, ShoppingListItem } from '../types';

const KEYS = {
  shoppingList: 'mk_shopping_list_v1',
  priceAlerts: 'mk_price_alerts_v1',
  purchases: 'mk_purchases_v1',
  pantry: 'mk_pantry_v1',
  geminiKey: 'mk_gemini_api_key_v1',
  pushDeviceId: 'mk_push_device_id_v1',
  pushDeviceToken: 'mk_push_device_token_v1',
  pushServerUrl: 'mk_push_server_url_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

const DEFAULT_PANTRY = ['Yumurta', 'Un', 'Nane', 'Makarna', 'Sarımsak', 'Zeytinyağı'];

function normalizeLegacyPurchase(raw: Partial<PurchaseRecord>): PurchaseRecord {
  const paid = typeof raw.paidAmount === 'number' && Number.isFinite(raw.paidAmount) ? raw.paidAmount : 0;
  const normal =
    typeof raw.normalAmount === 'number' && Number.isFinite(raw.normalAmount) && raw.normalAmount > 0
      ? raw.normalAmount
      : null;
  const savings =
    normal !== null
      ? Math.max(0, Number((normal - paid).toFixed(2)))
      : typeof raw.savings === 'number' && raw.savings > 0 && raw.normalAmount !== null
        ? raw.savings
        : null;

  return {
    id: raw.id ?? `pr-${Date.now()}`,
    title: raw.title ?? 'Alışveriş',
    storeId: raw.storeId ?? 'bim',
    paidAmount: paid,
    normalAmount: normal,
    savings,
    quantityNote: raw.quantityNote ?? '1 Adet',
    purchasedAt: raw.purchasedAt ?? new Date().toISOString(),
  };
}

export const storage = {
  getShoppingList: () => readJson<ShoppingListItem[]>(KEYS.shoppingList, []),
  saveShoppingList: (items: ShoppingListItem[]) => writeJson(KEYS.shoppingList, items),

  getPriceAlerts: () => {
    const raw = readJson<Partial<PriceAlert>[]>(KEYS.priceAlerts, []);
    return raw.map((a) => ({
      id: a.id ?? `pa-${Date.now()}`,
      keyword: a.keyword ?? '',
      targetPrice: typeof a.targetPrice === 'number' ? a.targetPrice : 0,
      brand: a.brand,
      packSize: a.packSize,
      category: a.category,
      active: a.active ?? true,
      createdAt: a.createdAt ?? new Date().toISOString(),
    }));
  },
  savePriceAlerts: (items: PriceAlert[]) => writeJson(KEYS.priceAlerts, items),

  getPurchases: () => {
    const raw = readJson<Partial<PurchaseRecord>[]>(KEYS.purchases, []);
    return raw.map(normalizeLegacyPurchase);
  },
  savePurchases: (items: PurchaseRecord[]) => writeJson(KEYS.purchases, items),

  getPantry: () => readJson<string[]>(KEYS.pantry, DEFAULT_PANTRY),
  savePantry: (items: string[]) => writeJson(KEYS.pantry, items),

  getGeminiKey: () => {
    const saved = localStorage.getItem(KEYS.geminiKey);
    if (saved && saved.trim()) return saved.trim();
    return (import.meta.env.GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  },
  saveGeminiKey: (key: string) => localStorage.setItem(KEYS.geminiKey, key.trim()),

  getPushAuth: () => ({
    deviceId: localStorage.getItem(KEYS.pushDeviceId) ?? '',
    deviceToken: localStorage.getItem(KEYS.pushDeviceToken) ?? '',
  }),
  savePushAuth: (deviceId: string, deviceToken: string) => {
    localStorage.setItem(KEYS.pushDeviceId, deviceId);
    localStorage.setItem(KEYS.pushDeviceToken, deviceToken);
  },
  clearPushAuth: () => {
    localStorage.removeItem(KEYS.pushDeviceId);
    localStorage.removeItem(KEYS.pushDeviceToken);
  },

  getPushServerUrl: () => {
    const saved = localStorage.getItem(KEYS.pushServerUrl);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
    return ((import.meta.env.VITE_PUSH_SERVER_URL as string | undefined) ?? '').trim().replace(/\/+$/, '');
  },
  savePushServerUrl: (url: string) => localStorage.setItem(KEYS.pushServerUrl, url.trim().replace(/\/+$/, '')),
};
