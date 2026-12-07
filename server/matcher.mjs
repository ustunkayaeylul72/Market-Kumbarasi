const TR_MAP = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', I: 'i', İ: 'i',
  ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u',
};

const MILK_FALSE_POSITIVES = [
  'sutlu', 'ayran', 'sutlac', 'sut misir', 'cikolata',
  'gofret', 'biskuvi', 'kek', 'kahve', 'krem', 'sabun', 'losyon', 'dus',
];

export function normalizeTr(input = '') {
  return String(input)
    .split('')
    .map((ch) => TR_MAP[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeTr(input = '') {
  return normalizeTr(input)
    .split(/[^a-z0-9.,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function scoreCampaignMatch(query, item) {
  const qNorm = normalizeTr(query);
  if (!qNorm) return 0;
  if (item.dateStatus === 'expired') return 0;

  const tokens = tokenizeTr(qNorm);
  if (tokens.length === 0) return 0;

  const titleNorm = normalizeTr(item.title);
  const brandNorm = normalizeTr(item.brand);
  const catNorm = normalizeTr(item.category);
  const unitNorm = normalizeTr(item.unitQuantity);
  const fullHaystack = `${titleNorm} ${brandNorm} ${catNorm} ${unitNorm}`;
  const titleWords = new Set(tokenizeTr(`${titleNorm} ${brandNorm} ${unitNorm}`));

  if (tokens.includes('sut') && !tokens.includes('sutlu') && !tokens.includes('ayran') && !tokens.includes('sutlac')) {
    const hasPlainMilkWord = titleWords.has('sut') || titleWords.has('sutu') || /\bsut\b/.test(titleNorm);
    const hasFalsePositive = MILK_FALSE_POSITIVES.some(
      (fp) => titleNorm.includes(fp) || catNorm.includes('atistirmalik') || catNorm.includes('kisisel'),
    );
    if (!hasPlainMilkWord || hasFalsePositive) return 0;
  }

  let score = 0;
  for (const tok of tokens) {
    const isNumericPack = /^\d+/.test(tok);
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordExact = titleWords.has(tok) || new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(fullHaystack);
    const inTitle = titleNorm.includes(tok);
    const inBrand = brandNorm.includes(tok);
    const inCat = catNorm.includes(tok);
    const inUnit = unitNorm.includes(tok);

    if (isNumericPack) {
      if (!inTitle && !inUnit) return 0;
      score += 15;
    } else if (wordExact) {
      score += inTitle ? 20 : inBrand ? 15 : 8;
    } else if (inTitle || inBrand) {
      if (tok.length < 3) return 0;
      score += 10;
    } else if (inCat) {
      score += 5;
    } else {
      return 0;
    }
  }

  if (titleNorm.includes(qNorm)) score += 25;
  if (brandNorm === qNorm) score += 20;
  return score;
}

export function matchCampaigns(query, campaigns) {
  return campaigns
    .map((item) => ({ item, score: scoreCampaignMatch(query, item) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => {
      const tierA = a.score >= 20 ? 1 : 0;
      const tierB = b.score >= 20 ? 1 : 0;
      if (tierA !== tierB) return tierB - tierA;
      if (a.item.price !== b.item.price) return a.item.price - b.item.price;
      return b.score - a.score;
    })
    .map((x) => x.item);
}

export function isOfferEligibleForAlert(item) {
  if (!Number.isFinite(item.price) || item.price <= 0) return false;
  if (item.dateStatus === 'expired') return false;
  return true;
}

export function findAlertMatches(alert, campaigns) {
  if (!alert.active) return [];
  const fullQuery = [alert.keyword, alert.brand, alert.packSize].filter(Boolean).join(' ');
  return matchCampaigns(fullQuery, campaigns).filter(
    (c) => isOfferEligibleForAlert(c) && c.price <= alert.targetPrice,
  );
}
