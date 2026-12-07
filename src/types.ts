export type StoreId = 'bim' | 'a101' | 'sok' | 'migros' | 'gratis' | 'watsons' | 'eve';

export type PromoType =
  | 'standart_indirim'
  | '1_alana_1_bedava'
  | '2_al_1_ode'
  | 'ikincisi_indirimli'
  | 'aktuel';

export interface StoreInfo {
  id: StoreId;
  name: string;
  shortName: string;
  color: string;
  bgLight: string;
  textColor: string;
  officialUrl: string;
  category: 'market' | 'kisisel_bakim';
}

export interface CampaignItem {
  id: string;
  storeId: StoreId;
  title: string;
  brand: string;
  category: string;
  price: number;
  originalPrice: number | null;
  unitQuantity: string;
  unitPriceLabel: string;
  promoType: PromoType;
  promoSummary: string;
  validFrom: string;
  validUntil: string;
  cardCondition: string;
  regionConstraint: string;
  imageUrl: string;
  sourceUrl: string;
  verifiedAt: string;
}

export interface FlyerItem {
  id: string;
  storeId: StoreId;
  title: string;
  validRange: string;
  sourceUrl: string;
  coverImage: string;
  badge: string;
}

export interface ShoppingListItem {
  id: string;
  query: string;
  checked: boolean;
  createdAt: string;
}

export interface PriceAlert {
  id: string;
  keyword: string;
  targetPrice: number;
  category?: string;
  active: boolean;
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  title: string;
  storeId: StoreId;
  paidAmount: number;
  normalAmount: number;
  savings: number;
  quantityNote: string;
  purchasedAt: string;
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  type: 'yemek' | 'hobi';
  prepTime: string;
  servingsOrSize: string;
  usedIngredients: string[];
  extraNeeded: string[];
  steps: string[];
  costNote?: string;
}

export type AppTab = 'kesfet' | 'listem' | 'takipler' | 'kumbaram' | 'tarifler';
