import { CampaignItem, DateStatus, PriceAlert } from '../types';

const TR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  I: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

export function normalizeTr(input: string): string {
  return input
    .split('')
    .map((ch) => TR_MAP[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeTr(input: string): string[] {
  return normalizeTr(input)
    .split(/[^a-z0-9.,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Çoklu paket (ör. "6 x 200 ml", "2x250 g") ve tekli miktarlardan toplam birim fiyatı hesaplar.
 */
export function computeUnitPrice(
  price: number,
  unitQty: string,
  promoType?: CampaignItem['promoType'],
): { label: string; value: number | null; unitType: 'kg' | 'L' | 'adet' | null; packCount: number } {
  if (!Number.isFinite(price) || price <= 0) {
    return { label: 'Birim hesaplanamadı', value: null, unitType: null, packCount: 1 };
  }

  // 1 alana 1 bedava -> 2 adet
  if (promoType === '1_alana_1_bedava') {
    const perItem = Math.floor((price / 2) * 100) / 100;
    return {
      label: `${perItem.toFixed(2).replace('.', ',')} TL / adet`,
      value: perItem,
      unitType: 'adet',
      packCount: 2,
    };
  }

  const norm = normalizeTr(unitQty);
  // Multi-pack: "6 x 200 ml" or "2x250 g"
  const multiMatch = norm.match(/(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|adet|rulo|poset|li|li|lu)/i);
  if (multiMatch) {
    const count = parseInt(multiMatch[1], 10);
    const singleVal = parseFloat(multiMatch[2].replace(',', '.'));
    const unit = multiMatch[3].toLowerCase();
    const totalVal = count * singleVal;
    return formatUnitResult(price, totalVal, unit, count);
  }

  // Single pack: "180 g", "1 L", "20'li", "40'li"
  const singleMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|adet|rulo|poset|yaprak|li|lu)/i);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1].replace(',', '.'));
    const unit = singleMatch[2].toLowerCase();
    return formatUnitResult(price, val, unit, 1);
  }

  return { label: 'Birim doğrulanamadı', value: null, unitType: null, packCount: 1 };
}

function formatUnitResult(
  price: number,
  totalVal: number,
  unit: string,
  packCount: number,
): { label: string; value: number | null; unitType: 'kg' | 'L' | 'adet' | null; packCount: number } {
  if (!Number.isFinite(totalVal) || totalVal <= 0) {
    return { label: 'Birim doğrulanamadı', value: null, unitType: null, packCount };
  }
  if (unit === 'g' || unit === 'gr') {
    const kg = totalVal / 1000;
    const val = Math.round((price / kg) * 100) / 100;
    return { label: `${val.toFixed(2).replace('.', ',')} TL / kg`, value: val, unitType: 'kg', packCount };
  }
  if (unit === 'kg') {
    const val = Math.round((price / totalVal) * 100) / 100;
    return { label: `${val.toFixed(2).replace('.', ',')} TL / kg`, value: val, unitType: 'kg', packCount };
  }
  if (unit === 'ml') {
    const liters = totalVal / 1000;
    const val = Math.round((price / liters) * 100) / 100;
    return { label: `${val.toFixed(2).replace('.', ',')} TL / L`, value: val, unitType: 'L', packCount };
  }
  if (unit === 'l' || unit === 'lt') {
    const val = Math.round((price / totalVal) * 100) / 100;
    return { label: `${val.toFixed(2).replace('.', ',')} TL / L`, value: val, unitType: 'L', packCount };
  }
  if (['adet', 'rulo', 'poset', 'li', 'lu'].includes(unit)) {
    const val = Math.round((price / totalVal) * 100) / 100;
    return { label: `${val.toFixed(2).replace('.', ',')} TL / adet`, value: val, unitType: 'adet', packCount: totalVal };
  }
  return { label: 'Birim doğrulanamadı', value: null, unitType: null, packCount };
}

const MILK_FALSE_POSITIVES = ['sutlu', 'ayran', 'sutlac', 'sut misir', 'cikolata', 'gofret', 'biskuvi', 'kek', 'kahve', 'krem', 'sabun', 'losyon', 'duş', 'dus'];

/**
 * Ürün adı, marka, kategori ve paket bilgisiyle güvenilir eşleştirme ve puanlama yapar.
 * Arama ve hedef fiyat bildirimi aynı mantığı kullanır.
 */
export function scoreCampaignMatch(query: string, item: CampaignItem): number {
  const qNorm = normalizeTr(query);
  if (!qNorm) return 0;

  // Süresi dolmuş teklifler güncel fırsat olarak gösterilmez
  if (item.dateStatus === 'expired') return 0;

  const tokens = tokenizeTr(qNorm);
  if (tokens.length === 0) return 0;

  const titleNorm = normalizeTr(item.title);
  const brandNorm = normalizeTr(item.brand);
  const catNorm = normalizeTr(item.category);
  const unitNorm = normalizeTr(item.unitQuantity);
  const fullHaystack = `${titleNorm} ${brandNorm} ${catNorm} ${unitNorm}`;
  const titleWords = new Set(tokenizeTr(`${titleNorm} ${brandNorm} ${unitNorm}`));

  // Özel kural: kullanıcı yalnızca "süt" arıyorsa sütlü gofret, ayran, sütlaç vb. elenir
  if (tokens.includes('sut') && !tokens.includes('sutlu') && !tokens.includes('ayran') && !tokens.includes('sutlac')) {
    const hasPlainMilkWord = titleWords.has('sut') || titleWords.has('sutu') || /\bsut\b/.test(titleNorm);
    const hasFalsePositive = MILK_FALSE_POSITIVES.some((fp) => titleNorm.includes(fp) || catNorm.includes('atistirmalik') || catNorm.includes('kisisel'));
    if (!hasPlainMilkWord || hasFalsePositive) {
      return 0;
    }
  }

  let score = 0;
  for (const tok of tokens) {
    const isNumericPack = /^\d+/.test(tok);
    const wordExact = titleWords.has(tok) || new RegExp(`(^|\\s)${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(fullHaystack);
    const inTitle = titleNorm.includes(tok);
    const inBrand = brandNorm.includes(tok);
    const inCat = catNorm.includes(tok);
    const inUnit = unitNorm.includes(tok);

    if (isNumericPack) {
      // Paket/gramaj token'ı varsa title veya unitQuantity içinde geçmeli
      if (!inTitle && !inUnit) return 0;
      score += 15;
    } else if (wordExact) {
      score += inTitle ? 20 : inBrand ? 15 : 8;
    } else if (inTitle || inBrand) {
      // Kısmi alt-dize eşleşmesi sadece kısa olmayan tokenlarda kabul edilir
      if (tok.length < 3) return 0;
      score += 10;
    } else if (inCat) {
      score += 5;
    } else {
      return 0;
    }
  }

  // Marka veya tam ifade bonusu
  if (titleNorm.includes(qNorm)) score += 25;
  if (brandNorm === qNorm) score += 20;

  return score;
}

export function matchCampaigns(query: string, campaigns: CampaignItem[]): CampaignItem[] {
  return campaigns
    .map((item) => ({ item, score: scoreCampaignMatch(query, item) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => {
      // Önce yüksek alaka grubu (direct match vs category), sonra kasa fiyatı
      const tierA = a.score >= 20 ? 1 : 0;
      const tierB = b.score >= 20 ? 1 : 0;
      if (tierA !== tierB) return tierB - tierA;
      if (a.item.price !== b.item.price) return a.item.price - b.item.price;
      return b.score - a.score;
    })
    .map((x) => x.item);
}

export function isOfferEligibleForAlert(item: CampaignItem): boolean {
  if (!Number.isFinite(item.price) || item.price <= 0) return false;
  if (item.dateStatus === 'expired') return false;
  return true;
}

export function findAlertMatches(alert: PriceAlert, campaigns: CampaignItem[]): CampaignItem[] {
  if (!alert.active) return [];
  const fullQuery = [alert.keyword, alert.brand, alert.packSize].filter(Boolean).join(' ');
  return matchCampaigns(fullQuery, campaigns).filter(
    (c) => isOfferEligibleForAlert(c) && c.price <= alert.targetPrice,
  );
}

export function formatTL(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateStatusLabel(status?: DateStatus, validFrom?: string | null, validUntil?: string | null): string {
  if (status === 'upcoming') {
    return `Yakında (${validFrom ?? validUntil ?? 'Tarih yakında'})`;
  }
  if (status === 'expired') {
    return 'Süresi doldu';
  }
  if (!validUntil && !validFrom) {
    return 'Tarih belirsiz';
  }
  if (validFrom && validUntil && validFrom !== validUntil) {
    return `${validFrom} – ${validUntil}`;
  }
  return validUntil ?? validFrom ?? 'Tarih belirsiz';
}
