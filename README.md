# Market Kumbarası

Market ve kişisel bakım mağazalarının (**BİM, A101, ŞOK, Migros, Gratis, Watsons, EVE**) güncel afişlerini, kataloglarını ve kampanyalarını tek yerde toplayan; alışveriş listesi eşleştirme, hedef fiyat takibi, kumbara tasarruf hesabı ve **“Evdekilerle ne yapabilirim?”** özelliklerini sunan mobil uyumlu PWA ve Capacitor uyumlu web uygulaması.

## Öne Çıkan Özellikler

- **Resmî Afiş & Kataloglar + Doğrulanabilir Kampanyalar:** Fiyat, gramaj, birim fiyat/adet başı maliyet (örn. 1 alana 1 bedava → *Kasada 100 TL, 2 adet, adet başına 50 TL*), geçerlilik tarihi, kart şartı ve bölge kısıtı bilgileri.
- **Alışveriş Listesi & Akıllı Eşleştirme:** İhtiyacınızı yazdığınızda güncel mağaza kampanyalarıyla anında eşleştirir.
- **Hedef Fiyat Takibi:** Belirlediğiniz fiyatın altına düşen kampanyalarda uyarı ve tarayıcı/uygulama bildirimi.
- **Kumbaram (“Aldım”):** Ödediğiniz tutar ile normal fiyatı karşılaştırıp aylık ve yıllık toplam tasarrufunuzu biriktirir.
- **Evdekilerle Ne Yapabilirim?:** Satın aldığınız ürün ve evdeki malzemelere göre gıda tarifleri veya gıda dışı hobi/örgü projeleri önerir (yerel akıllı motor + opsiyonel Gemini API desteği).

## Kurulum ve Çalıştırma

```bash
npm install
npm run collect   # Resmî mağaza kaynaklarından güncel verileri çeker
npm run dev       # Geliştirme sunucusunu başlatır
npm run build     # TypeScript kontrolü ve üretim derlemesi (dist/)
```

## Mobil Uygulamaya (Android / iOS) Çevirme (Capacitor)

Proje `capacitor.config.ts` ve PWA manifest/service worker desteğiyle doğrudan mobil uygulamaya dönüştürülmeye hazırdır:

```bash
npm run build
npm install @capacitor/android @capacitor/ios
npx cap add android   # veya npx cap add ios
npm run cap:sync
npm run cap:android   # Android Studio'da açar
```
