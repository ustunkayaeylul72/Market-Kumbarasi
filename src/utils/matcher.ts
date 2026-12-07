import { CampaignItem, PriceAlert } from '../types';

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
    .trim();
}

export function matchCampaigns(query: string, campaigns: CampaignItem[]): CampaignItem[] {
  const tokens = normalizeTr(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  return campaigns
    .filter((item) => {
      const haystack = normalizeTr(`${item.title} ${item.brand} ${item.category} ${item.promoSummary}`);
      return tokens.every((t) => haystack.includes(t));
    })
    .sort((a, b) => a.price - b.price);
}

export function findAlertMatches(alert: PriceAlert, campaigns: CampaignItem[]): CampaignItem[] {
  if (!alert.active) return [];
  return matchCampaigns(alert.keyword, campaigns).filter((c) => c.price <= alert.targetPrice);
}

export function formatTL(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
