import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellPlus,
  BellRing,
  Check,
  ChefHat,
  Coins,
  ExternalLink,
  Newspaper,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Store,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import {
  AppTab,
  CampaignItem,
  FlyerItem,
  PriceAlert,
  PurchaseRecord,
  RecipeSuggestion,
  ShoppingListItem,
  StoreId,
  StoreStatusInfo,
} from './types';
import { CATEGORIES, STORE_LIST, STORES } from './data/stores';
import { findAlertMatches, formatTL, matchCampaigns } from './utils/matcher';
import { storage } from './utils/storage';
import { generateGeminiSuggestions, generateLocalSuggestions } from './utils/recipes';
import {
  getPushStatus,
  PushSupportState,
  sendTestPush,
  subscribePush,
  syncAlertsToServer,
  unsubscribePush,
} from './utils/pushClient';
import { CampaignCard } from './components/CampaignCard';
import { BoughtModal } from './components/BoughtModal';
import { BottomNav } from './components/BottomNav';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('kesfet');
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [storeStatus, setStoreStatus] = useState<StoreStatusInfo[]>([]);
  const [flyers, setFlyers] = useState<FlyerItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');
  const [deepLinkNotice, setDeepLinkNotice] = useState<string>('');

  // Search, Filters & Sorting in Keşfet
  const [kesfetMode, setKesfetMode] = useState<'kampanyalar' | 'afisler'>('kampanyalar');
  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tümü');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'total' | 'unit'>('total');

  // Persistent user state
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(() => storage.getShoppingList());
  const [newListQuery, setNewListQuery] = useState('');

  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>(() => storage.getPriceAlerts());
  const [newAlertKeyword, setNewAlertKeyword] = useState('');
  const [newAlertTarget, setNewAlertTarget] = useState('');
  const [newAlertBrand, setNewAlertBrand] = useState('');
  const [editingAlertId, setEditingAlertId] = useState<string | null>(null);
  const [editingTargetVal, setEditingTargetVal] = useState('');

  // Web Push state
  const [pushServerUrl, setPushServerUrl] = useState(() => storage.getPushServerUrl());
  const [pushState, setPushState] = useState<PushSupportState>('no_server');
  const [pushMessage, setPushMessage] = useState('');
  const [pushBusy, setPushBusy] = useState(false);

  const [purchases, setPurchases] = useState<PurchaseRecord[]>(() => storage.getPurchases());
  const [boughtModalItem, setBoughtModalItem] = useState<CampaignItem | null>(null);
  const [showBoughtModal, setShowBoughtModal] = useState(false);

  // "Evdekilerle ne yapabilirim?" state
  const [pantry, setPantry] = useState<string[]>(() => storage.getPantry());
  const [newPantryItem, setNewPantryItem] = useState('');
  const [recipeTargetItem, setRecipeTargetItem] = useState('Sütaş Süzme Yoğurt 500 g (2 Kutu)');
  const [recipes, setRecipes] = useState<RecipeSuggestion[]>([]);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => storage.getGeminiKey());
  const [recipeError, setRecipeError] = useState('');
  const [recipeStatus, setRecipeStatus] = useState('');

  // Read URL params (deep linking from notification click)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as AppTab | null;
    const qParam = params.get('q');
    if (tabParam && ['kesfet', 'listem', 'takipler', 'kumbaram', 'tarifler'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    if (qParam) {
      setSearchQuery(qParam);
    }
  }, []);

  // Load collected store data
  useEffect(() => {
    setLoading(true);
    setFetchError('');
    Promise.all([
      fetch('./data/campaigns.json').then((r) => {
        if (!r.ok) throw new Error(`Kampanya verisi alınamadı (${r.status})`);
        return r.json();
      }),
      fetch('./data/flyers.json').then((r) => {
        if (!r.ok) throw new Error(`Afiş verisi alınamadı (${r.status})`);
        return r.json();
      }),
    ])
      .then(([campData, flyerData]) => {
        const loadedItems = (campData.items ?? []) as CampaignItem[];
        setCampaigns(loadedItems);
        setStoreStatus((campData.storeStatus ?? []) as StoreStatusInfo[]);
        setUpdatedAt(campData.updatedAt ?? '');
        setFlyers((flyerData.items ?? []) as FlyerItem[]);

        const params = new URLSearchParams(window.location.search);
        const offerId = params.get('offerId');
        if (offerId) {
          const found = loadedItems.find((x) => x.id === offerId);
          if (found) {
            setSearchQuery(found.title);
          } else {
            setDeepLinkNotice('Bildirimdeki teklif artık güncel değil veya mağaza kaynağından kaldırılmış.');
          }
        }
      })
      .catch((err) => {
        setFetchError(err instanceof Error ? err.message : 'Veri kaynağına şu anda erişilemiyor.');
      })
      .finally(() => setLoading(false));
  }, []);

  // Persist user state & sync alerts to Push Server
  useEffect(() => storage.saveShoppingList(shoppingList), [shoppingList]);
  useEffect(() => {
    storage.savePriceAlerts(priceAlerts);
    syncAlertsToServer(pushServerUrl, priceAlerts);
  }, [priceAlerts, pushServerUrl]);
  useEffect(() => storage.savePurchases(purchases), [purchases]);
  useEffect(() => storage.savePantry(pantry), [pantry]);

  // Refresh Web Push status when server URL changes
  const refreshPushState = async (url = pushServerUrl) => {
    const res = await getPushStatus(url);
    setPushState(res.state);
    if (res.error) setPushMessage(res.error);
  };

  useEffect(() => {
    refreshPushState();
  }, [pushServerUrl]);

  // Alert matches (uses exact same matcher as search!)
  const alertMatchesMap = useMemo(() => {
    const map: Record<string, CampaignItem[]> = {};
    for (const alert of priceAlerts) {
      map[alert.id] = findAlertMatches(alert, campaigns);
    }
    return map;
  }, [priceAlerts, campaigns]);

  const totalAlertHits = useMemo(
    () => Object.values(alertMatchesMap).reduce((sum, arr) => sum + (arr.length > 0 ? 1 : 0), 0),
    [alertMatchesMap],
  );

  // Filtered & sorted campaigns
  const filteredCampaigns = useMemo(() => {
    const scoped = campaigns.filter((item) => {
      if (item.dateStatus === 'expired') return false;
      if (selectedStore !== 'all' && item.storeId !== selectedStore) return false;
      if (selectedCategory !== 'Tümü' && item.category !== selectedCategory) return false;
      return true;
    });

    const matched = searchQuery.trim() ? matchCampaigns(searchQuery, scoped) : scoped;

    if (sortBy === 'unit') {
      return [...matched].sort((a, b) => {
        const av = a.unitPriceValue ?? Number.POSITIVE_INFINITY;
        const bv = b.unitPriceValue ?? Number.POSITIVE_INFINITY;
        if (av !== bv) return av - bv;
        return a.price - b.price;
      });
    }

    if (!searchQuery.trim()) {
      return [...matched].sort((a, b) => a.price - b.price);
    }
    return matched;
  }, [campaigns, selectedStore, selectedCategory, searchQuery, sortBy]);

  // Identify comparable lowest offer ID when user searches
  const bestComparableId = useMemo(() => {
    if (!searchQuery.trim() || filteredCampaigns.length < 2) return null;
    const comparable = filteredCampaigns.filter((c) => typeof c.unitPriceValue === 'number' && c.unitPriceValue > 0);
    if (comparable.length < 2) {
      return filteredCampaigns[0]?.id ?? null;
    }
    const unitTypes = new Set(comparable.map((c) => c.unitType));
    if (unitTypes.size === 1) {
      const sorted = [...comparable].sort((a, b) => (a.unitPriceValue ?? 999999) - (b.unitPriceValue ?? 999999));
      return sorted[0]?.id ?? null;
    }
    return filteredCampaigns[0]?.id ?? null;
  }, [filteredCampaigns, searchQuery]);

  const filteredFlyers = useMemo(() => {
    if (selectedStore === 'all') return flyers;
    return flyers.filter((f) => f.storeId === selectedStore);
  }, [flyers, selectedStore]);

  // Kumbara monthly & yearly totals
  const kumbaraStats = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    let monthlySavings = 0;
    let yearlySavings = 0;
    let totalPaid = 0;
    const byStore: Record<string, number> = {};

    for (const p of purchases) {
      const d = new Date(p.purchasedAt);
      const sav = p.savings ?? 0;
      if (d.getFullYear() === curYear) {
        yearlySavings += sav;
        if (d.getMonth() === curMonth) {
          monthlySavings += sav;
        }
      }
      totalPaid += p.paidAmount;
      if (sav > 0) {
        byStore[p.storeId] = (byStore[p.storeId] ?? 0) + sav;
      }
    }

    return { monthlySavings, yearlySavings, totalPaid, byStore };
  }, [purchases]);

  // Handlers
  const handleAddListItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListQuery.trim()) return;
    setShoppingList((prev) => [
      { id: `sl-${Date.now()}`, query: newListQuery.trim(), checked: false, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    setNewListQuery('');
  };

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(newAlertTarget);
    if (!newAlertKeyword.trim() || Number.isNaN(target) || target <= 0) return;
    setPriceAlerts((prev) => [
      {
        id: `pa-${Date.now()}`,
        keyword: newAlertKeyword.trim(),
        targetPrice: target,
        brand: newAlertBrand.trim() || undefined,
        active: true,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setNewAlertKeyword('');
    setNewAlertTarget('');
    setNewAlertBrand('');
  };

  const handleCreateAlertFromQuery = (keyword: string, defaultPrice?: number) => {
    setNewAlertKeyword(keyword);
    if (defaultPrice) setNewAlertTarget(String(defaultPrice));
    setActiveTab('takipler');
  };

  const handleWatchFromCampaign = (item: CampaignItem) => {
    setNewAlertKeyword(item.title.split(' ').slice(0, 4).join(' '));
    setNewAlertBrand(item.brand);
    setNewAlertTarget(String(item.price));
    setActiveTab('takipler');
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushMessage('');
    try {
      const res = await subscribePush(pushServerUrl, priceAlerts);
      setPushMessage(res.message);
      await refreshPushState();
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setPushBusy(true);
    setPushMessage('');
    try {
      const res = await sendTestPush(pushServerUrl);
      setPushMessage(res.message);
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushMessage('');
    try {
      const res = await unsubscribePush(pushServerUrl);
      setPushMessage(res.message);
      await refreshPushState();
    } finally {
      setPushBusy(false);
    }
  };

  const handleOpenBought = (item?: CampaignItem) => {
    setBoughtModalItem(item ?? null);
    setShowBoughtModal(true);
  };

  const handleSavePurchase = (record: PurchaseRecord, goToRecipes: boolean) => {
    setPurchases((prev) => [record, ...prev]);
    setShowBoughtModal(false);
    setBoughtModalItem(null);
    if (goToRecipes) {
      setRecipeTargetItem(record.title);
      setRecipes(generateLocalSuggestions(record.title, pantry));
      setActiveTab('tarifler');
    }
  };

  const handleGenerateRecipes = async (overrideItem?: string) => {
    const target = (overrideItem ?? recipeTargetItem).trim();
    if (!target) return;
    setRecipeError('');
    setRecipeLoading(true);
    try {
      if (geminiKey.trim()) {
        const aiRes = await generateGeminiSuggestions(geminiKey.trim(), target, pantry);
        setRecipes(aiRes);
        setRecipeStatus(`Gemini AI ile "${target}" için ${aiRes.length} canlı tarif üretildi.`);
      } else {
        const localRes = generateLocalSuggestions(target, pantry);
        setRecipes(localRes);
        setRecipeStatus(`Yerel Akıllı Motor ile "${target}" için ${localRes.length} öneri hazırlandı.`);
      }
    } catch {
      const localRes = generateLocalSuggestions(target, pantry);
      setRecipeError('Gemini API anahtarı geçersiz veya kota dolu; yerel öneriler gösteriliyor.');
      setRecipes(localRes);
      setRecipeStatus(`Yerel Motor: "${target}" için ${localRes.length} öneri.`);
    } finally {
      setRecipeLoading(false);
    }
  };

  useEffect(() => {
    if (recipes.length === 0) {
      setRecipes(generateLocalSuggestions(recipeTargetItem, pantry));
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#faf8ff] pb-24 text-slate-900">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-violet-800/15 bg-gradient-to-r from-violet-700 via-purple-700 to-violet-600 text-white shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
              <Coins className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight leading-none">Market Kumbarası</h1>
              <p className="mt-0.5 text-[11px] text-violet-100">
                Ürün Arama • Hedef Fiyat • Bildirim
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('kumbaram')}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-xs transition hover:bg-white/25"
          >
            <Coins className="h-3.5 w-3.5 text-amber-300" />
            <span>Aylık:</span>
            <span className="text-amber-300">{formatTL(kumbaraStats.monthlySavings)}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-3.5 pt-4">
        {deepLinkNotice && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            <span>{deepLinkNotice}</span>
            <button type="button" onClick={() => setDeepLinkNotice('')} className="font-bold underline">
              Kapat
            </button>
          </div>
        )}

        {/* TAB 1: KEŞFET (Ürün Arama, Karşılaştırma & Afişler) */}
        {activeTab === 'kesfet' && (
          <section className="space-y-4">
            {/* Prominent Search Bar */}
            <div className="rounded-2xl border border-violet-200 bg-white p-3.5 shadow-2xs">
              <label htmlFor="main-search" className="block text-xs font-bold text-violet-900 mb-1.5">
                Hangi ürünü arıyorsun?
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-500" />
                <input
                  id="main-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Örn: bitki çayı, Danone, Fairy Platinum 40'lı, süt..."
                  className="w-full rounded-xl border border-violet-200 bg-violet-50/40 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-violet-100/70 p-1">
                  <button
                    type="button"
                    onClick={() => setKesfetMode('kampanyalar')}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      kesfetMode === 'kampanyalar' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Teklifler ({filteredCampaigns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setKesfetMode('afisler')}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      kesfetMode === 'afisler' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Afiş & Katalog ({filteredFlyers.length})
                  </button>
                </div>

                {kesfetMode === 'kampanyalar' && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 font-medium">Sırala:</span>
                    <select
                      aria-label="Sıralama ölçütü"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'total' | 'unit')}
                      className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
                    >
                      <option value="total">Kasada Toplam Fiyat</option>
                      <option value="unit">Birim Fiyat (TL/kg, L, adet)</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Store filter chips */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedStore('all')}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                  selectedStore === 'all'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                }`}
              >
                Tüm Mağazalar
              </button>
              {STORE_LIST.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setSelectedStore(store.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                    selectedStore === store.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {store.shortName}
                </button>
              ))}
            </div>

            {/* Category filter chips */}
            {kesfetMode === 'kampanyalar' && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      selectedCategory === cat
                        ? 'bg-violet-100 text-violet-800'
                        : 'bg-white text-slate-600 border border-slate-100 hover:bg-violet-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Store Health / Source Status Summary */}
            {storeStatus.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {storeStatus.map((st) => {
                  const sInfo = STORES[st.storeId];
                  const cls =
                    st.status === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : st.status === 'error'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200';
                  return (
                    <span key={st.storeId} className={`rounded-md border px-2 py-0.5 font-medium ${cls}`} title={st.message}>
                      {sInfo.shortName}: {st.status === 'ok' ? `${st.productCount} ürün` : st.status === 'error' ? 'erişim hatası' : 'yalnızca afiş'}
                    </span>
                  );
                })}
                {updatedAt && (
                  <span className="text-slate-400 ml-auto">
                    Güncelleme: {new Date(updatedAt).toLocaleString('tr-TR')}
                  </span>
                )}
              </div>
            )}

            {loading ? (
              <div className="rounded-2xl border border-violet-100 bg-white p-8 text-center text-sm text-slate-500">
                Güncel mağaza teklifleri yükleniyor...
              </div>
            ) : fetchError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800 space-y-2">
                <AlertTriangle className="h-6 w-6 mx-auto text-rose-600" />
                <p className="font-bold">Veri kaynağına erişilemedi</p>
                <p className="text-xs">{fetchError}</p>
              </div>
            ) : kesfetMode === 'kampanyalar' ? (
              filteredCampaigns.length === 0 ? (
                <div className="rounded-2xl border border-violet-100 bg-white p-8 text-center text-sm text-slate-600 space-y-3">
                  {selectedStore !== 'all' && ['a101', 'sok'].includes(selectedStore) ? (
                    <>
                      <p>
                        <strong>{STORES[selectedStore].name}</strong> için ürün bazlı fiyat verisi henüz kapsanmıyor; resmî afiş ve kampanya bağlantıları mevcuttur.
                      </p>
                      <button
                        type="button"
                        onClick={() => setKesfetMode('afisler')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700"
                      >
                        <Newspaper className="h-4 w-4" />
                        Resmî Afiş & Katalogları Gör
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-slate-800">Bu ürün için güncel teklif bulunamadı</p>
                      {searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => handleCreateAlertFromQuery(searchQuery.trim())}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700"
                        >
                          <BellPlus className="h-4 w-4" />
                          “{searchQuery.trim()}” için hedef fiyat takibi oluştur
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCampaigns.map((item) => (
                    <CampaignCard
                      key={item.id}
                      item={item}
                      isBestOffer={bestComparableId === item.id}
                      onBought={handleOpenBought}
                      onWatchPrice={handleWatchFromCampaign}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredFlyers.map((flyer) => {
                  const store = STORES[flyer.storeId];
                  const kindLabel =
                    flyer.kind === 'poster'
                      ? 'Tam Boy Afiş'
                      : flyer.kind === 'catalog'
                        ? 'Dijital Katalog'
                        : 'Kampanya Sayfası';
                  return (
                    <a
                      key={flyer.id}
                      href={flyer.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-violet-300 hover:shadow-md"
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-violet-50 border border-violet-100">
                        {flyer.coverImage ? (
                          <img src={flyer.coverImage} alt={flyer.title} className="h-full w-full object-cover" />
                        ) : (
                          <Newspaper className="h-6 w-6 text-violet-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${store.bgLight} ${store.textColor}`}>
                            {store.name}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">{kindLabel}</span>
                        </div>
                        <h3 className="mt-1 line-clamp-2 text-sm font-bold text-slate-900">{flyer.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-500">{flyer.validRange}</p>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                    </a>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: ALIŞVERİŞ LİSTEM + KAMPANYA EŞLEŞTİRME */}
        {activeTab === 'listem' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 p-4 text-white shadow-sm">
              <h2 className="text-base font-extrabold">Alışveriş Listem & Fırsat Eşleştirici</h2>
              <p className="mt-1 text-xs text-violet-100">
                İhtiyacını yaz; güncel tekliflerle eşleştir veya satırdan doğrudan hedef fiyat takibi başlat.
              </p>
              <form onSubmit={handleAddListItem} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newListQuery}
                  onChange={(e) => setNewListQuery(e.target.value)}
                  placeholder="Listeye ürün ekle (örn: bitki çayı)..."
                  className="flex-1 rounded-xl bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  <Plus className="h-4 w-4" />
                  Ekle
                </button>
              </form>
            </div>

            {shoppingList.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Alışveriş listen henüz boş. Yukarıdan ihtiyacını ekleyebilirsin.
              </div>
            ) : (
              <div className="space-y-4">
                {shoppingList.map((item) => {
                  const matches = matchCampaigns(item.query, campaigns);
                  return (
                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setShoppingList((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, checked: !x.checked } : x)),
                            )
                          }
                          className="flex items-center gap-2.5 text-left"
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                              item.checked
                                ? 'border-violet-600 bg-violet-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {item.checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span
                            className={`text-sm font-bold ${
                              item.checked ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {item.query}
                          </span>
                        </button>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              matches.length > 0
                                ? 'bg-violet-100 text-violet-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {matches.length > 0 ? `${matches.length} teklif` : 'Eşleşme yok'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCreateAlertFromQuery(item.query, matches[0]?.price)}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-800 hover:bg-violet-100"
                          >
                            <BellPlus className="h-3.5 w-3.5" />
                            Fiyatı takip et
                          </button>
                          <button
                            type="button"
                            aria-label="Listeden sil"
                            onClick={() => setShoppingList((prev) => prev.filter((x) => x.id !== item.id))}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {matches.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {matches.slice(0, 2).map((m) => (
                            <CampaignCard
                              key={m.id}
                              item={m}
                              compact
                              onBought={handleOpenBought}
                              onWatchPrice={handleWatchFromCampaign}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: HEDEF FİYAT TAKİBİ & WEB PUSH BİLDİRİMLERİ */}
        {activeTab === 'takipler' && (
          <section className="space-y-4">
            {/* Web Push Subscription Card */}
            <div className="rounded-2xl border border-violet-200 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Telefon Bildirimleri (Web Push)</h2>
                  <p className="text-xs text-slate-500">
                    Uygulama kapalıyken bile hedef fiyatına düşen yeni tekliflerde cihazına bildirim gönderilir.
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    pushState === 'subscribed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : pushState === 'denied'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-violet-100 text-violet-800'
                  }`}
                >
                  {pushState === 'subscribed'
                    ? 'Bildirimler Açık'
                    : pushState === 'denied'
                      ? 'İzin Reddedildi'
                      : pushState === 'ios_install_required'
                        ? 'Ana Ekrana Ekle Gerekli'
                        : pushState === 'unsupported'
                          ? 'Desteklenmiyor'
                          : pushState === 'no_server'
                            ? 'Sunucu Bağlı Değil'
                            : 'Kapalı'}
                </span>
              </div>

              {pushState === 'ios_install_required' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  <strong>iPhone / iPad için:</strong> Web Push bildirimleri yalnızca uygulama Safari’de{' '}
                  <strong>Paylaş → Ana Ekrana Ekle</strong> ile eklendikten sonra çalışır.
                </div>
              )}

              {pushState === 'denied' && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
                  Tarayıcı bildirim izni reddedilmiş. Site ayarlarından bildirim iznini “İzin Ver” olarak değiştirin.
                </div>
              )}

              {pushState === 'unsupported' && (
                <div className="rounded-xl bg-slate-100 p-3 text-xs text-slate-700">
                  Bu tarayıcı/cihaz Web Push API’sini desteklemiyor.
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={pushServerUrl}
                  onChange={(e) => {
                    setPushServerUrl(e.target.value);
                    storage.savePushServerUrl(e.target.value);
                  }}
                  placeholder="Bildirim Sunucusu URL (ör: https://push.alanadin.com)"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
                />
                {pushState === 'subscribed' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={handleSendTestPush}
                      className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Deneme Bildirimi
                    </button>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={handleDisablePush}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      Kapat
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy || pushState === 'unsupported' || pushState === 'ios_install_required' || pushState === 'no_server'}
                    onClick={handleEnablePush}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Bildirimleri Aç
                  </button>
                )}
              </div>
              {pushMessage && <p className="text-xs font-medium text-violet-800">{pushMessage}</p>}
            </div>

            {/* Add Price Alert Form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <h2 className="text-base font-extrabold text-slate-900">Yeni Hedef Fiyat Takibi</h2>
              <p className="text-xs text-slate-500">
                Hedef fiyat ve altı (ör. 90 TL hedefi için 90 TL ve altı) eşleşir.
              </p>

              <form onSubmit={handleAddAlert} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={newAlertKeyword}
                  onChange={(e) => setNewAlertKeyword(e.target.value)}
                  placeholder="Ürün adı (örn: Bitki çayı)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newAlertBrand}
                  onChange={(e) => setNewAlertBrand(e.target.value)}
                  placeholder="Marka / Paket (ops.)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={newAlertTarget}
                    onChange={(e) => setNewAlertTarget(e.target.value)}
                    placeholder="Hedef TL"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700"
                  >
                    Ekle
                  </button>
                </div>
              </form>
            </div>

            {priceAlerts.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Henüz hedef fiyat takibin yok. Yukarıdan veya arama sonuçlarından ekleyebilirsin.
              </div>
            ) : (
              <div className="space-y-3">
                {priceAlerts.map((alert) => {
                  const hits = alertMatchesMap[alert.id] ?? [];
                  const isEditing = editingAlertId === alert.id;
                  return (
                    <div key={alert.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                              hits.length > 0 ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <BellRing className="h-4 w-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">
                              {alert.keyword}
                              {alert.brand ? ` (${alert.brand})` : ''}
                            </h3>
                            {isEditing ? (
                              <div className="mt-1 flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editingTargetVal}
                                  onChange={(e) => setEditingTargetVal(e.target.value)}
                                  className="w-24 rounded-lg border border-violet-300 px-2 py-0.5 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const v = parseFloat(editingTargetVal);
                                    if (!Number.isNaN(v) && v > 0) {
                                      setPriceAlerts((prev) =>
                                        prev.map((a) => (a.id === alert.id ? { ...a, targetPrice: v } : a)),
                                      );
                                    }
                                    setEditingAlertId(null);
                                  }}
                                  className="rounded-lg bg-violet-600 px-2 py-0.5 text-[11px] font-bold text-white"
                                >
                                  Kaydet
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">
                                Hedef: <strong className="text-violet-700">{formatTL(alert.targetPrice)} ve altı</strong>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {hits.length > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                              <TrendingDown className="h-3 w-3" />
                              {hits.length} Uygun Teklif
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                              Bekleniyor
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label="Hedefi düzenle"
                            onClick={() => {
                              setEditingAlertId(alert.id);
                              setEditingTargetVal(String(alert.targetPrice));
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-violet-50 hover:text-violet-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Takibi sil"
                            onClick={() => setPriceAlerts((prev) => prev.filter((a) => a.id !== alert.id))}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {hits.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {hits.slice(0, 2).map((h) => (
                            <CampaignCard
                              key={h.id}
                              item={h}
                              compact
                              onBought={handleOpenBought}
                              onWatchPrice={handleWatchFromCampaign}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: KUMBARAM (AYLIK & YILLIK TASARRUF) */}
        {activeTab === 'kumbaram' && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 p-4 text-white shadow-sm">
                <p className="text-xs font-semibold text-violet-100">Bu Ayki Tasarrufun</p>
                <p className="mt-1 text-2xl font-extrabold">{formatTL(kumbaraStats.monthlySavings)}</p>
              </div>
              <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-sm">
                <p className="text-xs font-semibold text-slate-300">Yıllık Toplam Tasarruf</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-300">{formatTL(kumbaraStats.yearlySavings)}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Toplam Ödenen</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">{formatTL(kumbaraStats.totalPaid)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenBought()}
                  className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700"
                >
                  <Plus className="h-4 w-4" />
                  Manuel Ekle
                </button>
              </div>
            </div>

            {Object.keys(kumbaraStats.byStore).length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                  <Store className="h-4 w-4 text-violet-600" />
                  Mağaza Bazlı Tasarruf Dağılımı
                </h3>
                <div className="space-y-2.5">
                  {Object.entries(kumbaraStats.byStore).map(([sId, amount]) => {
                    const st = STORES[sId as StoreId];
                    const pct =
                      kumbaraStats.yearlySavings > 0
                        ? Math.min(100, Math.round((amount / kumbaraStats.yearlySavings) * 100))
                        : 0;
                    return (
                      <div key={sId}>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-slate-700">{st?.name ?? sId}</span>
                          <span className="text-violet-700">{formatTL(amount)}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-violet-100">
                          <div className="h-full rounded-full bg-violet-600" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Alışveriş & Tasarruf Geçmişi</h3>
              {purchases.length === 0 ? (
                <p className="text-xs text-slate-500">Henüz kayıtlı alışveriş yok. “Aldım” veya “Manuel Ekle” ile ekleyebilirsiniz.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {purchases.map((p) => {
                    const st = STORES[p.storeId];
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.bgLight} ${st.textColor}`}>
                              {st.shortName}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(p.purchasedAt).toLocaleDateString('tr-TR')}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-sm font-bold text-slate-900">{p.title}</p>
                          <p className="text-xs text-slate-500">
                            Ödenen: {formatTL(p.paidAmount)}
                            {p.normalAmount !== null ? ` • Referans: ${formatTL(p.normalAmount)}` : ''} ({p.quantityNote})
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-extrabold text-violet-700">
                            {p.savings !== null ? `+${formatTL(p.savings)}` : 'Tasarruf hesaplanmadı'}
                          </span>
                          <button
                            type="button"
                            aria-label="Kaydı sil"
                            onClick={() => setPurchases((prev) => prev.filter((x) => x.id !== p.id))}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 5: EVDEKİLERLE NE YAPABİLİRİM? (Mevcut yapı korundu) */}
        {activeTab === 'tarifler' && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-purple-50 p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ChefHat className="h-5 w-5 text-violet-700" />
                  <h2 className="text-base font-extrabold text-slate-900">Evdekilerle Ne Yapabilirim?</h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    geminiKey.trim()
                      ? 'bg-violet-600 text-white'
                      : 'bg-white text-violet-700 border border-violet-200'
                  }`}
                >
                  {geminiKey.trim() ? 'Gemini AI Aktif' : 'Yerel Akıllı Motor'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Satın aldığın ürünü ve evdeki malzemeleri yaz; bütçene uygun tarif veya proje fikri üretelim.
              </p>

              <div className="mt-3 space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Alınan Ürün</label>
                  <input
                    type="text"
                    value={recipeTargetItem}
                    onChange={(e) => setRecipeTargetItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleGenerateRecipes();
                      }
                    }}
                    placeholder="Örn: Sütaş Süzme Yoğurt (2 Kutu) veya El Örgü İpliği (630 m)"
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['Süzme Yoğurt (2 Kutu)', 'İçim Süzme Peynir', 'Piliç Sucuk', 'Makarna', 'Örgü İpliği (3 Yumak)'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setRecipeTargetItem(preset);
                          handleGenerateRecipes(preset);
                        }}
                        className="rounded-full bg-white border border-violet-200 px-2.5 py-0.5 text-[11px] font-semibold text-violet-800 hover:bg-violet-100"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Evdeki Malzemeler / Araçlar</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {pantry.map((ing) => (
                      <span
                        key={ing}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-violet-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                      >
                        {ing}
                        <button
                          type="button"
                          onClick={() => setPantry((prev) => prev.filter((x) => x !== ing))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPantryItem}
                      onChange={(e) => setNewPantryItem(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newPantryItem.trim()) {
                          e.preventDefault();
                          setPantry((prev) => [...prev, newPantryItem.trim()]);
                          setNewPantryItem('');
                        }
                      }}
                      placeholder="Malzeme ekle (örn: pirinç, şiş 4.5mm)..."
                      className="flex-1 rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newPantryItem.trim()) {
                          setPantry((prev) => [...prev, newPantryItem.trim()]);
                          setNewPantryItem('');
                        }
                      }}
                      className="rounded-xl bg-violet-200 px-3 py-1.5 text-xs font-bold text-violet-950 hover:bg-violet-300"
                    >
                      Ekle
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    disabled={recipeLoading}
                    onClick={() => handleGenerateRecipes()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-violet-700 disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {recipeLoading ? 'Öneriler Hazırlanıyor...' : 'Öneri Üret'}
                  </button>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => {
                        setGeminiKey(e.target.value);
                        storage.saveGeminiKey(e.target.value);
                      }}
                      placeholder="Gemini API Anahtarı (opsiyonel)"
                      className="sm:w-52 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
                    />
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11px] font-bold text-violet-700 underline hover:text-violet-900"
                    >
                      Ücretsiz Al
                    </a>
                  </div>
                </div>
                {recipeStatus && <p className="text-xs font-semibold text-violet-800">{recipeStatus}</p>}
                {recipeError && <p className="text-xs font-medium text-rose-700">{recipeError}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recipes.map((rec) => (
                <article key={rec.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-800 uppercase">
                      {rec.type === 'hobi' ? 'Hobi / Proje' : 'Mutfak Tarifi'}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {rec.prepTime} • {rec.servingsOrSize}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-extrabold text-slate-900">{rec.title}</h3>
                  {rec.costNote && (
                    <p className="mt-1 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">
                      {rec.costNote}
                    </p>
                  )}
                  <div className="mt-2.5 text-xs text-slate-600">
                    <p>
                      <strong className="text-slate-800">Kullanılanlar:</strong> {rec.usedIngredients.join(', ')}
                    </p>
                    <p className="mt-1">
                      <strong className="text-slate-800">Ek İhtiyaç:</strong> {rec.extraNeeded.join(', ')}
                    </p>
                  </div>
                  <ol className="mt-3 list-decimal list-inside space-y-1 text-xs text-slate-700">
                    {rec.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        alertHitCount={totalAlertHits}
        listCount={shoppingList.filter((i) => !i.checked).length}
      />

      {showBoughtModal && (
        <BoughtModal
          initialItem={boughtModalItem}
          onClose={() => {
            setShowBoughtModal(false);
            setBoughtModalItem(null);
          }}
          onSave={handleSavePurchase}
        />
      )}
    </div>
  );
}
