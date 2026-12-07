import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import webpush from 'web-push';
import { checkAlertsAndNotify } from './push-service.mjs';
import { SubscriptionStore } from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';
const CAMPAIGNS_PATH = path.resolve(__dirname, process.env.CAMPAIGNS_JSON_PATH || '../public/data/campaigns.json');
const APP_BASE_URL = process.env.APP_BASE_URL || 'https://ustunkayaeylul72.github.io/Market-Kumbarasi/';

if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error('HATA: VAPID_PUBLIC_KEY ve VAPID_PRIVATE_KEY tanımlı olmalıdır.');
  process.exit(1);
}

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const store = new SubscriptionStore(path.join(__dirname, 'data', 'subscriptions.json'));
const campaigns = JSON.parse(fs.readFileSync(CAMPAIGNS_PATH, 'utf8')).items || [];

const summary = await checkAlertsAndNotify({
  campaigns,
  webPushClient: webpush,
  store,
  appBaseUrl: APP_BASE_URL,
});

console.log('Bildirim kontrolü tamamlandı:', summary);
