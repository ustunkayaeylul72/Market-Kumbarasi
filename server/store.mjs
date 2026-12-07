import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class SubscriptionStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = { devices: {} };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (parsed && typeof parsed.devices === 'object') {
          this.data = parsed;
        }
      }
    } catch {
      this.data = { devices: {} };
    }
  }

  _save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  registerDevice({ deviceId, deviceToken, subscription, alerts = [] }) {
    const existing = deviceId && this.data.devices[deviceId];
    if (existing) {
      if (existing.deviceToken !== deviceToken) {
        return { error: 'Yetkisiz cihaz erişimi', status: 403 };
      }
      existing.subscription = subscription;
      existing.updatedAt = new Date().toISOString();
      this._save();
      return { deviceId, deviceToken };
    }

    const newId = crypto.randomUUID();
    const newToken = crypto.randomBytes(24).toString('hex');
    this.data.devices[newId] = {
      deviceId: newId,
      deviceToken: newToken,
      subscription,
      alerts: Array.isArray(alerts) ? alerts : [],
      notifiedKeys: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this._save();
    return { deviceId: newId, deviceToken: newToken };
  }

  verifyDevice(deviceId, deviceToken) {
    const dev = this.data.devices[deviceId];
    if (!dev) return null;
    if (dev.deviceToken !== deviceToken) return false;
    return dev;
  }

  syncAlerts(deviceId, deviceToken, alerts) {
    const dev = this.verifyDevice(deviceId, deviceToken);
    if (dev === null) return { error: 'Cihaz bulunamadı', status: 404 };
    if (dev === false) return { error: 'Yetkisiz cihaz erişimi', status: 403 };
    dev.alerts = Array.isArray(alerts) ? alerts : [];
    dev.updatedAt = new Date().toISOString();
    this._save();
    return { ok: true, count: dev.alerts.length };
  }

  unsubscribeDevice(deviceId, deviceToken) {
    const dev = this.verifyDevice(deviceId, deviceToken);
    if (dev === null) return { ok: true };
    if (dev === false) return { error: 'Yetkisiz cihaz erişimi', status: 403 };
    delete this.data.devices[deviceId];
    this._save();
    return { ok: true };
  }

  removeDeviceById(deviceId) {
    if (this.data.devices[deviceId]) {
      delete this.data.devices[deviceId];
      this._save();
    }
  }

  hasNotified(deviceId, key) {
    const dev = this.data.devices[deviceId];
    return Boolean(dev && dev.notifiedKeys.includes(key));
  }

  markNotified(deviceId, key) {
    const dev = this.data.devices[deviceId];
    if (!dev) return;
    if (!dev.notifiedKeys.includes(key)) {
      dev.notifiedKeys.push(key);
      if (dev.notifiedKeys.length > 500) {
        dev.notifiedKeys = dev.notifiedKeys.slice(-500);
      }
      this._save();
    }
  }

  listDevices() {
    return Object.values(this.data.devices);
  }
}
