import { findAlertMatches } from './matcher.mjs';

const STORE_NAMES = {
  bim: 'BİM',
  a101: 'A101',
  sok: 'ŞOK',
  migros: 'Migros',
  gratis: 'Gratis',
  watsons: 'Watsons',
  eve: 'EVE',
};

export async function checkAlertsAndNotify({ campaigns, webPushClient, store, appBaseUrl = './' }) {
  const devices = store.listDevices();
  const summary = { checkedDevices: devices.length, sent: 0, skippedDuplicate: 0, removedExpired: 0, errors: 0 };
  const inFlightKeys = new Set();

  for (const dev of devices) {
    if (!dev.subscription || !Array.isArray(dev.alerts) || dev.alerts.length === 0) continue;

    for (const alert of dev.alerts) {
      if (!alert.active) continue;
      const matches = findAlertMatches(alert, campaigns);
      if (matches.length === 0) continue;

      const best = matches[0];
      const dedupKey = `${dev.deviceId}::${alert.id}::${best.id}::${best.price}`;
      if (inFlightKeys.has(dedupKey) || store.hasNotified(dev.deviceId, `${alert.id}::${best.id}::${best.price}`)) {
        summary.skippedDuplicate += 1;
        continue;
      }
      inFlightKeys.add(dedupKey);

      const storeLabel = STORE_NAMES[best.storeId] ?? best.storeId;
      const condText = best.cardCondition && best.cardCondition !== 'Koşulsuz' ? ` · ${best.cardCondition}` : '';
      const baseClean = appBaseUrl.endsWith('/') ? appBaseUrl : `${appBaseUrl}/`;
      const targetUrl = `${baseClean}?tab=kesfet&offerId=${encodeURIComponent(best.id)}&q=${encodeURIComponent(alert.keyword)}`;

      const payload = JSON.stringify({
        title: `Fiyat Düştü: ${best.title}`,
        body: `${storeLabel} · ${best.price.toFixed(2).replace('.', ',')} TL (${best.unitQuantity})${condText}`,
        url: targetUrl,
        offerId: best.id,
        tag: `mk-alert-${alert.id}`,
      });

      try {
        await webPushClient.sendNotification(dev.subscription, payload);
        store.markNotified(dev.deviceId, `${alert.id}::${best.id}::${best.price}`);
        summary.sent += 1;
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          store.removeDeviceById(dev.deviceId);
          summary.removedExpired += 1;
          break;
        }
        summary.errors += 1;
      }
    }
  }

  return summary;
}
