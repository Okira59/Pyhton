# OkiraForex – Sade Forex al-sat botu (MT5)

`OkiraForex.mq5`: tek dosya, tüm ayarlar dosyanın en üstünde (MT5'te **Girdiler** sekmesi).

## Kural
- **Yön:** EMA50 > EMA200 → sadece AL; EMA50 < EMA200 → sadece SAT.
- **Giriş:** AL = RSI(14) 40'ı aşağıdan yukarı keser; SAT = RSI(14) 60'ı yukarıdan aşağı keser.
- **Çıkış:** Zarar durdur = ATR(14) × 1; Kâr al = ATR(14) × 2.
- Karar sadece kapanmış mumda verilir.
- **Varsayılan:** sadece XAUUSD (altın), 1 saatlik (H1), 0,05 lot. Ortalama 2 günde 1 işlem açar. Geriye dönük testte en sağlam sonuç bu ayarla çıktı; döviz paritelerinde bu kurallar zarar etti.
- Günde 1–2 işlem isterseniz `InpTF` = M15 seçin; testte kârlı çıktı ama makas iki katına çıkınca zarara döndü.
- **Aynı anda tek işlem** (`InpMaxOpen` = 1): bir işlem açıkken başka sembolde sinyal gelse bile yeni işlem açılmaz; açık işlem kapanınca sıradaki sinyal beklenir.
- **Lot:** 0,05 lot altında 1 USD fiyat hareketi = 5 USD.

## Semboller
| `InpSymbols` | Anlamı |
|---|---|
| `XAUUSD` (varsayılan) | Sadece altın |
| `EURUSD,GBPUSD,XAUUSD` | Sadece bu liste |
| `*` | MT5 **Piyasa Gözlemi**'ndeki tüm semboller |
| `FOREX` | Kurumdaki tüm döviz pariteleri (majör, çapraz, egzotik) + XAU/XAG/XPT/XPD |
| boş | EA'nın açıldığı grafiğin sembolü |

Kurum sembolleri ek alıyorsa (`EURUSD.m`) `InpSuffix` = `.m` yazın.

## Kâr kilidi (70 → 50 USD) ve günlük hedef (100 USD)
Günlük kâr = bugün kapanan işlemler + açık işlemin anlık kârı (sadece bu EA).
- **70 USD'ye ulaşınca (`InpProtectAt`):** 50 USD kilitlenir (`InpLockProfit`), bot **işlem açmaya devam eder**.
  - Açık işlemin zarar durdur seviyesi, kapanırsa günlük kâr 50 USD'de kalacak yere çekilir. 50 ile 70 arasındaki fark işleme hareket alanı bırakır, böylece kâr 100'e doğru büyüyebilir.
  - Yeni işlemlerin zarar durdur seviyesi, zararda kapansa bile günlük kâr 50'nin altına inmeyecek yere konur. Bu seviye çok yakın olacaksa (ATR'nin yarısından az) o işlem açılmaz.
  - Kâr 50'ye geri inerse tüm işlemler kapanır ve o gün yeni işlem açılmaz. **Ertesi gün bot kendiliğinden devam eder.**
- **70'e ulaşmadan önce** koruma yoktur: o güne kadar normal işlem günü gibi davranır.
- **100 USD'ye ulaşınca (`InpDailyTarget`):** tüm işlemler kapanır, sistem **tamamen durur**.
- Koruma aktif günün sonunda işlem açık değilse kâr cepte kalır, ertesi gün sayaç sıfırdan başlar.
- Fiyat aniden boşluk yaparsa (haber, hafta sonu açılışı) zarar durdur seviyesinden daha kötü fiyattan kapanabilir; bu durumda kâr 50'nin biraz altında kalabilir.
- Hesap para birimi USD olmalı.

## Manuel açılış
- 100 USD hedefinde durduktan sonra **kendiliğinden başlamaz**: ertesi gün, MT5 yeniden açılsa bile kapalı kalır.
- Tekrar açmak için grafiğin sağ üstündeki yeşil **BAŞLAT** düğmesine basıp **Evet** deyin. Kâr sayacı o andan itibaren sıfırdan başlar.
- Çalışırken kırmızı **DURDUR** düğmesiyle elle de durdurabilirsiniz (açık işlemler kapanmaz).
- **Strateji Test Aracı'nda** kimse BAŞLAT'a basamadığı için, sadece test aracında 100 hedefinden sonraki gün BAŞLAT'a basılmış sayılır. Canlı/demo hesapta bu olmaz.

## Paneller
- **MT5 grafik paneli** (sol üst): durum, günlük kâr, 50 kilidi aktif mi, 100 hedefe kalan, ilerleme çubuğu, açık işlem (kâr, SL, TP) ve son mesaj.
- **Web paneli:** `docs/forex.html` (https://okira59.github.io/Pyhton/forex.html). Canlı altın grafiği (EMA50/200, RSI), şu anki sinyal durumu ve geriye dönük test sonuçları. MT5 hesabınıza bağlı değildir.

## Kurulum
1. MT5 → **Dosya → Veri Klasörünü Aç** → `MQL5\Experts` klasörüne `OkiraForex.ex5` dosyasını kopyalayın (ya da `.mq5`'i kopyalayıp MetaEditor'de açıp **Derle**).
2. **Gezgin** (Ctrl+N) → *Expert Advisors* → sağ tık → **Yenile**.
3. Üst menüde **Algo Trading** düğmesini açın (yeşil).
4. XAUUSD H1 grafiğini açın, `OkiraForex`'e çift tıklayın.
5. **Ortak** sekmesi: *Algo Trading'e izin ver* işaretli. **Girdiler** sekmesi: semboller, lot, hedefler.
6. **Tamam**. Grafikte DURDUR düğmesi ve sol üstte "ÇALIŞIYOR" görünür. Mesajlar **Araç Kutusu → Uzmanlar** sekmesinde.

MT5 kapalıyken bot çalışmaz; 7/24 için VPS gerekir. Önce **demo hesapta** deneyin; kâr garantisi yoktur.
