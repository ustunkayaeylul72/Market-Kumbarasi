import { PriceAlert } from '../types';
import { storage } from './storage';

export type PushSupportState =
  | 'unsupported'
  | 'ios_install_required'
  | 'denied'
  | 'no_server'
  | 'unsubscribed'
  | 'subscribed';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosSafariWithoutStandalone(): boolean {
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

export async function getPushStatus(serverUrl: string): Promise<{
  state: PushSupportState;
  vapidPublicKey?: string;
  error?: string;
}> {
  if (isIosSafariWithoutStandalone()) {
    return { state: 'ios_install_required' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { state: 'unsupported' };
  }
  if (Notification.permission === 'denied') {
    return { state: 'denied' };
  }
  if (!serverUrl) {
    return { state: 'no_server' };
  }

  try {
    const res = await fetch(`${serverUrl}/health`);
    if (!res.ok) return { state: 'no_server', error: `Sunucu ${res.status}` };
    const health = (await res.json()) as { ok: boolean; vapidPublicKey?: string | null };
    if (!health.vapidPublicKey) {
      return { state: 'no_server', error: 'Bildirim sunucusunda VAPID anahtarı eksik' };
    }

    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    const auth = storage.getPushAuth();
    if (sub && auth.deviceId && auth.deviceToken) {
      return { state: 'subscribed', vapidPublicKey: health.vapidPublicKey };
    }
    return { state: 'unsubscribed', vapidPublicKey: health.vapidPublicKey };
  } catch {
    return { state: 'no_server', error: 'Bildirim sunucusuna bağlanılamadı' };
  }
}

export async function subscribePush(serverUrl: string, alerts: PriceAlert[]): Promise<{ ok: boolean; message: string }> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    return { ok: false, message: 'Tarayıcı bildirim izni reddedildi.' };
  }

  const healthRes = await fetch(`${serverUrl}/health`);
  const health = (await healthRes.json()) as { vapidPublicKey?: string };
  if (!health.vapidPublicKey) {
    return { ok: false, message: 'Sunucu VAPID genel anahtarı bulunamadı.' };
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const appServerKey = urlBase64ToUint8Array(health.vapidPublicKey);
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey.buffer as ArrayBuffer,
    });
  }

  const auth = storage.getPushAuth();
  const res = await fetch(`${serverUrl}/api/push/subscribe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth.deviceToken ? { 'X-Device-Token': auth.deviceToken } : {}),
    },
    body: JSON.stringify({
      deviceId: auth.deviceId || undefined,
      deviceToken: auth.deviceToken || undefined,
      subscription: sub.toJSON(),
      alerts,
    }),
  });

  const data = (await res.json()) as { deviceId?: string; deviceToken?: string; error?: string };
  if (!res.ok || !data.deviceId || !data.deviceToken) {
    return { ok: false, message: data.error || 'Abonelik kaydedilemedi.' };
  }
  storage.savePushAuth(data.deviceId, data.deviceToken);
  return { ok: true, message: 'Telefon bildirimleri bu cihaz için aktif edildi.' };
}

export async function syncAlertsToServer(serverUrl: string, alerts: PriceAlert[]): Promise<void> {
  if (!serverUrl) return;
  const auth = storage.getPushAuth();
  if (!auth.deviceId || !auth.deviceToken) return;
  await fetch(`${serverUrl}/api/alerts/sync`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Token': auth.deviceToken,
    },
    body: JSON.stringify({ deviceId: auth.deviceId, alerts }),
  }).catch(() => undefined);
}

export async function sendTestPush(serverUrl: string): Promise<{ ok: boolean; message: string }> {
  const auth = storage.getPushAuth();
  if (!auth.deviceId || !auth.deviceToken) {
    return { ok: false, message: 'Önce bildirimleri açmalısınız.' };
  }
  const res = await fetch(`${serverUrl}/api/push/test`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Token': auth.deviceToken,
    },
    body: JSON.stringify({ deviceId: auth.deviceId }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok) return { ok: false, message: data.error || 'Deneme bildirimi gönderilemedi.' };
  return { ok: true, message: 'Deneme bildirimi gönderildi!' };
}

export async function unsubscribePush(serverUrl: string): Promise<{ ok: boolean; message: string }> {
  const auth = storage.getPushAuth();
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  }
  if (serverUrl && auth.deviceId && auth.deviceToken) {
    await fetch(`${serverUrl}/api/push/unsubscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Token': auth.deviceToken,
      },
      body: JSON.stringify({ deviceId: auth.deviceId }),
    }).catch(() => undefined);
  }
  storage.clearPushAuth();
  return { ok: true, message: 'Bildirimler kapatıldı.' };
}
