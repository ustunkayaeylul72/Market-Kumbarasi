import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { findAlertMatches, matchCampaigns } from '../matcher.mjs';
import { checkAlertsAndNotify } from '../push-service.mjs';
import { SubscriptionStore } from '../store.mjs';

const SAMPLE_CAMPAIGNS = [
  {
    id: 'milk-1',
    storeId: 'bim',
    title: 'SEK %0,5 Yağlı Süt 1 L',
    brand: 'SEK',
    category: 'Süt & Kahvaltılık',
    price: 44.5,
    originalPrice: null,
    unitQuantity: '1 L',
    promoType: 'aktuel',
    cardCondition: 'Koşulsuz',
    dateStatus: 'active',
  },
  {
    id: 'waf-1',
    storeId: 'bim',
    title: 'Ülker Sütlü Gofret 36 g',
    brand: 'Ülker',
    category: 'Atıştırmalık',
    price: 12.0,
    originalPrice: null,
    unitQuantity: '36 g',
    promoType: 'aktuel',
    cardCondition: 'Koşulsuz',
    dateStatus: 'active',
  },
  {
    id: 'ayran-1',
    storeId: 'bim',
    title: 'Dost Ayran 1 L',
    brand: 'Dost',
    category: 'Süt & Kahvaltılık',
    price: 29.0,
    originalPrice: null,
    unitQuantity: '1 L',
    promoType: 'aktuel',
    cardCondition: 'Koşulsuz',
    dateStatus: 'active',
  },
  {
    id: 'tea-90',
    storeId: 'migros',
    title: 'Doğadan Bitki Çayı 20 Poşet',
    brand: 'Doğadan',
    category: 'İçecek',
    price: 90.0,
    originalPrice: 125.0,
    unitQuantity: '20 Poşet',
    promoType: 'standart_indirim',
    cardCondition: 'Money Kart ile',
    dateStatus: 'active',
  },
  {
    id: 'tea-9001',
    storeId: 'bim',
    title: 'Lipton Bitki Çayı 20 Poşet',
    brand: 'Lipton',
    category: 'İçecek',
    price: 90.01,
    originalPrice: null,
    unitQuantity: '20 Poşet',
    promoType: 'aktuel',
    cardCondition: 'Koşulsuz',
    dateStatus: 'active',
  },
  {
    id: 'tea-80',
    storeId: 'migros',
    title: 'Doğadan Ihlamur Bitki Çayı 20 Poşet',
    brand: 'Doğadan',
    category: 'İçecek',
    price: 80.0,
    originalPrice: 120.0,
    unitQuantity: '20 Poşet',
    promoType: 'standart_indirim',
    cardCondition: 'Money Kart ile',
    dateStatus: 'active',
  },
  {
    id: '1p1-100',
    storeId: 'migros',
    title: 'Selpak Peçete 100lü',
    brand: 'Selpak',
    category: 'Temizlik & Kağıt',
    price: 100.0,
    originalPrice: 200.0,
    unitQuantity: '2 Paket',
    promoType: '1_alana_1_bedava',
    cardCondition: 'Money Kart ile',
    dateStatus: 'active',
  },
];

test('1. "Süt" araması süt döndürür, sütlü gofret ve ayranı eler', () => {
  const res = matchCampaigns('Süt', SAMPLE_CAMPAIGNS);
  assert.equal(res.length, 1);
  assert.equal(res[0].id, 'milk-1');
});

test('2. "Bitki çayı" 90 TL hedefi: 90 TL ve 80 TL eşleşir, 90.01 TL eşleşmez', () => {
  const alert = { id: 'a1', keyword: 'Bitki çayı', targetPrice: 90, active: true };
  const hits = findAlertMatches(alert, SAMPLE_CAMPAIGNS);
  const ids = hits.map((h) => h.id);
  assert.ok(ids.includes('tea-90'));
  assert.ok(ids.includes('tea-80'));
  assert.ok(!ids.includes('tea-9001'));
  assert.equal(hits[0].id, 'tea-80');
});

test('3. 100 TL 1+1 teklifi 60 TL kasa hedefini tetiklemez', () => {
  const alert = { id: 'a2', keyword: 'Peçete', targetPrice: 60, active: true };
  const hits = findAlertMatches(alert, SAMPLE_CAMPAIGNS);
  assert.equal(hits.length, 0);
});

test('4. Push sunucusu yeni eşleşmeyi 1 kez bildirir, tekrarda bildirmez ve silince durur', async () => {
  const tmpFile = path.join(os.tmpdir(), `mk-sub-${Date.now()}.json`);
  const store = new SubscriptionStore(tmpFile);
  const reg = store.registerDevice({
    subscription: { endpoint: 'https://push.example/1', keys: { p256dh: 'k', auth: 'a' } },
    alerts: [{ id: 'a-tea', keyword: 'Bitki çayı', targetPrice: 90, active: true }],
  });

  // Başka cihaz token'ı ile değişiklik engellenmeli
  const badSync = store.syncAlerts(reg.deviceId, 'wrong-token', []);
  assert.equal(badSync.status, 403);

  const sentPayloads = [];
  const mockPush = {
    async sendNotification(sub, payload) {
      sentPayloads.push(JSON.parse(payload));
    },
  };

  // İlk kontrol -> 1 bildirim gider
  const s1 = await checkAlertsAndNotify({
    campaigns: SAMPLE_CAMPAIGNS,
    webPushClient: mockPush,
    store,
    appBaseUrl: 'https://ustunkayaeylul72.github.io/Market-Kumbarasi/',
  });
  assert.equal(s1.sent, 1);
  assert.equal(sentPayloads.length, 1);
  assert.ok(sentPayloads[0].body.includes('Money Kart ile'));
  assert.ok(sentPayloads[0].url.includes('offerId=tea-80'));

  // İkinci kontrol (aynı veri) -> yinelenen bildirim gitmez
  const s2 = await checkAlertsAndNotify({
    campaigns: SAMPLE_CAMPAIGNS,
    webPushClient: mockPush,
    store,
    appBaseUrl: 'https://ustunkayaeylul72.github.io/Market-Kumbarasi/',
  });
  assert.equal(s2.sent, 0);
  assert.equal(s2.skippedDuplicate, 1);

  // Takip silinir veya abonelik kapatılırsa -> bildirim gitmez
  store.syncAlerts(reg.deviceId, reg.deviceToken, []);
  const s3 = await checkAlertsAndNotify({
    campaigns: SAMPLE_CAMPAIGNS,
    webPushClient: mockPush,
    store,
  });
  assert.equal(s3.sent, 0);

  fs.rmSync(tmpFile, { force: true });
});

test('5. Süresi dolmuş abonelik (410 Gone) temizlenir', async () => {
  const tmpFile = path.join(os.tmpdir(), `mk-sub-exp-${Date.now()}.json`);
  const store = new SubscriptionStore(tmpFile);
  store.registerDevice({
    subscription: { endpoint: 'https://push.example/expired', keys: { p256dh: 'k', auth: 'a' } },
    alerts: [{ id: 'a-tea', keyword: 'Bitki çayı', targetPrice: 90, active: true }],
  });

  const gonePush = {
    async sendNotification() {
      const err = new Error('Gone');
      err.statusCode = 410;
      throw err;
    },
  };

  const s = await checkAlertsAndNotify({
    campaigns: SAMPLE_CAMPAIGNS,
    webPushClient: gonePush,
    store,
  });
  assert.equal(s.removedExpired, 1);
  assert.equal(store.listDevices().length, 0);
  fs.rmSync(tmpFile, { force: true });
});
