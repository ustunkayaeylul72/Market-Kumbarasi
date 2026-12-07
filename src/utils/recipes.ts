import { RecipeSuggestion } from '../types';
import { normalizeTr } from './matcher';

interface RecipeTemplate {
  id: string;
  keywords: string[];
  title: string;
  type: 'yemek' | 'hobi';
  prepTime: string;
  servingsOrSize: string;
  pantryMatches: string[];
  extraNeeded: string[];
  steps: string[];
  costNote?: string;
}

const TEMPLATES: RecipeTemplate[] = [
  {
    id: 'hobi-yelek',
    keywords: ['iplik', 'yun', 'orgu'],
    title: 'S–M Beden Çift Lastikli Örgü Yelek',
    type: 'hobi',
    prepTime: '4–6 Saat',
    servingsOrSize: 'S / M Beden (~600 m metraj)',
    pantryMatches: ['şiş', 'tığ', 'düğme', 'makas'],
    extraNeeded: ['Dikiş iğnesi', 'İsteğe bağlı 4 adet düğme'],
    steps: [
      '3 yumak (~630 m) iplik S–M beden kolsuz yelek için tam yeterlidir.',
      'Arka parça için 74 ilmekle 2 düz 2 ters lastik örün, 36 cm’de kol evi kesin.',
      'Ön parçaları 36’şar ilmekle örüp omuzlardan birleştirin.',
    ],
    costNote: '3 yumak ile ek iplik almadan tamamlanabilen ekonomik proje.',
  },
  {
    id: 'hobi-bere-atki',
    keywords: ['iplik', 'yun', 'orgu'],
    title: 'Kışlık Bere + Boyunluk Takımı',
    type: 'hobi',
    prepTime: '2–3 Saat',
    servingsOrSize: 'Standart Yetişkin (~450 m)',
    pantryMatches: ['şiş', 'tığ'],
    extraNeeded: ['Ponpon (opsiyonel)'],
    steps: [
      '1 yumak ile çift katlı fitilli bere örün.',
      'Kalan 2 yumakla 22 cm eninde boyunluk tamamlayın.',
    ],
    costNote: 'Tek paketten 2 parçalı kışlık set çıkar.',
  },
  {
    id: 'rec-yayla',
    keywords: ['yogurt'],
    title: 'Bol Naneli Yayla Çorbası',
    type: 'yemek',
    prepTime: '20 dk',
    servingsOrSize: '4–5 Kişilik',
    pantryMatches: ['yumurta', 'un', 'nane', 'pirinç', 'tereyağı'],
    extraNeeded: ['1 çay bardağı pirinç veya şehriye', 'Tuz'],
    steps: [
      '1 kase yoğurdu, 1 yumurta sarısını ve 2 yemek kaşığı unu pürüzsüz olana kadar çırpın.',
      'Haşlanan pirince ılıştırarak ekleyin ve kaynayana kadar sürekli karıştırın.',
      'Üzerine kızdırılmış yağda kuru nane gezdirin.',
    ],
  },
  {
    id: 'rec-yogurtlu-makarna',
    keywords: ['yogurt', 'makarna'],
    title: 'Sarımsaklı Yoğurt Soslu & Naneli Makarna',
    type: 'yemek',
    prepTime: '15 dk',
    servingsOrSize: '3–4 Kişilik',
    pantryMatches: ['makarna', 'sarımsak', 'nane', 'zeytinyağı'],
    extraNeeded: ['Tuz', '1 yemek kaşığı salça (isteğe bağlı)'],
    steps: [
      'Makarnayı tuzlu suda haşlayıp süzün.',
      'Yoğurdu ezilmiş sarımsak ve tuzla çırpıp ılık makarnayla karıştırın.',
      'Üzerine zeytinyağında yakılmış nane veya salçalı sos gezdirin.',
    ],
  },
  {
    id: 'rec-haydari',
    keywords: ['yogurt', 'suzme peynir', 'peynir'],
    title: 'Naneli & Sarımsaklı Ev Yapımı Haydari',
    type: 'yemek',
    prepTime: '10 dk',
    servingsOrSize: '4 Kişilik Meze',
    pantryMatches: ['sarımsak', 'nane', 'zeytinyağı'],
    extraNeeded: ['Bir tutam tuz'],
    steps: [
      'Süzme peynir ve süzme yoğurdu çatalla ezerek pürüzsüzleştirin.',
      'Zeytinyağında hafifçe ısıtılmış kuru nane ve ezilmiş sarımsağı ekleyip karıştırın.',
    ],
  },
  {
    id: 'rec-peynirli-makarna',
    keywords: ['peynir', 'kasar', 'makarna'],
    title: 'Fırın Tadında Tavada Peynirli Makarna',
    type: 'yemek',
    prepTime: '18 dk',
    servingsOrSize: '3 Kişilik',
    pantryMatches: ['makarna', 'süt', 'un', 'zeytinyağı'],
    extraNeeded: ['Karabiber', 'Tuz'],
    steps: [
      'Makarnayı haşlayıp yarım su bardağı haşlama suyunu ayırın.',
      'Tavada az yağ ve 1 kaşık unu kavurup sütle açın, peyniri ekleyip eritin.',
      'Makarnayı ve ayırdığınız suyu ekleyip 2 dakika harmanlayın.',
    ],
  },
  {
    id: 'rec-peynirli-omlet',
    keywords: ['peynir', 'kasar', 'sucuk', 'yumurta'],
    title: 'Tavada Peynirli & Sucuklu Doyurucu Omlet',
    type: 'yemek',
    prepTime: '10 dk',
    servingsOrSize: '2 Kişilik',
    pantryMatches: ['yumurta', 'zeytinyağı'],
    extraNeeded: ['Karabiber / pul biber'],
    steps: [
      'Dilimlediğiniz malzemeleri tavada 2 dakika çevirin.',
      'Çırpılmış yumurta ve peyniri ekleyip kapağını kapatın, 3 dakika kısık ateşte pişirin.',
    ],
  },
  {
    id: 'rec-krep',
    keywords: ['sut', 'yumurta', 'un'],
    title: 'Evdeki Malzemelerle Kahvaltılık Krep',
    type: 'yemek',
    prepTime: '15 dk',
    servingsOrSize: '8–10 Adet',
    pantryMatches: ['yumurta', 'un', 'zeytinyağı'],
    extraNeeded: ['Bir tutam tuz'],
    steps: [
      '2 su bardağı süt, 2 yumurta ve 1,5 su bardağı unu pürüzsüz olana kadar çırpın.',
      'Az yağlanmış kızgın tavada arkalı önlü 1’er dakika pişirin.',
    ],
  },
  {
    id: 'rec-sutlac',
    keywords: ['sut', 'pirinc'],
    title: 'Pratik Ev Yapımı Sütlaç',
    type: 'yemek',
    prepTime: '30 dk',
    servingsOrSize: '4 Kase',
    pantryMatches: ['pirinç', 'un', 'şeker'],
    extraNeeded: ['1 çay bardağı pirinç', '4 yemek kaşığı şeker', 'Tarçın (opsiyonel)'],
    steps: [
      'Pirinçleri 1 su bardağı suyla yumuşayana kadar haşlayın.',
      'Süt ve şekeri ekleyip 15 dakika kısık ateşte kıvam alana kadar pişirin.',
    ],
  },
  {
    id: 'rec-tavuk-pilav',
    keywords: ['tavuk', 'pilic', 'pirinc', 'bulgur'],
    title: 'Öğrenci Dostu Tavuklu Pirinç / Bulgur Pilavı',
    type: 'yemek',
    prepTime: '30 dk',
    servingsOrSize: '4 Kişilik',
    pantryMatches: ['pirinç', 'bulgur', 'zeytinyağı', 'sarımsak'],
    extraNeeded: ['Tuz, karabiber'],
    steps: [
      'Kuşbaşı doğranmış tavuğu tavada mühürleyip kenara alın.',
      'Aynı tencerede pirinç veya bulguru kavurup 1’e 1,5 sıcak su ile demleyin.',
    ],
  },
  {
    id: 'rec-mercimek',
    keywords: ['mercimek', 'salca', 'domates'],
    title: 'Lokanta Usulü Kırmızı Mercimek Çorbası',
    type: 'yemek',
    prepTime: '25 dk',
    servingsOrSize: '5 Kişilik',
    pantryMatches: ['zeytinyağı', 'un', 'nane', 'sarımsak'],
    extraNeeded: ['1 adet soğan', '1 yemek kaşığı salça'],
    steps: [
      'Yıkanmış mercimek ve doğranmış soğanı yağda hafifçe çevirin.',
      'Üzerini geçecek kadar sıcak su ekleyip yumuşayana kadar haşlayın ve blenderdan geçirin.',
    ],
  },
  {
    id: 'rec-menemen',
    keywords: ['domates', 'biber', 'sucuk', 'yumurta'],
    title: 'Ekonomik Menemen / Sahanda Domatesli Sos',
    type: 'yemek',
    prepTime: '15 dk',
    servingsOrSize: '2–3 Kişilik',
    pantryMatches: ['yumurta', 'zeytinyağı', 'sarımsak'],
    extraNeeded: ['Tuz, pul biber'],
    steps: [
      'Doğranmış domatesleri zeytinyağında suyunu çekene kadar pişirin.',
      'Yumurtaları kırıp hafifçe karıştırarak sıcak servis edin.',
    ],
  },
  {
    id: 'rec-cay-demleme',
    keywords: ['cay', 'ihlamur', 'bitki'],
    title: 'Soğuk / Sıcak Aromalı Bitki Çayı Karışımı',
    type: 'yemek',
    prepTime: '8 dk',
    servingsOrSize: '2 Büyük Kupa',
    pantryMatches: ['nane', 'limon', 'bal'],
    extraNeeded: ['Kaynar su', 'İsteğe bağlı limon dilimi'],
    steps: [
      '2 poşet bitki çayını 400 ml sıcak suda 5 dakika demleyin.',
      'İsteğe bağlı nane yaprağı veya limon ekleyerek sıcak ya da buzlu tüketin.',
    ],
  },
];

