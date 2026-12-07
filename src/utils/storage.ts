import { PriceAlert, PurchaseRecord, ShoppingListItem } from '../types';

const KEYS = {
  shoppingList: 'mk_shopping_list_v1',
  priceAlerts: 'mk_price_alerts_v1',
  purchases: 'mk_purchases_v1',
  pantry: 'mk_pantry_v1',
  geminiKey: 'mk_gemini_api_key_v1',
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

const DEFAULT_LIST: ShoppingListItem[] = [
  { id: 'sl-1', query: 'Peçete', checked: false, createdAt: new Date().toISOString() },
  { id: 'sl-2', query: 'Yoğurt', checked: false, createdAt: new Date().toISOString() },
  { id: 'sl-3', query: 'Süt', checked: false, createdAt: new Date().toISOString() },
];

const DEFAULT_ALERTS: PriceAlert[] = [
  {
    id: 'pa-1',
    keyword: 'Bitki çayı',
    targetPrice: 90,
    category: 'İçecek',
    active: true,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_PURCHASES: PurchaseRecord[] = [
  {
    id: 'pr-1',
    title: 'Doğadan Ihlamur / Bitki Çayı 20’li',
    storeId: 'a101',
    paidAmount: 80,
    normalAmount: 125,
    savings: 45,
    quantityNote: '1 Kutu (20 Poşet)',
    purchasedAt: new Date().toISOString(),
  },
];

const DEFAULT_PANTRY = ['Yumurta', 'Un', 'Nane', 'Makarna', 'Sarımsak', 'Zeytinyağı'];

export const storage = {
  getShoppingList: () => readJson<ShoppingListItem[]>(KEYS.shoppingList, DEFAULT_LIST),
  saveShoppingList: (items: ShoppingListItem[]) => writeJson(KEYS.shoppingList, items),

  getPriceAlerts: () => readJson<PriceAlert[]>(KEYS.priceAlerts, DEFAULT_ALERTS),
  savePriceAlerts: (items: PriceAlert[]) => writeJson(KEYS.priceAlerts, items),

  getPurchases: () => readJson<PurchaseRecord[]>(KEYS.purchases, DEFAULT_PURCHASES),
  savePurchases: (items: PurchaseRecord[]) => writeJson(KEYS.purchases, items),

  getPantry: () => readJson<string[]>(KEYS.pantry, DEFAULT_PANTRY),
  savePantry: (items: string[]) => writeJson(KEYS.pantry, items),

  getGeminiKey: () => {
    const saved = localStorage.getItem(KEYS.geminiKey);
    if (saved && saved.trim()) return saved.trim();
    return (import.meta.env.GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  },
  saveGeminiKey: (key: string) => localStorage.setItem(KEYS.geminiKey, key.trim()),
};
