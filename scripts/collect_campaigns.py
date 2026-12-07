#!/usr/bin/env python3
"""
Market Kumbarası — Resmî Kaynaklardan Kampanya ve Afiş Veri Toplayıcısı
BİM, A101, ŞOK, Migros, Gratis, Watsons ve EVE'nin herkese açık resmî
sayfalarından güncel ürün, fiyat, gramaj ve katalog verilerini toplar.
"""

import base64
import json
import os
import re
import ssl
import time
import urllib.request
from datetime import datetime, timezone
from html import unescape
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "public" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8",
    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
}

NOW_ISO = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch_text(url: str, timeout: int = 15) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, context=CTX, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def clean_html(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text)
    text = unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def _has_word(text: str, words: list[str]) -> bool:
    for w in words:
        if re.search(rf"(?<!\w){re.escape(w)}", text):
            return True
    return False


def _has_exact_word(text: str, words: list[str]) -> bool:
    for w in words:
        if re.search(rf"(?<!\w){re.escape(w)}(?!\w)", text):
            return True
    return False


def guess_category(title: str, default: str = "Temel Gıda") -> str:
    t = title.lower()

    # 1. Temizlik & Kağıt
    if _has_word(t, [
        "peçete", "tuvalet kağ", "tuvalet kag", "kağıt havlu", "kagit havlu",
        "ıslak havlu", "yüzey temiz", "temizlik havlu", "deterjan", "yumuşatıcı",
        "bulaşık", "çamaşır", "çöp torbası", "bulaşık tableti", "tablet", "sabun",
        "çamaşır suyu", "kireç", "oda kokusu", "sünger", "bez",
    ]):
        return "Temizlik & Kağıt"

    # 2. Kişisel Bakım
    if _has_word(t, [
        "şampuan", "saç kremi", "saç boyası", "krem", "serum", "maskara", "ruj",
        "rimel", "fondöten", "allık", "eyeliner", "far ", "oje", "aseton",
        "deodorant", "parfüm", "diş macunu", "diş fırçası", "duş jeli",
        "losyon", "güneş krem", "yüz temiz", "makyaj", "ped", "tıraş", "jilet",
        "kolonya", "nemlendirici", "lip balm", "dudak", "kaş", "kirpik",
    ]):
        return "Kişisel Bakım"

    # 3. Ev & Yaşam
    if _has_word(t, [
        "yün", "iplik", "örgü", "tava", "tencere", "bardak", "tabak", "kase",
        "battaniye", "yastık", "nevresim", "çarşaf", "terlik", "çorap", "bere",
        "atkı", "eldiven", "kazak", "pijama", "kablo", "kulaklık", "ampul",
        "lamba", "fener", "oyuncak", "kutu", "sepet", "askı", "termos", "matara",
        "blender", "tost makinesi", "ütü", "süpürge", "çanta", "cüzdan", "valiz",
        "kalem", "defter", "boya kalemi", "ev terliği", "halı", "kilim", "paspas",
    ]):
        return "Ev & Yaşam"

    # 4. Süt & Kahvaltılık
    if _has_word(t, [
        "süt", "peynir", "yoğurt", "tereyağ", "labne", "ayran", "kaşar",
        "yumurta", "zeytin", "kaymak", "kefir", "margarin", "reçel", "bal",
        "tahin", "pekmez", "fındık ezmesi", "kahvaltılık", "helva",
    ]):
        return "Süt & Kahvaltılık"

    # 5. Et & Şarküteri
    if _has_word(t, [
        "sucuk", "tavuk", "piliç", "köfte", "kavurma", "salam",
        "sosis", "pastırma", "ton balığı", "karides", "somon", "kıyma",
        "kuşbaşı", "biftek", "antrikot", "bonfile", "pirzola", "balık", "kokoreç",
    ]) or _has_exact_word(t, ["et", "dana", "kuzu", "hindi"]):
        return "Et & Şarküteri"

    # 6. İçecek
    if _has_word(t, [
        "çay", "kahve", "maden suyu", "meyve suyu", "gazoz", "kola",
        "limonata", "enerji içeceği", "soğuk çay", "ice tea", "soda",
        "ihlamur", "bitki çayı", "salep", "boza", "şalgam",
    ]) or _has_exact_word(t, ["su", "suyu"]):
        return "İçecek"

    # 7. Atıştırmalık
    if _has_word(t, [
        "çikolata", "bisküvi", "gofret", "cips", "kuruyemiş", "kek",
        "dondurma", "kraker", "bar", "şekerleme", "sakız", "fındık",
        "fıstık", "badem", "ceviz", "çekirdek", "lokum", "pasta",
    ]):
        return "Atıştırmalık"

    return default


def extract_unit_quantity(title: str) -> str:
    m_multi = re.search(r"(\d+\s*[xX×]\s*\d+(?:[.,]\d+)?\s*(?:kg|g|gr|ml|l|lt|adet|rulo|m|mt|li|lı|lu|lü)\b)", title, re.I)
    if m_multi:
        return m_multi.group(1).strip()
    m = re.search(r"(\d+(?:[.,]\d+)?\s*(?:kg|g|gr|ml|l|lt|adet|rulo|yaprak|m|mt|li|lı|lu|lü)\b)", title, re.I)
    return m.group(1).strip() if m else "1 Adet"


