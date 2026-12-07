import { RecipeSuggestion } from '../types';
import { normalizeTr } from './matcher';

export function generateLocalSuggestions(
  purchasedItem: string,
  pantryItems: string[],
): RecipeSuggestion[] {
  const item = normalizeTr(purchasedItem);
  const pantry = pantryItems.map(normalizeTr);
  const has = (kw: string) => pantry.some((p) => p.includes(normalizeTr(kw)));

  const results: RecipeSuggestion[] = [];

  // Gıda dışı örnek: İplik / Yün / Örgü
  if (item.includes('iplik') || item.includes('yun') || item.includes('orgu')) {
    results.push(
      {
        id: 'hobi-yelek',
        title: 'S–M Beden Çift Lastikli Örgü Yelek',
        type: 'hobi',
        prepTime: '4–6 Saat',
        servingsOrSize: 'S / M Beden (~600 m metraj)',
        usedIngredients: [purchasedItem, has('şiş') || has('tig') ? 'Eldeki şiş/tığ' : '4.5 mm şiş'],
        extraNeeded: ['Dikiş iğnesi', 'İsteğe bağlı 4 adet düğme'],
        steps: [
          '3 yumak (yaklaşık 630 m) iplik S–M beden kolsuz yelek için tam yeterlidir.',
          'Arka parça için 74 ilmekle 2 düz 2 ters lastik örün, 36 cm’de kol evi kesin.',
          'Ön parçaları 36’şar ilmekle örüp omuzlardan birleştirin.',
        ],
        costNote: 'Toplam proje maliyeti sadece 149 TL (düğmeler evden).',
      },
      {
        id: 'hobi-bere-atki',
        title: 'Kışlık Bere + Boyunluk Takımı',
        type: 'hobi',
        prepTime: '2–3 Saat',
        servingsOrSize: 'Standart Yetişkin (~450 m)',
        usedIngredients: [purchasedItem],
        extraNeeded: ['Ponpon veya etiket (opsiyonel)'],
        steps: [
          '1 yumak ile çift katlı fitilli bere örün.',
          'Kalan 2 yumakla 22 cm eninde boyunluk tamamlayın.',
        ],
        costNote: '2 yumak ~100 TL maliyetle 2 parçalı kışlık set.',
      },
    );
    return results;
  }

  // Yoğurt (özellikle 1+1 ile alınan 2 kutu yoğurt senaryosu)
  if (item.includes('yogurt')) {
    results.push({
      id: 'rec-yayla',
      title: 'Bol Naneli Yayla Çorbası + Sarımsaklı Sos',
      type: 'yemek',
      prepTime: '20 dk',
      servingsOrSize: '4–5 Kişilik',
      usedIngredients: [
        purchasedItem,
        ...(has('yumurta') ? ['Yumurta'] : []),
        ...(has('un') ? ['Un'] : []),
        ...(has('nane') ? ['Kuru nane'] : []),
      ],
      extraNeeded: ['1 çay bardağı pirinç veya şehriye', 'Tereyağı / sıvı yağ'],
      steps: [
        '1 kutu yoğurdun yarısını (250 g), 1 yumurta sarısı ve 2 yemek kaşığı unla çırpın.',
        'Haşlanan pirince ılıştırarak ekleyin, kaynayana kadar karıştırın.',
        'Üzerine kızdırılmış yağda nane gezdirin; kalan yoğurdu sarımsaklı sos olarak değerlendirin.',
      ],
    });
    results.push({
      id: 'rec-yogurtlu-makarna',
      title: 'Közlenmiş / Sarımsaklı Yoğurt Soslu Makarna',
      type: 'yemek',
      prepTime: '15 dk',
      servingsOrSize: '3–4 Kişilik',
      usedIngredients: [
        purchasedItem,
        ...(has('makarna') ? ['Makarna'] : []),
        ...(has('sarimsak') ? ['Sarımsak'] : []),
        ...(has('nane') ? ['Nane'] : []),
      ],
      extraNeeded: ['Tuz', '1 yemek kaşığı salça (isteğe bağlı)'],
      steps: [
        'Makarnayı haşlayıp süzün.',
        'İkinci kutu yoğurdu ezilmiş sarımsak ve tuzla çırpıp ılık makarnayla buluşturun.',
        'Üzerine zeytinyağında yakılmış nane veya salçalı sos gezdirin.',
      ],
    });
  }

  // Süt / Peynir / Sucuk
  if (item.includes('sut')) {
    results.push({
      id: 'rec-krep',
      title: 'Evdeki Malzemelerle Pratik Kahvaltılık Krep',
      type: 'yemek',
      prepTime: '15 dk',
      servingsOrSize: '8–10 Adet',
      usedIngredients: [
        purchasedItem,
        ...(has('yumurta') ? ['Yumurta'] : []),
        ...(has('un') ? ['Un'] : []),
      ],
      extraNeeded: ['Bir tutam tuz', 'Tavayı yağlamak için az yağ'],
      steps: [
        '2 su bardağı süt, 2 yumurta ve 1,5 su bardağı unu pürüzsüz olana kadar çırpın.',
        'Kızgın yapışmaz tavada arkalı önlü 1’er dakika pişirin.',
      ],
    });
  }

  if (item.includes('peynir') || item.includes('sucuk')) {
    results.push({
      id: 'rec-tost-omlet',
      title: 'Tavada Kıymalı/Sucuklu Peynirli Krep & Omlet',
      type: 'yemek',
      prepTime: '10 dk',
      servingsOrSize: '2 Kişilik',
      usedIngredients: [
        purchasedItem,
        ...(has('yumurta') ? ['Yumurta'] : []),
        ...(has('zeytinyagi') ? ['Zeytinyağı'] : []),
      ],
      extraNeeded: ['Karabiber / pul biber'],
      steps: [
        'Tavada hafifçe kızarttığınız malzemelerin üzerine çırpılmış yumurtayı dökün.',
        'Kapağını kapatıp peynirler eriyene kadar 3 dakika kısık ateşte pişirin.',
      ],
    });
  }

  // Genel fallback önerisi
  if (results.length === 0) {
    results.push({
      id: 'rec-genel',
      title: `${purchasedItem} ile Evdeki Malzemeleri Birleştiren Ekonomik Öğün`,
      type: 'yemek',
      prepTime: '20 dk',
      servingsOrSize: '2–3 Kişilik',
      usedIngredients: [purchasedItem, ...pantryItems.slice(0, 3)],
      extraNeeded: ['Tuz, karabiber, zeytinyağı'],
      steps: [
        `${purchasedItem} ürününü porsiyonlayarak bir kısmını bugün, kalanını buzdolabında saklayıp hafta içi kullanın.`,
        `Eldeki ${pantryItems.slice(0, 3).join(', ') || 'temel malzemeler'} ile birleştirerek dışarıdan ek harcama yapmadan pratik bir öğün hazırlayın.`,
      ],
    });
  }

  return results;
}

export async function generateGeminiSuggestions(
  apiKey: string,
  purchasedItem: string,
  pantryItems: string[],
): Promise<RecipeSuggestion[]> {
  const prompt = `Kullanıcı Market Kumbarası uygulamasında "${purchasedItem}" ürününü satın aldı.
Evdeki mevcut malzemeler/araçlar: ${pantryItems.join(', ') || 'temel mutfak malzemeleri'}.
Eğer ürün gıda ise bu ürünü ve evdeki malzemeleri değerlendiren 2 pratik ve ekonomik tarif öner.
Eğer ürün gıda dışı (örneğin iplik, hobi vb.) ise eldeki malzemeye uygun 2 proje ve tahmini maliyet öner.
Sadece geçerli bir JSON dizisi döndür:
[{"id":"1","title":"...","type":"yemek","prepTime":"20 dk","servingsOrSize":"3 kişilik","usedIngredients":["..."],"extraNeeded":["..."],"steps":["..."],"costNote":"opsiyonel"}]`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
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
  return JSON.parse(text) as RecipeSuggestion[];
}