export function generateLocalSuggestions(
  purchasedItem: string,
  pantryItems: string[],
): RecipeSuggestion[] {
  const itemNorm = normalizeTr(purchasedItem);
  const pantryNorm = pantryItems.map(normalizeTr);

  const scored = TEMPLATES.map((tpl) => {
    const itemHit = tpl.keywords.some((kw) => itemNorm.includes(normalizeTr(kw)));
    const matchedPantry = tpl.pantryMatches.filter((pm) =>
      pantryNorm.some((p) => p.includes(normalizeTr(pm)) || normalizeTr(pm).includes(p)),
    );
    const score = (itemHit ? 10 : 0) + matchedPantry.length * 2;
    return { tpl, itemHit, matchedPantry, score };
  })
    .filter((x) => x.itemHit || x.matchedPantry.length >= 2)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return scored.slice(0, 4).map(({ tpl, matchedPantry }) => ({
      id: tpl.id,
      title: tpl.title,
      type: tpl.type,
      prepTime: tpl.prepTime,
      servingsOrSize: tpl.servingsOrSize,
      usedIngredients: [purchasedItem, ...matchedPantry],
      extraNeeded: tpl.extraNeeded,
      steps: tpl.steps,
      costNote: tpl.costNote,
    }));
  }

  // Fallback for cleaning / personal care / other items
  if (
    itemNorm.includes('temiz') ||
    itemNorm.includes('havlu') ||
    itemNorm.includes('pecete') ||
    itemNorm.includes('sampuan') ||
    itemNorm.includes('krem') ||
    itemNorm.includes('bakim') ||
    itemNorm.includes('jel')
  ) {
    return [
      {
        id: 'bakim-stok',
        title: `${purchasedItem} İçin Akıllı Stok & Tüketim Planı`,
        type: 'hobi',
        prepTime: '5 dk Planlama',
        servingsOrSize: '1–2 Aylık Kullanım',
        usedIngredients: [purchasedItem],
        extraNeeded: ['Kuru ve serin saklama alanı'],
        steps: [
          'Çoklu veya büyük boy paketten günlük kullanım için küçük bir miktar ayırın.',
          'Kalanını nemden uzak tutarak son kullanma tarihine göre sırayla tüketin; böylece bir sonraki zamma kadar ek alışveriş gerekmez.',
        ],
      },
    ];
  }

  return [
    {
      id: `genel-${Date.now()}`,
      title: `${purchasedItem} & Evdekilerle Ekonomik Öğün Planı`,
      type: 'yemek',
      prepTime: '20 dk',
      servingsOrSize: '2–3 Kişilik',
      usedIngredients: [purchasedItem, ...pantryItems.slice(0, 3)],
      extraNeeded: ['Tuz, karabiber, zeytinyağı'],
      steps: [
        `${purchasedItem} ürününü porsiyonlayarak yarısını bugün kullanın, kalanını buzdolabında saklayın.`,
        `Eldeki ${pantryItems.slice(0, 3).join(', ') || 'temel malzemeler'} ile birleştirerek dışarıdan ek harcama yapmadan pratik bir öğün hazırlayın.`,
      ],
    },
  ];
}