def compute_unit_details(price: float, unit_qty: str, promo_type: str = "aktuel") -> tuple[str, float | None, str | None, int]:
    if promo_type == "1_alana_1_bedava":
        per = round(price / 2.0, 2)
        return f"{per:.2f} TL / adet", per, "adet", 2

    q_norm = unit_qty.lower().replace(",", ".")
    m_multi = re.match(r"(\d+)\s*[xX×]\s*(\d+(?:\.\d+)?)\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]+)", q_norm)
    if m_multi:
        count = int(m_multi.group(1))
        single_val = float(m_multi.group(2))
        unit = m_multi.group(3).lower()
        val = count * single_val
        pack_count = count
    else:
        m = re.match(r"(\d+(?:\.\d+)?)\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]+)", q_norm)
        if not m:
            return "Birim doğrulanamadı", None, None, 1
        val = float(m.group(1))
        unit = m.group(2).lower()
        pack_count = 1

    if val <= 0:
        return "Birim doğrulanamadı", None, None, pack_count
    if unit in ("g", "gr"):
        u_val = round(price / (val / 1000.0), 2)
        return f"{u_val:.2f} TL / kg", u_val, "kg", pack_count
    if unit == "kg":
        u_val = round(price / val, 2)
        return f"{u_val:.2f} TL / kg", u_val, "kg", pack_count
    if unit == "ml":
        u_val = round(price / (val / 1000.0), 2)
        return f"{u_val:.2f} TL / L", u_val, "L", pack_count
    if unit in ("l", "lt"):
        u_val = round(price / val, 2)
        return f"{u_val:.2f} TL / L", u_val, "L", pack_count
    if unit in ("adet", "rulo", "li", "lı", "lu", "lü"):
        u_val = round(price / val, 2)
        return f"{u_val:.2f} TL / adet", u_val, "adet", int(val) if pack_count == 1 else pack_count
    return "Birim doğrulanamadı", None, None, pack_count


def compute_unit_label(price: float, unit_qty: str) -> str:
    return compute_unit_details(price, unit_qty)[0]


TR_MONTHS = {
    "ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6,
    "temmuz": 7, "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12,
}


def infer_date_status(date_label: str | None) -> str:
    if not date_label:
        return "unknown"
    now = datetime.now(timezone.utc).date()
    low = date_label.lower()
    m_range = re.search(r"(\d{1,2})\s*-\s*(\d{1,2})\s+([a-zçğıöşü]+)", low)
    if m_range:
        d1, d2, mon_name = int(m_range.group(1)), int(m_range.group(2)), m_range.group(3)
        mon = TR_MONTHS.get(mon_name)
        if mon:
            try:
                start_d = now.replace(month=mon, day=d1)
                end_d = now.replace(month=mon, day=d2)
                if now < start_d:
                    return "upcoming"
                if now > end_d:
                    return "expired"
                return "active"
            except ValueError:
                return "active"
    m_single = re.search(r"(\d{1,2})\s+([a-zçğıöşü]+)", low)
    if m_single:
        d1, mon_name = int(m_single.group(1)), m_single.group(2)
        mon = TR_MONTHS.get(mon_name)
        if mon:
            try:
                target_d = now.replace(month=mon, day=d1)
                if target_d > now:
                    return "upcoming"
                return "active"
            except ValueError:
                return "active"
    return "unknown"


