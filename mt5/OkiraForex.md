# OkiraForex – Sade Forex al-sat botu (MT5)

`OkiraForex.mq5`: tek dosya, tüm ayarlar dosyanın en üstünde (MT5'te **Girdiler** sekmesi).

## Kural
- **Yön:** EMA50 > EMA200 → sadece AL; EMA50 < EMA200 → sadece SAT.
- **Giriş:** AL = RSI(14) 40'ı aşağıdan yukarı keser; SAT = RSI(14) 60'ı yukarıdan aşağı keser.
- **Çıkış:** Zarar durdur = ATR(14) × 1; Kâr al = ATR(14) × 2.
- Karar sadece kapanmış mumda verilir.
- **Varsayılan:** sadece XAUUSD (altın), 1 saatlik (H1), 0,01 lot (kasa büyüyünce `InpLots` ile artırın). Ortalama 2 günde 1 işlem açar. Geriye dönük testte en sağlam sonuç bu ayarla çıktı; döviz paritelerinde bu kurallar zarar etti.
- Günde 1–2 işlem isterseniz `InpTF` = M15 seçin; testte kârlı çıktı ama makas iki katına çıkınca zarara döndü.
- **Aynı anda tek işlem** (`InpMaxOpen` = 1): bir işlem açıkken başka sembolde sinyal gelse bile yeni işlem açılmaz; açık işlem kapanınca sıradaki sinyal beklenir.
- **Lot:** 0,01 lot altında 1 USD fiyat hareketi = 1 USD (0,05 lotta 5 USD).

## Semboller
| `InpSymbols` | Anlamı |
|---|---|
| `XAUUSD` (varsayılan) | Sadece altın |
| `EURUSD,GBPUSD,XAUUSD` | Sadece bu liste |
| `*` | MT5 **Piyasa Gözlemi**'ndeki tüm semboller |
| `FOREX` | Kurumdaki tüm döviz pariteleri (majör, çapraz, egzotik) + XAU/XAG/XPT/XPD |
| boş | EA'nın açıldığı grafiğin sembolü |

Kurum sembolleri ek alıyorsa (`EURUSD.m`) `InpSuffix` = `.m` yazın.

## Kâr kilidi (50 USD) ve günlük hedef (100 USD)
Günlük kâr = bugün kapanan işlemler + açık işlemin anlık kârı (sadece bu EA).
- **50 USD'ye ulaşınca (`InpProtectAt`, varsayılan 50):** 50 USD kilitlenir (`InpLockProfit`), bot **işlem açmaya devam eder**. `InpProtectAt` 50'den büyük (ör. 70) yapılırsa koruma o seviyede başlar ve işleme hareket alanı kalır; 12 aylık XAUUSD testinde 50 daha iyi sonuç verdi (H1 +1.666 USD, 70'te +626 USD).
  - Açık işlemin zarar durdur seviyesi, kapanırsa günlük kâr 50 USD'de kalacak yere çekilir.
  - Yeni işlemlerin zarar durdur seviyesi, zararda kapansa bile günlük kâr 50'nin altına inmeyecek yere konur. Bu seviye çok yakın olacaksa (ATR'nin yarısından az) o işlem açılmaz.
  - Kâr 50'ye geri inerse tüm işlemler kapanır ve o gün yeni işlem açılmaz. **Ertesi gün bot kendiliğinden devam eder.**
- **Koruma seviyesine ulaşmadan önce** koruma yoktur: o güne kadar normal işlem günü gibi davranır.
- **100 USD'ye ulaşınca (`InpDailyTarget`):** tüm işlemler kapanır, sistem **tamamen durur**.
- Koruma aktif günün sonunda işlem açık değilse kâr cepte kalır, ertesi gün sayaç sıfırdan başlar.
- Fiyat aniden boşluk yaparsa (haber, hafta sonu açılışı) zarar durdur seviyesinden daha kötü fiyattan kapanabilir; bu durumda kâr 50'nin biraz altında kalabilir.
- Hesap para birimi USD olmalı.

## Hafta kapanışı
- Cuma günü son işlem seansı bitmeden **30 dk önce** (`InpWeekendCloseMin`) açık işlemlerin hepsi kapanır; hafta sonuna hiç açık işlem kalmaz.
- Kapanıştan **3 saat önce** (`InpWeekendNoEntryMin`) yeni işlem açılmaz.
- Kapanış saati kurumun sembol seans saatlerinden okunur (Uzmanlar sekmesinde "Hafta kapanışı: Cuma 23:55 ..." gibi yazar). Kapatmak için `InpWeekendClose = false`.
- Resmî tatil/erken kapanış günleri (ör. Noel) hesaba katılmaz.

## Manuel açılış
- 100 USD hedefinde durduktan sonra **kendiliğinden başlamaz**: ertesi gün, MT5 yeniden açılsa bile kapalı kalır.
- Tekrar açmak için grafiğin sağ üstündeki yeşil **BAŞLAT** düğmesine basıp **Evet** deyin. Kâr sayacı o andan itibaren sıfırdan başlar.
- Çalışırken kırmızı **DURDUR** düğmesiyle elle de durdurabilirsiniz (açık işlemler kapanmaz).
- **Strateji Test Aracı'nda** ve **MQL5 VPS'te** kimse BAŞLAT'a basamadığı için, 100 hedefinden sonraki gün BAŞLAT'a basılmış sayılır. Kendi bilgisayarınızda veya Windows VPS'te bu olmaz.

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

## PC kapalıyken çalıştırma (VPS)
Bot sizin MT5'inizin içinde çalışır; PC kapanınca durur. 7/24 için iki yol var:

**A) MT5'in kendi VPS'i (en kolay, aylık ~15 USD)**
1. MT5'te botu XAUUSD H1 grafiğine kurun, **Algo Trading** açık olsun (yukarıdaki Kurulum).
2. **Gezgin → Hesaplar** → hesabınıza sağ tık → **Sanal Sunucu Kaydet** (Register a Virtual Server). Kurumunuza en yakın sunucuyu seçip ödeyin (MQL5.com hesabı gerekir).
3. Açılan sihirbazda **Taşıma: Uzmanlar ve göstergeler** seçip **Taşı**ya basın. Grafik, bot ve girdiler VPS'e kopyalanır.
4. **Araç Kutusu → VPS → Günlük** sekmesinde "1 chart, 1 EA" ve "OkiraForex başladı" görmelisiniz. Artık PC'yi kapatabilirsiniz.
5. Girdi değiştirirseniz veya botu kaldırırsanız yeniden **Taşı** yapın. Kendi PC'nizde aynı grafikte botu kapatın, yoksa iki kopya birden işlem açar.
- VPS'te grafik ve düğmeler görünmez: 100 hedefinden sonra ertesi gün bot kendisi başlar. Bildirimler için MT5 mobil uygulamasındaki MetaQuotes ID'yi **Araçlar → Seçenekler → Bildirimler**'e girin.

**B) Windows VPS kiralamak (aylık ~10–25 USD)**
1. Bir Windows VPS kiralayın (ör. Contabo, Vultr, ForexVPS), Uzak Masaüstü ile bağlanın.
2. Oraya MT5 kurun, hesabınıza girin, botu yukarıdaki Kurulum adımlarıyla grafiğe ekleyin.
3. Uzak Masaüstü penceresini kapatın (**oturumu kapatmayın**); MT5 orada çalışmaya devam eder. BAŞLAT/DURDUR düğmeleri bağlanınca kullanılabilir.

Önce **demo hesapta** deneyin; kâr garantisi yoktur. Geçmiş test sonuçları gelecekteki kârı göstermez.