function parseAiJson(raw: string): RecipeSuggestion[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed as RecipeSuggestion[];
  if (parsed && Array.isArray(parsed.recipes)) return parsed.recipes as RecipeSuggestion[];
  throw new Error('Geçersiz JSON formatı');
}

function buildAiPrompt(purchasedItem: string, pantryItems: string[]): string {
  return `Kullanıcı Market Kumbarası uygulamasında "${purchasedItem}" ürününü satın aldı.
Evdeki mevcut malzemeler/araçlar: ${pantryItems.join(', ') || 'temel mutfak malzemeleri'}.
Eğer ürün gıda ise bu ürünü ve evdeki malzemeleri değerlendiren 3 pratik, ekonomik Türk mutfağı tarifi öner.
Eğer ürün gıda dışı (örneğin iplik, hobi, kişisel bakım vb.) ise eldeki malzemeye uygun 2 proje/kullanım fikri ve tahmini maliyet öner.
Sadece geçerli bir JSON dizisi döndür (başka hiçbir açıklama yazma):
[{"id":"1","title":"...","type":"yemek","prepTime":"20 dk","servingsOrSize":"3 kişilik","usedIngredients":["..."],"extraNeeded":["..."],"steps":["..."],"costNote":"opsiyonel"}]`;
}

export async function generateFreeAiSuggestions(
  purchasedItem: string,
  pantryItems: string[],
): Promise<RecipeSuggestion[]> {
  const prompt = buildAiPrompt(purchasedItem, pantryItems);
  const res = await fetch('https://text.pollinations.ai/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: 'Sen Türkçe konuşan pratik bir mutfak ve ev ekonomisi asistanısın. Sadece geçerli JSON dizisi döndür.' },
        { role: 'user', content: prompt },
      ],
      model: 'openai',
      jsonMode: true,
    }),
  });

  if (!res.ok) {
    throw new Error(`AI servisi hatası: ${res.status}`);
  }
  const text = await res.text();
  return parseAiJson(text);
}

export async function generateGeminiSuggestions(
  apiKey: string,
  purchasedItem: string,
  pantryItems: string[],
): Promise<RecipeSuggestion[]> {
  const prompt = buildAiPrompt(purchasedItem, pantryItems);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`Gemini API hatası: ${res.status}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Boş yanıt');
  return parseAiJson(text);
}