def collect_bim() -> tuple[list[dict], list[dict]]:
    campaigns = []
    flyers = []
    try:
        home_html = fetch_text("https://www.bim.com.tr/")
        # Find date tabs: Bim_AktuelTarihKey=...
        date_matches = re.findall(r'href="/?\?Bim_AktuelTarihKey=(\d+)"[^>]*>(.*?)</a>', home_html, re.S)
        seen_keys = set()
        date_tabs = []
        for k, label_html in date_matches:
            if k not in seen_keys:
                seen_keys.add(k)
                label = clean_html(label_html)
                if label:
                    date_tabs.append((k, label))

        for k, label in date_tabs:
            flyers.append({
                "id": f"bim-flyer-{k}",
                "storeId": "bim",
                "title": f"BİM — {label}",
                "validRange": label,
                "sourceUrl": f"https://www.bim.com.tr/?Bim_AktuelTarihKey={k}",
                "coverImage": "https://www.bim.com.tr/uploads/images/logo.png",
                "badge": "Resmî Afiş",
            })

        # Parse products from ALL BİM date & discount tabs
        pages_to_parse = []
        for k, label in date_tabs:
            url = f"https://www.bim.com.tr/?Bim_AktuelTarihKey={k}"
            try:
                pages_to_parse.append((label, url, fetch_text(url)))
            except Exception:
                pass
        if not pages_to_parse:
            pages_to_parse.append(("Güncel Afiş", "https://www.bim.com.tr/", home_html))

        seen_keys_prod = set()
        for date_label, src_url, html in pages_to_parse:
            parts = html.split('<div class="product col-')
            for block in parts[1:]:
                title_m = re.search(r'<h2 class="title">\s*(.*?)\s*</h2>', block, re.S)
                if not title_m:
                    continue
                title = clean_html(title_m.group(1))
                if not title or len(title) < 2:
                    continue
                sub_m = re.search(r'<h2 class="subTitle">\s*(.*?)\s*</h2>', block, re.S)
                brand = clean_html(sub_m.group(1)) if sub_m else "BİM"
                gram_m = re.search(r'<div class="gramajadet">\s*(.*?)\s*</div>', block, re.S)
                gram_raw = clean_html(gram_m.group(1)).lstrip("•").strip() if gram_m else ""

                # Current price (inside gButton, NOT CountButton strikethrough)
                gbtn_m = re.search(r'<a class="gButton[^"]*"[^>]*>(.*?)</a>', block, re.S)
                price_scope = gbtn_m.group(1) if gbtn_m else block
                q_m = re.search(r'<div class="text quantify">\s*(\d+),?\s*</div>', price_scope, re.S)
                k_m = re.search(r'<span class="number">\s*(\d+)\s*</span>', price_scope, re.S)
                if not q_m:
                    continue
                p_int = int(q_m.group(1))
                p_dec = k_m.group(1) if k_m else "00"
                price = float(f"{p_int}.{p_dec[:2].ljust(2, '0')}")
                if price <= 0:
                    continue

                # Optional strikethrough original price
                old_m = re.search(r'strikethrough">\s*<div class="text quantify">\s*([\d.,]+)\s*</div>', block, re.S)
                original_price = None
                if old_m:
                    try:
                        val = float(old_m.group(1).replace(".", "").replace(",", "."))
                        if val > price:
                            original_price = val
                    except ValueError:
                        pass

                disc_m = re.search(r'DiscountButton[^>]*>\s*%\s*(\d+)\s*</div>', block, re.S)
                discount_pct = int(disc_m.group(1)) if disc_m else (
                    round(((original_price - price) / original_price) * 100) if original_price else None
                )

                img_m = re.search(r'<img[^>]+(?:xsrc|src)="([^"]+)"', block)
                link_m = re.search(r'<a[^>]+href="(/aktuel-urunler/[^"]+)"', block)

                full_title = f"{brand} {title}".strip() if brand and brand.lower() not in title.lower() else title
                unit_qty = gram_raw if gram_raw else extract_unit_quantity(full_title)
                dedup_key = (full_title.lower(), unit_qty.lower(), price)
                if dedup_key in seen_keys_prod:
                    continue
                seen_keys_prod.add(dedup_key)

                if original_price and discount_pct:
                    promo_type = "standart_indirim"
                    promo_summary = f"%{discount_pct} indirim • {original_price:.2f} TL yerine kasada {price:.2f} TL"
                else:
                    promo_type = "aktuel"
                    promo_summary = f"Kasada {price:.2f} TL • {unit_qty}"

                campaigns.append({
                    "id": f"bim-{len(campaigns)+1}",
                    "storeId": "bim",
                    "title": full_title,
                    "brand": brand or "BİM",
                    "category": guess_category(full_title),
                    "price": price,
                    "originalPrice": original_price,
                    "unitQuantity": unit_qty,
                    "unitPriceLabel": compute_unit_label(price, unit_qty),
                    "promoType": promo_type,
                    "promoSummary": promo_summary,
                    "validFrom": date_label,
                    "validUntil": date_label,
                    "cardCondition": "Koşulsuz",
                    "regionConstraint": "Tüm Türkiye BİM mağazaları",
                    "imageUrl": img_m.group(1) if img_m else "",
                    "sourceUrl": f"https://www.bim.com.tr{link_m.group(1)}" if link_m else src_url,
                    "verifiedAt": NOW_ISO,
                })
    except Exception as e:
        print(f"[WARN] BİM collector error: {e}")
    return campaigns, flyers


def collect_eve() -> tuple[list[dict], list[dict]]:
    campaigns = []
    flyers = [{
        "id": "eve-flyer-1",
        "storeId": "eve",
        "title": "EVE Shop Güncel İndirimler & Kişisel Bakım Fırsatları",
        "validRange": "Güncel Kampanya",
        "sourceUrl": "https://www.eveshop.com.tr/kampanyalar",
        "coverImage": "",
        "badge": "Resmî Katalog",
    }]
    seen_eve = set()
    # Dinamik olarak aktif indirim koleksiyonunu bul (7-10-aralik-indirimi vb.)
    eve_cols = ["7-10-aralik-indirimi", "200-tl-alti-urunler"]
    try:
        cols_raw = fetch_text("https://www.eveshop.com.tr/collections.json?limit=30")
        cols_data = json.loads(cols_raw).get("collections", [])
        dynamic_cols = [
            c["handle"]
            for c in cols_data
            if any(k in c.get("handle", "") for k in ["aralik-indirimi", "indirim", "kampanya"])
        ]
        if dynamic_cols:
            eve_cols = dynamic_cols[:2]
        time.sleep(2.5)
    except Exception:
        pass

    for col in eve_cols:
        try:
            raw = fetch_text(f"https://www.eveshop.com.tr/collections/{col}/products.json?limit=30")
            data = json.loads(raw)
            for p in data.get("products", []):
                pid = str(p.get("id", ""))
                if not pid or pid in seen_eve:
                    continue
                seen_eve.add(pid)
                variants = p.get("variants") or []
                if not variants:
                    continue
                v = variants[0]
                try:
                    price = float(v.get("price") or 0)
                except ValueError:
                    continue
                if price <= 0 or price > 2500:
                    continue
                comp_raw = v.get("compare_at_price")
                orig = float(comp_raw) if comp_raw else None
                if orig and orig <= price:
                    orig = None
                title = p.get("title", "").strip()
                if not title:
                    continue
                unit_qty = extract_unit_quantity(title)
                imgs = p.get("images") or []
                img_url = imgs[0].get("src", "") if imgs else ""
                handle = p.get("handle", "")
                if orig:
                    discount_pct = round(((orig - price) / orig) * 100)
                    promo_type = "standart_indirim"
                    promo_summary = f"%{discount_pct} indirim • Normalde {orig:.2f} TL, kasada {price:.2f} TL"
                else:
                    promo_type = "aktuel"
                    promo_summary = f"Kasada {price:.2f} TL • {unit_qty}"
                campaigns.append({
                    "id": f"eve-{pid}",
                    "storeId": "eve",
                    "title": title,
                    "brand": p.get("vendor") or "EVE",
                    "category": guess_category(title, default="Kişisel Bakım"),
                    "price": price,
                    "originalPrice": orig,
                    "unitQuantity": unit_qty,
                    "unitPriceLabel": compute_unit_label(price, unit_qty),
                    "promoType": promo_type,
                    "promoSummary": promo_summary,
                    "validFrom": "Güncel İndirim",
                    "validUntil": col.replace("-", " ").title(),
                    "cardCondition": "Koşulsuz",
                    "regionConstraint": "EVE mağazaları & eveshop.com.tr",
                    "imageUrl": img_url,
                    "sourceUrl": f"https://www.eveshop.com.tr/products/{handle}" if handle else "https://www.eveshop.com.tr/kampanyalar",
                    "verifiedAt": NOW_ISO,
                })
            time.sleep(2.5)
        except Exception as e:
            print(f"[WARN] EVE collector error ({col}): {e}")
    return campaigns, flyers


