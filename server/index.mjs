import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import webpush from 'web-push';
import { checkAlertsAndNotify } from './push-service.mjs';
import { SubscriptionStore } from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';
const CAMPAIGNS_PATH = path.resolve(__dirname, process.env.CAMPAIGNS_JSON_PATH || '../public/data/campaigns.json');
const APP_BASE_URL = process.env.APP_BASE_URL || 'https://ustunkayaeylul72.github.io/Market-Kumbarasi/';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

const store = new SubscriptionStore(path.join(__dirname, 'data', 'subscriptions.json'));

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Device-Token',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 204, {});
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(res, 200, {
      ok: true,
      vapidConfigured: Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY),
      vapidPublicKey: VAPID_PUBLIC_KEY || null,
    });
  }

  try {
    if (req.method === 'POST' && url.pathname === '/api/push/subscribe') {
      const body = await readBody(req);
      if (!body.subscription || !body.subscription.endpoint) {
        return sendJson(res, 400, { error: 'Geçersiz PushSubscription' });
      }
      const token = req.headers['x-device-token'] || body.deviceToken || '';
      const result = store.registerDevice({
        deviceId: body.deviceId,
        deviceToken: String(token),
        subscription: body.subscription,
        alerts: body.alerts,
      });
      if (result.error) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 200, result);
    }

    if (req.method === 'PUT' && url.pathname === '/api/alerts/sync') {
      const body = await readBody(req);
      const token = String(req.headers['x-device-token'] || '');
      const result = store.syncAlerts(body.deviceId, token, body.alerts);
      if (result.error) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/push/unsubscribe') {
      const body = await readBody(req);
      const token = String(req.headers['x-device-token'] || '');
      const result = store.unsubscribeDevice(body.deviceId, token);
      if (result.error) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/push/test') {
      if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
        return sendJson(res, 503, { error: 'VAPID anahtarları sunucuda yapılandırılmamış' });
      }
      const body = await readBody(req);
      const token = String(req.headers['x-device-token'] || '');
      const dev = store.verifyDevice(body.deviceId, token);
      if (!dev) return sendJson(res, 403, { error: 'Yetkisiz veya kayıtlı olmayan cihaz' });

      const payload = JSON.stringify({
        title: 'Market Kumbarası — Deneme Bildirimi',
        body: 'Harika! Hedef fiyat bildirimleri bu cihazda aktif.',
        url: `${APP_BASE_URL}?tab=takipler`,
        tag: 'mk-test',
      });
      try {
        await webpush.sendNotification(dev.subscription, payload);
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          store.removeDeviceById(dev.deviceId);
        }
        return sendJson(res, 502, { error: `Push gönderilemedi: ${err?.message || 'hata'}` });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/push/check-now') {
      if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
        return sendJson(res, 503, { error: 'VAPID anahtarları yapılandırılmamış' });
      }
      const campaigns = JSON.parse(fs.readFileSync(CAMPAIGNS_PATH, 'utf8')).items || [];
      const summary = await checkAlertsAndNotify({
        campaigns,
        webPushClient: webpush,
        store,
        appBaseUrl: APP_BASE_URL,
      });
      return sendJson(res, 200, summary);
    }

    return sendJson(res, 404, { error: 'Bulunamadı' });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Sunucu hatası' });
  }
});

server.listen(PORT, () => {
  console.log(`Market Kumbarası Push Sunucusu :${PORT} portunda çalışıyor`);
});