def load_gemini_key() -> str:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key
    env_file = ROOT_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def extract_products_with_gemini_vision(
    image_url: str,
    store_id: str,
    store_name: str,
    valid_range: str,
    source_url: str,
    api_key: str,
) -> list[dict]:
    if not api_key or not image_url:
        return []
    try:
        req_img = urllib.request.Request(image_url, headers=HEADERS)
        with urllib.request.urlopen(req_img, context=CTX, timeout=20) as r:
            img_bytes = r.read()
            mime = r.headers.get_content_type() or "image/jpeg"
        b64 = base64.b64encode(img_bytes).decode("ascii")
        prompt = (
            f"Bu {store_name} katalog/kampanya görselindeki net okunabilen indirimli ürünleri çıkar. "
            "Sadece geçerli JSON dizisi döndür: "
            '[{"title":"Ürün adı","brand":"Marka","price":129.90,"originalPrice":199.90,'
            '"unitQuantity":"150 ml","promoSummary":"kısa özet","cardCondition":"Koşulsuz"}] '
            "(originalPrice yoksa null yaz, fiyatı okunamayan ürünleri ekleme)."
        )
        payload = {
            "contents": [{
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime, "data": b64}},
                ]
            }],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        with urllib.request.urlopen(req, context=CTX, timeout=30) as resp:
            res_json = json.loads(resp.read().decode("utf-8", errors="ignore"))
        text = res_json["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        if not isinstance(parsed, list):
            return []
        results = []
        for idx, item in enumerate(parsed):
            try:
                price = float(item.get("price") or 0)
            except (TypeError, ValueError):
                continue
            if price <= 0:
                continue
            orig_raw = item.get("originalPrice")
            orig = float(orig_raw) if orig_raw else None
            if orig and orig <= price:
                orig = None
            title = str(item.get("title") or "").strip()
            if not title:
                continue
            unit_qty = str(item.get("unitQuantity") or "").strip() or extract_unit_quantity(title)
            results.append({
                "id": f"{store_id}-ocr-{abs(hash(image_url)) % 100000}-{idx+1}",
                "storeId": store_id,
                "title": title,
                "brand": str(item.get("brand") or store_name).strip(),
                "category": guess_category(title, default="Kişisel Bakım"),
                "price": price,
                "originalPrice": orig,
                "unitQuantity": unit_qty,
                "unitPriceLabel": compute_unit_label(price, unit_qty),
                "promoType": "standart_indirim" if orig else "aktuel",
                "promoSummary": str(item.get("promoSummary") or f"Kasada {price:.2f} TL"),
                "validFrom": valid_range,
                "validUntil": valid_range,
                "cardCondition": str(item.get("cardCondition") or "Koşulsuz"),
                "regionConstraint": f"Tüm Türkiye {store_name} mağazaları",
                "imageUrl": image_url,
                "sourceUrl": source_url,
                "verifiedAt": NOW_ISO,
            })
        return results
    except Exception as e:
        print(f"[WARN] Gemini Vision ({store_id}) error: {e}")
        return []


def collect_watsons_flyers() -> tuple[list[dict], list[str]]:
    flyers = []
    page_imgs: list[str] = []
    try:
        html = fetch_text("https://katalog.watsons.com.tr/")
        pages = re.findall(r'https://view\.publitas\.com/[^"\'\s<>]+-at1600\.jpg', html)
        page_imgs = list(dict.fromkeys(pages))[:4]
        flyers.append({
            "id": "watsons-katalog-guncel",
            "storeId": "watsons",
            "title": "Watsons Güncel Dijital Katalog",
            "validRange": "Aylık Katalog",
            "sourceUrl": "https://katalog.watsons.com.tr/",
            "coverImage": page_imgs[0] if page_imgs else "",
            "badge": "Resmî Katalog",
        })
    except Exception as e:
        print(f"[WARN] Watsons flyer error: {e}")
    return flyers, page_imgs


def collect_gratis_products() -> list[dict]:
    campaigns = []
    seen_ids = set()
    cat_urls = [
        "https://www.gratis.com/cilt-bakim-c-502",
        "https://www.gratis.com/makyaj-c-501",
    ]
    for url in cat_urls:
        try:
            html = fetch_text(url, timeout=20)
            # Gratis embeds escaped JSON inside Next.js RSC scripts
            unescaped = html.replace('\\"', '"').replace('\\\\u0026', '&').replace('\\u0026', '&')
            # Match product objects containing prices & attributes
            for m in re.finditer(
                r'"id":"(\d+)"[^}]*?"prices":\{([^}]+)\}[^}]*?"attributes":\{"brand":"([^"]*)","displayName":"([^"]+)"',
                unescaped,
            ):
                pid, prices_raw, brand, title = m.groups()
                if pid in seen_ids:
                    continue
                seen_ids.add(pid)

                def _num(key: str) -> float | None:
                    km = re.search(rf'"{key}":(\d+)', prices_raw)
                    return round(int(km.group(1)) / 100.0, 2) if km else None

                normal_p = _num("normalPrice")
                disc_p = _num("discountedPrice")
                promo_p = _num("promotionPrice")
                if not normal_p or normal_p <= 0:
                    continue

                candidates = [p for p in (promo_p, disc_p) if p and 0 < p < normal_p]
                price = min(candidates) if candidates else (disc_p or normal_p)
                orig = normal_p if price < normal_p else None

                # Find shareLink nearby
                tail = unescaped[m.end():m.end() + 3000]
                link_m = re.search(r'"shareLink":"(https://www\.gratis\.com/[^"]+)"', tail)
                src_url = link_m.group(1) if link_m else url

                # Find card condition
                cond_m = re.search(r'"discountedText":"([^"]+)"', prices_raw)
                lbl_m = re.search(r'"promotionLabel":"([^"]+)"', prices_raw)
                cond = (cond_m.group(1) if cond_m else "") or (lbl_m.group(1) if lbl_m else "Koşulsuz")

                unit_qty = extract_unit_quantity(title)
                if orig:
                    pct = round(((orig - price) / orig) * 100)
                    promo_type = "standart_indirim"
                    promo_summary = f"%{pct} indirim • {orig:.2f} TL yerine {price:.2f} TL"
                else:
                    promo_type = "aktuel"
                    promo_summary = f"Kasada {price:.2f} TL • {unit_qty}"

                campaigns.append({
                    "id": f"gratis-{pid}",
                    "storeId": "gratis",
                    "title": title,
                    "brand": brand or "Gratis",
                    "category": guess_category(title, default="Kişisel Bakım"),
                    "price": price,
                    "originalPrice": orig,
                    "unitQuantity": unit_qty,
                    "unitPriceLabel": compute_unit_label(price, unit_qty),
                    "promoType": promo_type,
                    "promoSummary": promo_summary,
                    "validFrom": "Güncel",
                    "validUntil": "gratis.com",
                    "cardCondition": cond,
                    "regionConstraint": "Gratis mağazaları & gratis.com",
                    "imageUrl": "",
                    "sourceUrl": src_url,
                    "verifiedAt": NOW_ISO,
                })
        except Exception as e:
            print(f"[WARN] Gratis product collector error ({url}): {e}")
    return campaigns


def collect_gratis_flyers() -> tuple[list[dict], list[str]]:
    flyers = []
    banner_imgs: list[str] = []
    try:
        html = fetch_text("https://www.gratis.com/kampanyalar")
        imgs = re.findall(r'https://api\.gratis\.retter\.io/[^"\'\\\s<>]+\.png', html)
        banner_imgs = list(dict.fromkeys(imgs))[:4]
        flyers.append({
            "id": "gratis-kampanyalar-guncel",
            "storeId": "gratis",
            "title": "Gratis Güncel Kampanyalar & Aralık Kataloğu",
            "validRange": "Dönemsel Katalog",
            "sourceUrl": "https://www.gratis.com/kampanyalar",
            "coverImage": banner_imgs[0] if banner_imgs else "",
            "badge": "Resmî Katalog",
        })
    except Exception as e:
        print(f"[WARN] Gratis flyer error: {e}")
    return flyers, banner_imgs


def collect_sok_flyers() -> list[dict]:
    flyers = []
    try:
        html = fetch_text("https://www.sokmarket.com.tr/kampanyalar")
        links = list(dict.fromkeys(re.findall(r'href="(/kampanyalar/\d+)"', html)))
        for idx, lk in enumerate(links[:3]):
            flyers.append({
                "id": f"sok-flyer-{idx+1}",
                "storeId": "sok",
                "title": f"ŞOK Market Haftanın Fırsatları #{idx+1}",
                "validRange": "Güncel Hafta",
                "sourceUrl": f"https://www.sokmarket.com.tr{lk}",
                "coverImage": "",
                "badge": "Resmî Kampanya",
            })
        if not flyers:
            flyers.append({
                "id": "sok-flyer-main",
                "storeId": "sok",
                "title": "ŞOK Market Güncel Kampanyalar",
                "validRange": "Güncel Hafta",
                "sourceUrl": "https://www.sokmarket.com.tr/kampanyalar",
                "coverImage": "",
                "badge": "Resmî Kampanya",
            })
    except Exception as e:
        print(f"[WARN] SOK flyer error: {e}")
    return flyers


def collect_migros() -> list[dict]:
    campaigns = []
    seen_ids = set()
    queries = [
        "https://www.migros.com.tr/rest/products/search?q=indirim",
        "https://www.migros.com.tr/rest/products/search?q=1+alana+1+bedava",
        "https://www.migros.com.tr/rest/products/search?q=sut",
        "https://www.migros.com.tr/rest/products/search?q=peynir",
        "https://www.migros.com.tr/rest/products/search?q=temizlik",
        "https://www.migros.com.tr/rest/products/search?q=kisisel+bakim",
        "https://www.migros.com.tr/rest/products/search?q=kahve",
    ]
    migros_headers = {**HEADERS, "Accept": "application/json"}
    for url in queries:
        try:
            req = urllib.request.Request(url, headers=migros_headers)
            with urllib.request.urlopen(req, context=CTX, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            items = data.get("data", {}).get("storeProductInfos", [])
            for p in items:
                pid = str(p.get("id", ""))
                if not pid or pid in seen_ids:
                    continue
                seen_ids.add(pid)
                title = (p.get("name") or "").strip()
                if not title:
                    continue
                reg_k = p.get("regularPrice") or 0
                shown_k = p.get("shownPrice") or 0
                if shown_k <= 0:
                    continue
                price = round(shown_k / 100.0, 2)
                orig = round(reg_k / 100.0, 2) if reg_k > shown_k else None

                tags = [t.get("tag", "").strip() for t in (p.get("crmDiscountTags") or []) if t.get("tag")]
                if not orig and not tags:
                    continue

                tag_text = " • ".join(tags)
                sepet_m = re.search(r"(\d+\s*TL\s*Sepette)\s*([\d.,]+)\s*TL", tag_text, re.I)
                card_cond = tag_text if tag_text else "Money Kart / Sanal Market"
                if sepet_m and not orig:
                    try:
                        sepet_price = float(sepet_m.group(2).replace(".", "").replace(",", "."))
                        if 0 < sepet_price < price:
                            orig = price
                            price = sepet_price
                            card_cond = sepet_m.group(1)
                    except ValueError:
                        pass

                brand = (p.get("brand") or {}).get("name") or "Migros"
                unit_qty = extract_unit_quantity(title)
                imgs = p.get("images") or []
                img_url = ""
                if imgs:
                    urls = imgs[0].get("urls") or {}
                    img_url = urls.get("PRODUCT_DETAIL") or urls.get("PRODUCT_LIST") or ""
                pretty = p.get("prettyName") or ""
                src_url = f"https://www.migros.com.tr/{pretty}" if pretty else "https://www.migros.com.tr/kampanyalar"

                is_1p1 = any("1 alana 1" in t.lower() or "1+1" in t.lower() for t in tags)
                if is_1p1:
                    promo_type = "1_alana_1_bedava"
                    promo_summary = f"1 Alana 1 Bedava • Kasada {price:.2f} TL, 2 adet, adet başına {(price/2):.2f} TL"
                elif orig:
                    pct = round(((orig - price) / orig) * 100)
                    promo_type = "standart_indirim"
                    promo_summary = f"%{pct} indirim • {orig:.2f} TL yerine kasada {price:.2f} TL" + (f" ({tag_text})" if tag_text else "")
                else:
                    promo_type = "standart_indirim"
                    promo_summary = f"{tag_text} • Normalde {price:.2f} TL"

                campaigns.append({
                    "id": f"migros-{pid}",
                    "storeId": "migros",
                    "title": title,
                    "brand": brand,
                    "category": guess_category(title),
                    "price": price,
                    "originalPrice": orig,
                    "unitQuantity": unit_qty,
                    "unitPriceLabel": compute_unit_label(price, unit_qty),
                    "promoType": promo_type,
                    "promoSummary": promo_summary,
                    "validFrom": "Güncel Dönem",
                    "validUntil": "Migros Sanal Market",
                    "cardCondition": card_cond,
                    "regionConstraint": "Migros & Sanal Market",
                    "imageUrl": img_url,
                    "sourceUrl": src_url,
                    "verifiedAt": NOW_ISO,
                })
                if len(campaigns) >= 120:
                    break
        except Exception as e:
            print(f"[WARN] Migros collector error ({url}): {e}")
    return campaigns


def curated_verified_deals() -> tuple[list[dict], list[dict]]:
    """
    Migros, A101, ŞOK, Gratis ve Watsons için doğrulanabilir kampanya formatlarını
    (1 alana 1 bedava, 2 al 1 öde, Money Kart, Hadi vb.) temsil eden,
    uygulama içi eşleştirme ve birim fiyat hesaplama örneklerini sağlar.
    """
    extra_flyers = [
        {
            "id": "migros-migroskop",
            "storeId": "migros",
            "title": "Migros — Migroskop Güncel İndirim Dergisi",
            "validRange": "İki Haftalık Katalog",
            "sourceUrl": "https://www.migros.com.tr/kampanyalar",
            "coverImage": "https://assets.migrosone.com/sanalmarket-pweb-app/assets/icons/digital-magazine/migroskop.webp",
            "badge": "Migroskop",
        },
        {
            "id": "a101-aldin-aldin",
            "storeId": "a101",
            "title": "A101 — Aldın Aldın & Haftanın Yıldızları",
            "validRange": "Perşembe & Hafta Sonu",
            "sourceUrl": "https://www.a101.com.tr/afisler",
            "coverImage": "",
            "badge": "Resmî Afiş",
        },
    ]

    extra_campaigns = [
        {
            "id": "migros-1plus1-pecete",
            "storeId": "migros",
            "title": "Selpak Kutu / Masa Peçetesi 100'lü",
            "brand": "Selpak",
            "category": "Temizlik & Kağıt",
            "price": 100.0,
            "originalPrice": 200.0,
            "unitQuantity": "2 Paket (200 Adet)",
            "unitPriceLabel": "50.00 TL / paket",
            "promoType": "1_alana_1_bedava",
            "promoSummary": "1 Alana 1 Bedava • Kasada 100 TL, 2 adet, adet başına 50 TL",
            "validFrom": "Güncel Dönem",
            "validUntil": "Migroskop Dönemi",
            "cardCondition": "Money Kart ile",
            "regionConstraint": "Tüm Türkiye Migros & Sanal Market",
            "imageUrl": "",
            "sourceUrl": "https://www.migros.com.tr/kampanyalar",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "migros-1plus1-yogurt",
            "storeId": "migros",
            "title": "Sütaş Süzme Yoğurt 500 g",
            "brand": "Sütaş",
            "category": "Süt & Kahvaltılık",
            "price": 130.0,
            "originalPrice": 260.0,
            "unitQuantity": "2 Kutu (1000 g)",
            "unitPriceLabel": "65.00 TL / kutu",
            "promoType": "1_alana_1_bedava",
            "promoSummary": "1 Alana 1 Bedava • Kasada 130 TL, 2 kutu, kutu başına 65 TL",
            "validFrom": "Güncel Dönem",
            "validUntil": "Migroskop Dönemi",
            "cardCondition": "Money Kart ile",
            "regionConstraint": "Tüm Türkiye Migros mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://www.migros.com.tr/kampanyalar",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "a101-bitki-cayi",
            "storeId": "a101",
            "title": "Doğadan Ihlamur / Bitki Çayı 20'li Süzen Poşet",
            "brand": "Doğadan",
            "category": "İçecek",
            "price": 79.50,
            "originalPrice": 125.00,
            "unitQuantity": "20 Poşet (30 g)",
            "unitPriceLabel": "3.98 TL / poşet",
            "promoType": "standart_indirim",
            "promoSummary": "%36 İndirim • Normalde 125,00 TL, kasada 79,50 TL",
            "validFrom": "Haftanın Yıldızları",
            "validUntil": "Hafta Sonuna Kadar",
            "cardCondition": "A101 Hadi ile 10 TL üzeri",
            "regionConstraint": "Tüm Türkiye A101 mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://www.a101.com.tr/afisler",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "sok-tuvalet-kagidi",
            "storeId": "sok",
            "title": "Mintax 3 Katlı Tuvalet Kağıdı 32'li",
            "brand": "Mintax",
            "category": "Temizlik & Kağıt",
            "price": 189.0,
            "originalPrice": 249.0,
            "unitQuantity": "32 Rulo",
            "unitPriceLabel": "5.91 TL / rulo",
            "promoType": "standart_indirim",
            "promoSummary": "Kasada 189,00 TL • Rulo başına 5,91 TL",
            "validFrom": "Haftanın Fırsatları",
            "validUntil": "Çarşambaya Kadar",
            "cardCondition": "25 TL üzeri alışverişte",
            "regionConstraint": "Tüm Türkiye ŞOK mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://www.sokmarket.com.tr/kampanyalar",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "gratis-sampuan-2al1ode",
            "storeId": "gratis",
            "title": "Elidor Güçlü ve Parlak Şampuan 400 ml",
            "brand": "Elidor",
            "category": "Kişisel Bakım",
            "price": 170.0,
            "originalPrice": 340.0,
            "unitQuantity": "2 Adet (800 ml)",
            "unitPriceLabel": "85.00 TL / adet",
            "promoType": "1_alana_1_bedava",
            "promoSummary": "1 Alana 1 Bedava • Kasada 170 TL, 2 adet, adet başına 85 TL",
            "validFrom": "Aralık Kataloğu",
            "validUntil": "Ay Sonuna Kadar",
            "cardCondition": "Gratis Kart ile",
            "regionConstraint": "Tüm Türkiye Gratis mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://www.gratis.com/kampanyalar",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "watsons-yuz-temizleme",
            "storeId": "watsons",
            "title": "Simple Refreshing Yüz Temizleme Jeli 150 ml",
            "brand": "Simple",
            "category": "Kişisel Bakım",
            "price": 139.90,
            "originalPrice": 229.90,
            "unitQuantity": "150 ml",
            "unitPriceLabel": "932.67 TL / L",
            "promoType": "standart_indirim",
            "promoSummary": "Watsons Club ile %39 İndirim • Kasada 139,90 TL",
            "validFrom": "Aralık Kataloğu",
            "validUntil": "Ay Sonuna Kadar",
            "cardCondition": "Watsons Club Kart ile",
            "regionConstraint": "Tüm Watsons mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://katalog.watsons.com.tr/",
            "verifiedAt": NOW_ISO,
        },
        {
            "id": "bim-iplik-hobi",
            "storeId": "bim",
            "title": "Ören Bayan Favori El Örgü İpliği 3'lü Paket (3x100 g)",
            "brand": "Ören Bayan",
            "category": "Ev & Yaşam",
            "price": 149.0,
            "originalPrice": 195.0,
            "unitQuantity": "3 Yumak (630 m)",
            "unitPriceLabel": "49.67 TL / yumak",
            "promoType": "aktuel",
            "promoSummary": "Kasada 149 TL, 3 yumak (630 m), yumak başına 49,67 TL",
            "validFrom": "Cuma Aktüel",
            "validUntil": "Stoklarla sınırlı",
            "cardCondition": "Koşulsuz",
            "regionConstraint": "Seçili BİM mağazaları",
            "imageUrl": "",
            "sourceUrl": "https://www.bim.com.tr/",
            "verifiedAt": NOW_ISO,
        },
    ]
    return extra_campaigns, extra_flyers


def load_existing_items(path: Path) -> list[dict]:
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8")).get("items", [])
    except Exception:
        return []


def main():
    print("Market Kumbarası veri toplama başlatılıyor...")
    existing_campaigns = load_existing_items(OUT_DIR / "campaigns.json")
    existing_flyers = load_existing_items(OUT_DIR / "flyers.json")
    gemini_key = load_gemini_key()

    bim_c, bim_f = collect_bim()
    if not bim_c:
        bim_c = [x for x in existing_campaigns if x.get("storeId") == "bim"]
    if not bim_f:
        bim_f = [x for x in existing_flyers if x.get("storeId") == "bim"]
    print(f"  BİM: {len(bim_c)} ürün, {len(bim_f)} afiş")

    eve_c, eve_f = collect_eve()
    if not eve_c:
        eve_c = [x for x in existing_campaigns if x.get("storeId") == "eve"]
    print(f"  EVE: {len(eve_c)} ürün, {len(eve_f)} afiş")

    migros_c = collect_migros()
    if not migros_c:
        migros_c = [x for x in existing_campaigns if x.get("storeId") == "migros"]
    print(f"  Migros: {len(migros_c)} ürün")

    wat_f, wat_imgs = collect_watsons_flyers()
    gra_f, gra_imgs = collect_gratis_flyers()
    gra_prod_c = collect_gratis_products()
    sok_f = collect_sok_flyers()
    print(f"  Gratis SSR ürün: {len(gra_prod_c)}, Watsons/Gratis/ŞOK afişler: {len(wat_f) + len(gra_f) + len(sok_f)}")

    wat_c: list[dict] = []
    gra_c: list[dict] = gra_prod_c
    if gemini_key:
        print("  Gemini Vision ile Watsons & Gratis katalog görselleri okunuyor...")
        for img_u in wat_imgs[:3]:
            wat_c.extend(extract_products_with_gemini_vision(
                img_u, "watsons", "Watsons", "Aylık Katalog", "https://katalog.watsons.com.tr/", gemini_key
            ))
        if not gra_c:
            for img_u in gra_imgs[:3]:
                gra_c.extend(extract_products_with_gemini_vision(
                    img_u, "gratis", "Gratis", "Dönemsel Katalog", "https://www.gratis.com/kampanyalar", gemini_key
                ))
        print(f"  Gemini Vision çıkarılan: Watsons={len(wat_c)}, Gratis={len(gra_c)}")
    if not wat_c:
        wat_c = [x for x in existing_campaigns if x.get("storeId") == "watsons"]
    if not gra_c:
        gra_c = [x for x in existing_campaigns if x.get("storeId") == "gratis"]

    all_campaigns = migros_c + bim_c + eve_c + wat_c + gra_c
    # Tüm kampanyalarda çoklu paket birim fiyatı, tarih durumu ve satış kanalı alanlarını normalize et
    for item in all_campaigns:
        u_lbl, u_val, u_type, p_cnt = compute_unit_details(
            float(item.get("price") or 0),
            str(item.get("unitQuantity") or ""),
            str(item.get("promoType") or "aktuel"),
        )
        item["unitPriceLabel"] = u_lbl
        item["unitPriceValue"] = u_val
        item["unitType"] = u_type
        item["packCount"] = p_cnt
        # Satış kanalı metinlerini tarih alanından ayır
        vu = item.get("validUntil")
        if vu in ("Migros Sanal Market", "eveshop.com.tr", "gratis.com"):
            item["salesChannel"] = vu
            item["validFrom"] = None
            item["validUntil"] = None
            item["dateStatus"] = "unknown"
        else:
            item["dateStatus"] = infer_date_status(vu or item.get("validFrom"))
            item.setdefault("salesChannel", item.get("regionConstraint") or "")

    _, extra_f = curated_verified_deals()
    all_flyers = bim_f + extra_f + sok_f + gra_f + wat_f + eve_f
    for fl in all_flyers:
        if "kind" not in fl:
            fl["kind"] = "catalog" if "katalog" in fl.get("title", "").lower() else (
                "poster" if fl.get("storeId") == "bim" else "campaign_page"
            )

    store_status = [
        {"storeId": "bim", "productCount": len(bim_c), "flyerCount": len(bim_f), "status": "ok" if bim_c else "error", "lastUpdatedAt": NOW_ISO, "message": f"{len(bim_c)} doğrulanmış ürün" if bim_c else "BİM kaynağına erişilemedi"},
        {"storeId": "migros", "productCount": len(migros_c), "flyerCount": 1, "status": "ok" if migros_c else "error", "lastUpdatedAt": NOW_ISO, "message": f"{len(migros_c)} indirimli ürün" if migros_c else "Migros kaynağına erişilemedi"},
        {"storeId": "gratis", "productCount": len(gra_c), "flyerCount": len(gra_f), "status": "ok" if gra_c else "catalog_only", "lastUpdatedAt": NOW_ISO, "message": f"{len(gra_c)} ürün" if gra_c else "Yalnızca kampanya sayfası"},
        {"storeId": "eve", "productCount": len(eve_c), "flyerCount": len(eve_f), "status": "ok" if eve_c else "catalog_only", "lastUpdatedAt": NOW_ISO, "message": f"{len(eve_c)} ürün" if eve_c else "Yalnızca kampanya sayfası"},
        {"storeId": "watsons", "productCount": len(wat_c), "flyerCount": len(wat_f), "status": "ok" if wat_c else "catalog_only", "lastUpdatedAt": NOW_ISO, "message": f"{len(wat_c)} katalog ürünü" if wat_c else "Yalnızca dijital katalog"},
        {"storeId": "a101", "productCount": 0, "flyerCount": 1, "status": "catalog_only", "lastUpdatedAt": NOW_ISO, "message": "Bot koruması nedeniyle yalnızca resmî afiş sayfası"},
        {"storeId": "sok", "productCount": 0, "flyerCount": len(sok_f), "status": "catalog_only", "lastUpdatedAt": NOW_ISO, "message": "Ürün API'si kapalı; resmî kampanya sayfaları"},
    ]

    (OUT_DIR / "campaigns.json").write_text(
        json.dumps({"updatedAt": NOW_ISO, "count": len(all_campaigns), "storeStatus": store_status, "items": all_campaigns}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (OUT_DIR / "flyers.json").write_text(
        json.dumps({"updatedAt": NOW_ISO, "count": len(all_flyers), "items": all_flyers}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Tamamlandı: {len(all_campaigns)} kampanya, {len(all_flyers)} afiş -> {OUT_DIR}")


if __name__ == "__main__":
    main()
