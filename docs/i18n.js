// Panel dil seçici: Türkçe metinleri (statik ve sonradan yazılan) seçilen dile çevirir.
// Sözlük: [tr, en, de, pl, uk, ja, fr]; {0}.. = boşluksuz değer, {d0}.. = sayı.
const I18N = (() => {
  const LANGS = [["tr", "🇹🇷 Türkçe"], ["en", "🇬🇧 English"], ["de", "🇩🇪 Deutsch"], ["pl", "🇵🇱 Polski"], ["uk", "🇺🇦 Українська"], ["ja", "🇯🇵 日本語"], ["fr", "🇫🇷 Français"]];
  const D = [
["MIRA Futures | Canlı Panel", "MIRA Futures | Live Dashboard", "MIRA Futures | Live-Panel", "MIRA Futures | Panel na żywo", "MIRA Futures | Жива панель", "MIRA Futures | ライブパネル", "MIRA Futures | Tableau en direct"],
["SİMÜLASYON", "SIMULATION", "SIMULATION", "SYMULACJA", "СИМУЛЯЦІЯ", "シミュレーション", "SIMULATION"],
["● CANLI VERİ", "● LIVE DATA", "● LIVE-DATEN", "● DANE NA ŻYWO", "● ЖИВІ ДАНІ", "● ライブデータ", "● DONNÉES EN DIRECT"],
["● BOT ÇALIŞIYOR", "● BOT RUNNING", "● BOT LÄUFT", "● BOT DZIAŁA", "● БОТ ПРАЦЮЄ", "● ボット稼働中", "● BOT ACTIF"],
["● BOT GECİKMEDE", "● BOT DELAYED", "● BOT VERZÖGERT", "● BOT OPÓŹNIONY", "● БОТ ЗАТРИМУЄТЬСЯ", "● ボット遅延", "● BOT EN RETARD"],
["Bot verisi:", "Bot data:", "Bot-Daten:", "Dane bota:", "Дані бота:", "ボットデータ:", "Données du bot :"],
["Son güncelleme:", "Last update:", "Letztes Update:", "Ostatnia aktualizacja:", "Останнє оновлення:", "最終更新:", "Dernière mise à jour :"],
["{0} dk önce", "{0} min ago", "vor {0} Min.", "{0} min temu", "{0} хв тому", "{0}分前", "il y a {0} min"],
["({0} dk önce)", "({0} min ago)", "(vor {0} Min.)", "({0} min temu)", "({0} хв тому)", "({0}分前)", "(il y a {0} min)"],
["🐦 Kuş sesi açık", "🐦 Bird sound on", "🐦 Vogelton an", "🐦 Dźwięk ptaka włączony", "🐦 Звук птаха увімкнено", "🐦 鳥の音オン", "🐦 Chant d'oiseau activé"],
["🐦 Kuş sesi: sayfaya bir kez dokunun", "🐦 Bird sound: tap the page once", "🐦 Vogelton: einmal auf die Seite tippen", "🐦 Dźwięk ptaka: dotknij strony raz", "🐦 Звук птаха: торкніться сторінки один раз", "🐦 鳥の音: ページを一度タップ", "🐦 Chant d'oiseau : touchez la page une fois"],
["Sadece yeni işlem açıldığında kuş sesi çalar", "Bird sound plays only when a new trade opens", "Vogelton nur bei neuer Position", "Dźwięk ptaka tylko przy otwarciu nowej pozycji", "Звук птаха лише при відкритті нової угоди", "新規ポジション時のみ鳥の音が鳴ります", "Chant d'oiseau uniquement à l'ouverture d'un trade"],
["Kazanç Grafikleri", "Profit Charts", "Gewinn-Charts", "Wykresy zysków", "Графіки прибутку", "損益チャート", "Graphiques des gains"],
["Sadece LONG", "LONG only", "Nur LONG", "Tylko LONG", "Лише LONG", "LONGのみ", "LONG uniquement"],
["Sadece SHORT", "SHORT only", "Nur SHORT", "Tylko SHORT", "Лише SHORT", "SHORTのみ", "SHORT uniquement"],
["sadece LONG", "LONG only", "nur LONG", "tylko LONG", "лише LONG", "LONGのみ", "LONG uniquement"],
["sadece SHORT", "SHORT only", "nur SHORT", "tylko SHORT", "лише SHORT", "SHORTのみ", "SHORT uniquement"],
["Tümü", "All", "Alle", "Wszystko", "Усі", "すべて", "Tout"],
["{d0}G", "{0}D", "{0}T", "{0}D", "{0}Д", "{0}日", "{0}J"],
["Kümülatif Kazanç Eğrisi ($)", "Cumulative Profit Curve ($)", "Kumulierte Gewinnkurve ($)", "Skumulowana krzywa zysku ($)", "Кумулятивна крива прибутку ($)", "累積損益曲線 ($)", "Courbe de gain cumulé ($)"],
["Günlük Net Kazanç / Kayıp ($)", "Daily Net Profit / Loss ($)", "Täglicher Nettogewinn / -verlust ($)", "Dzienny zysk / strata netto ($)", "Щоденний чистий прибуток / збиток ($)", "日次純損益 ($)", "Gain / perte net quotidien ($)"],
["Haftalık Kâr / Zarar", "Weekly Profit / Loss", "Wöchentlicher Gewinn / Verlust", "Tygodniowy zysk / strata", "Тижневий прибуток / збиток", "週間損益", "Gain / perte hebdomadaire"],
["Açık Pozisyonlar (10 sn Canlı)", "Open Positions (10 s live)", "Offene Positionen (10 s live)", "Otwarte pozycje (na żywo co 10 s)", "Відкриті позиції (наживо 10 с)", "保有ポジション (10秒ごと更新)", "Positions ouvertes (direct 10 s)"],
["Coin Grafiği", "Coin Chart", "Coin-Chart", "Wykres coina", "Графік монети", "コインチャート", "Graphique du coin"],
["Coin seç", "Select coin", "Coin wählen", "Wybierz coin", "Обрати монету", "コインを選択", "Choisir un coin"],
["Hacim", "Volume", "Volumen", "Wolumen", "Обсяг", "出来高", "Volume"],
["hacim", "volume", "Volumen", "wolumen", "обсяг", "出来高", "volume"],
["AL 0 / SAT 100", "BUY 0 / SELL 100", "KAUF 0 / VERKAUF 100", "KUP 0 / SPRZEDAJ 100", "КУПІВЛЯ 0 / ПРОДАЖ 100", "買い 0 / 売り 100", "ACHAT 0 / VENTE 100"],
["Gösterge Yönleri", "Indicator Directions", "Indikator-Richtungen", "Kierunki wskaźników", "Напрямки індикаторів", "インジケーターの方向", "Directions des indicateurs"],
["6 zaman dilimi · 6 gösterge", "6 timeframes · 6 indicators", "6 Zeitrahmen · 6 Indikatoren", "6 interwałów · 6 wskaźników", "6 таймфреймів · 6 індикаторів", "6つの時間足 · 6指標", "6 unités de temps · 6 indicateurs"],
["· canlı (oluşan mum dahil)", "· live (incl. forming candle)", "· live (inkl. laufender Kerze)", "· na żywo (z bieżącą świecą)", "· наживо (з поточною свічкою)", "· ライブ (形成中の足を含む)", "· direct (bougie en cours incluse)"],
["canlı", "live", "live", "na żywo", "наживо", "ライブ", "direct"],
["Canlı Göstergeler (Bot Taraması)", "Live Indicators (Bot Scan)", "Live-Indikatoren (Bot-Scan)", "Wskaźniki na żywo (skan bota)", "Живі індикатори (сканування бота)", "ライブ指標 (ボットスキャン)", "Indicateurs en direct (scan du bot)"],
["Gizle / Göster", "Hide / Show", "Ausblenden / Einblenden", "Ukryj / Pokaż", "Сховати / Показати", "非表示 / 表示", "Masquer / Afficher"],
["Sembol Bazlı Performans", "Performance by Symbol", "Performance nach Symbol", "Wyniki według symbolu", "Результати за символом", "銘柄別パフォーマンス", "Performance par symbole"],
["Geçmiş İşlemler · Son {0} / {1} Kapanan", "Trade History · Last {0} / {1} Closed", "Handelshistorie · Letzte {0} / {1} geschlossen", "Historia transakcji · Ostatnie {0} / {1} zamkniętych", "Історія угод · Останні {0} / {1} закритих", "取引履歴 · 直近 {0} / {1} 件決済", "Historique · {0} derniers / {1} clôturés"],
["Geçmiş İşlemler", "Trade History", "Handelshistorie", "Historia transakcji", "Історія угод", "取引履歴", "Historique des trades"],
["Kâr − Zarar = Kazanç", "Profit − Loss = Net", "Gewinn − Verlust = Netto", "Zysk − Strata = Wynik", "Прибуток − Збиток = Результат", "利益 − 損失 = 純益", "Gains − Pertes = Net"],
["Kârlı İşlemler", "Winning Trades", "Gewinn-Trades", "Zyskowne transakcje", "Прибуткові угоди", "勝ちトレード", "Trades gagnants"],
["Zararlı İşlemler", "Losing Trades", "Verlust-Trades", "Stratne transakcje", "Збиткові угоди", "負けトレード", "Trades perdants"],
["Son Olaylar", "Recent Events", "Letzte Ereignisse", "Ostatnie zdarzenia", "Останні події", "最近のイベント", "Événements récents"],
["son 300 bot olayı", "last 300 bot events", "letzte 300 Bot-Ereignisse", "ostatnie 300 zdarzeń bota", "останні 300 подій бота", "直近300件のボットイベント", "300 derniers événements"],
["Giriş → Çıkış", "Entry → Exit", "Einstieg → Ausstieg", "Wejście → Wyjście", "Вхід → Вихід", "エントリー → 決済", "Entrée → Sortie"],
["İz süren stop başlar", "Trailing stop starts", "Trailing-Stop startet", "Start trailing stop", "Старт трейлінг-стопу", "トレーリング開始", "Début du stop suiveur"],
["İz süren stop (zirve kâr {0})", "Trailing stop (peak profit {0})", "Trailing-Stop (Spitzengewinn {0})", "Trailing stop (szczyt zysku {0})", "Трейлінг-стоп (пік прибутку {0})", "トレーリングストップ (最大利益 {0})", "Stop suiveur (gain max {0})"],
["İz süren stop", "Trailing stop", "Trailing-Stop", "Trailing stop", "Трейлінг-стоп", "トレーリングストップ", "Stop suiveur"],
["İz Süren Kapanış", "Trailing Closes", "Trailing-Schließungen", "Zamknięcia trailing", "Закриття трейлінгом", "トレーリング決済", "Clôtures par stop suiveur"],
["İz Süren · Zirve", "Trailing · Peak", "Trailing · Spitze", "Trailing · Szczyt", "Трейлінг · Пік", "トレーリング · 最大", "Suiveur · Pic"],
["İz Süren", "Trailing", "Trailing", "Trailing", "Трейлінг", "トレーリング", "Suiveur"],
["İz süren:", "Trailing:", "Trailing:", "Trailing:", "Трейлінг:", "トレーリング:", "Suiveur :"],
["zarar durdur", "stop loss", "Stop-Loss", "stop loss", "стоп-лос", "損切り", "stop loss"],
["Zarar durdur", "Stop loss", "Stop-Loss", "Stop loss", "Стоп-лос", "損切り", "Stop loss"],
["anlık fiyat", "live price", "aktueller Kurs", "cena bieżąca", "поточна ціна", "現在値", "prix actuel"],
["İlk Stop", "Initial Stop", "Erster Stop", "Pierwszy stop", "Початковий стоп", "初期ストップ", "Stop initial"],
["İlk stop:", "Initial stop:", "Erster Stop:", "Pierwszy stop:", "Початковий стоп:", "初期ストップ:", "Stop initial :"],
["Kâr Hedefi", "Take Profit", "Gewinnziel", "Take profit", "Тейк-профіт", "利確", "Objectif de gain"],
["LONG koşulları oluştu", "LONG conditions met", "LONG-Bedingungen erfüllt", "Warunki LONG spełnione", "Умови LONG виконано", "LONG条件成立", "Conditions LONG réunies"],
["SHORT koşulları oluştu", "SHORT conditions met", "SHORT-Bedingungen erfüllt", "Warunki SHORT spełnione", "Умови SHORT виконано", "SHORT条件成立", "Conditions SHORT réunies"],
["LONG koşulu", "LONG condition", "LONG-Bedingung", "warunek LONG", "умова LONG", "LONG条件", "condition LONG"],
["SHORT koşulu", "SHORT condition", "SHORT-Bedingung", "warunek SHORT", "умова SHORT", "SHORT条件", "condition SHORT"],
["LONG açık", "LONG open", "LONG offen", "LONG otwarty", "LONG відкрито", "LONG保有中", "LONG ouvert"],
["SHORT açık", "SHORT open", "SHORT offen", "SHORT otwarty", "SHORT відкрито", "SHORT保有中", "SHORT ouvert"],
["Sinyal yok", "No signal", "Kein Signal", "Brak sygnału", "Немає сигналу", "シグナルなし", "Aucun signal"],
["5dk'da en az {0}, {1} üst zaman diliminde {2} ve güçlü sinyal filtresi gerekli", "needs at least {0} on 5m, {2} on {1} higher timeframes and the strong-signal filter", "benötigt mind. {0} auf 5m, {2} auf {1} höheren Zeitrahmen und den Starksignal-Filter", "wymaga min. {0} na 5m, {2} na {1} wyższych interwałach i filtra silnego sygnału", "потрібно щонайменше {0} на 5m, {2} на {1} старших таймфреймах і фільтр сильного сигналу", "5mで{0}以上、上位{1}時間足で{2}、強シグナルフィルターが必要", "il faut au moins {0} en 5m, {2} sur {1} unités supérieures et le filtre de signal fort"],
["{0} şu an 24 saatte en çok hareket eden {1} coin arasında değil, bot taramıyor.", "{0} is not among the {1} coins that moved most in 24h; the bot is not scanning it.", "{0} gehört nicht zu den {1} Coins mit der größten 24h-Bewegung; der Bot scannt ihn nicht.", "{0} nie należy do {1} coinów z największym ruchem w 24h; bot go nie skanuje.", "{0} не входить до {1} монет з найбільшим рухом за 24 год; бот її не сканує.", "{0} は24時間で最も動いた{1}コインに含まれないため、スキャン対象外です。", "{0} ne fait pas partie des {1} coins les plus actifs sur 24h ; le bot ne le scanne pas."],
["Puan", "Score", "Punkte", "Wynik", "Бали", "スコア", "Score"],
["Toplam Anlık:", "Total live:", "Gesamt live:", "Łącznie teraz:", "Разом зараз:", "合計(現在):", "Total en direct :"],
["Açık işlem yok.", "No open trades.", "Keine offenen Trades.", "Brak otwartych pozycji.", "Немає відкритих угод.", "保有ポジションなし。", "Aucun trade ouvert."],
["Açık:", "Open:", "Offen:", "Otwarte:", "Відкрито:", "保有:", "Ouverts :"],
["Açılış (TR)", "Opened (TR)", "Eröffnet (TR)", "Otwarcie (TR)", "Відкриття (TR)", "建玉時刻 (TR)", "Ouverture (TR)"],
["Kapanış (TR)", "Closed (TR)", "Geschlossen (TR)", "Zamknięcie (TR)", "Закриття (TR)", "決済時刻 (TR)", "Clôture (TR)"],
["Anlık PnL ($ / ROE%)", "Live PnL ($ / ROE%)", "Live-PnL ($ / ROE%)", "PnL bieżący ($ / ROE%)", "Поточний PnL ($ / ROE%)", "現在PnL ($ / ROE%)", "PnL en direct ($ / ROE%)"],
["Net PnL ($ / ROE%)", "Net PnL ($ / ROE%)", "Netto-PnL ($ / ROE%)", "PnL netto ($ / ROE%)", "Чистий PnL ($ / ROE%)", "純PnL ($ / ROE%)", "PnL net ($ / ROE%)"],
["Takip Başlar", "Trailing Starts", "Trailing ab", "Start trailingu", "Старт трейлінгу", "トレーリング開始", "Début suivi"],
["Güncel Stop", "Current Stop", "Aktueller Stop", "Bieżący stop", "Поточний стоп", "現在のストップ", "Stop actuel"],
["Zirve ROE", "Peak ROE", "Spitzen-ROE", "Szczyt ROE", "Пік ROE", "最大ROE", "ROE max"],
["Devrede", "Active", "Aktiv", "Aktywny", "Активний", "作動中", "Actif"],
["Bekle", "Waiting", "Warten", "Czeka", "Очікує", "待機", "En attente"],
["Teminat", "Margin", "Margin", "Depozyt", "Маржа", "証拠金", "Marge"],
["Sembol", "Symbol", "Symbol", "Symbol", "Символ", "銘柄", "Symbole"],
["Yön", "Side", "Richtung", "Kierunek", "Напрям", "方向", "Sens"],
["Giriş", "Entry", "Einstieg", "Wejście", "Вхід", "エントリー", "Entrée"],
["Çıkış", "Exit", "Ausstieg", "Wyjście", "Вихід", "決済", "Sortie"],
["Anlık", "Live", "Aktuell", "Bieżąca", "Поточна", "現在値", "Actuel"],
["Açılış", "Opened", "Eröffnet", "Otwarcie", "Відкриття", "建玉時刻", "Ouverture"],
["Kaldıraç:", "Leverage:", "Hebel:", "Dźwignia:", "Плече:", "レバレッジ:", "Levier :"],
["(bakiye {0} × {1})", "(balance {0} × {1})", "(Guthaben {0} × {1})", "(saldo {0} × {1})", "(баланс {0} × {1})", "(残高 {0} × {1})", "(solde {0} × {1})"],
["Maks. işlem:", "Max trades:", "Max. Trades:", "Maks. pozycji:", "Макс. угод:", "最大ポジション数:", "Trades max :"],
["Bugün:", "Today:", "Heute:", "Dziś:", "Сьогодні:", "今日:", "Aujourd'hui :"],
["Simülasyondur; Bitget'te gerçek emirler bu sinyallerden açılır.", "This is a simulation; real orders on Bitget are opened from these signals.", "Dies ist eine Simulation; echte Bitget-Orders werden aus diesen Signalen eröffnet.", "To symulacja; prawdziwe zlecenia na Bitget są otwierane z tych sygnałów.", "Це симуляція; реальні ордери на Bitget відкриваються за цими сигналами.", "これはシミュレーションです。Bitgetの実注文はこれらのシグナルから出されます。", "Ceci est une simulation ; les ordres réels sur Bitget sont ouverts à partir de ces signaux."],
["Her işlem Bitget bakiyesinin %{0}'i (en az $10, en fazla $1000), şu an isolated {1} teminat ({2}) ile açılır, aynı anda en fazla {3} işlem açık olur.", "Each trade uses {0}% of the Bitget balance (min $10, max $1000), currently {1} isolated margin ({2}); at most {3} trades are open at once.", "Jeder Trade nutzt {0} % des Bitget-Guthabens (min. $10, max. $1000), derzeit {1} Isolated-Margin ({2}); höchstens {3} Trades gleichzeitig offen.", "Każda transakcja używa {0}% salda Bitget (min. $10, maks. $1000), obecnie {1} depozytu isolated ({2}); jednocześnie maks. {3} pozycji.", "Кожна угода використовує {0}% балансу Bitget (мін. $10, макс. $1000), зараз {1} ізольованої маржі ({2}); одночасно не більше {3} угод.", "各取引はBitget残高の{0}%(最低$10、最高$1000)、現在は分離証拠金{1}({2})で建てられ、同時保有は最大{3}件です。", "Chaque trade utilise {0} % du solde Bitget (min. 10 $, max. 1000 $), actuellement {1} de marge isolée ({2}) ; au plus {3} trades ouverts à la fois."],
["Her işlem isolated {0} teminat ({1}) ile açılır, aynı anda en fazla {2} işlem açık olur.", "Each trade opens with {0} isolated margin ({1}); at most {2} trades are open at once.", "Jeder Trade wird mit {0} Isolated-Margin ({1}) eröffnet; höchstens {2} Trades gleichzeitig offen.", "Każda transakcja otwierana z depozytem isolated {0} ({1}); jednocześnie maks. {2} pozycji.", "Кожна угода відкривається з ізольованою маржею {0} ({1}); одночасно не більше {2} угод.", "各取引は分離証拠金{0}({1})で建てられ、同時保有は最大{2}件です。", "Chaque trade s'ouvre avec {0} de marge isolée ({1}) ; au plus {2} trades ouverts à la fois."],
["Sabit kâr hedefi yoktur: ilk stop -%{0} ROE'de tetiklenir (Bitget'te kaymayla en fazla yaklaşık -%15); kâr +%{1} ROE'ye ulaşınca kademeli iz süren stop devreye girer: en yüksek kârın %{2} ROE gerisinden başlar, kâr her %2 arttıkça mesafe {3} puan daralır (en az %{4}).", "There is no fixed take profit: the initial stop triggers at -{0}% ROE (about -15% max with slippage on Bitget); at +{1}% ROE a graduated trailing stop starts {2}% ROE behind the peak profit and tightens by {3} points for every +2% (min {4}%).", "Kein festes Gewinnziel: Der erste Stop greift bei -{0} % ROE (mit Slippage auf Bitget max. ca. -15 %); ab +{1} % ROE startet ein gestaffelter Trailing-Stop {2} % ROE hinter dem Spitzengewinn und rückt je +2 % um {3} Punkte nach (min. {4} %).", "Brak stałego take profit: pierwszy stop przy -{0}% ROE (z poślizgiem na Bitget maks. ok. -15%); przy +{1}% ROE startuje stopniowy trailing stop {2}% ROE za szczytem zysku i zacieśnia się o {3} pkt co +2% (min. {4}%).", "Фіксованого тейк-профіту немає: початковий стоп спрацьовує при -{0}% ROE (з прослизанням на Bitget до ~-15%); при +{1}% ROE вмикається поступовий трейлінг-стоп на {2}% ROE від піку і звужується на {3} п. за кожні +2% (мін. {4}%).", "固定の利確はありません。初期ストップはROE -{0}%(Bitgetのスリッページで最大約-15%)。ROE +{1}%で段階的トレーリングが最大利益の{2}% ROE後方から始まり、+2%ごとに{3}ポイント縮まります(最小{4}%)。", "Pas d'objectif de gain fixe : le stop initial se déclenche à -{0} % ROE (env. -15 % max avec le slippage sur Bitget) ; à +{1} % ROE un stop suiveur progressif démarre {2} % ROE sous le gain max et se resserre de {3} points tous les +2 % (min. {4} %)."],
["Kâr/zarar yüzdeleri kaldıraçlı (ROE); işlem ücreti ve fonlama dahil değildir.", "Profit/loss percentages are leveraged (ROE); fees and funding are not included.", "Gewinn-/Verlustprozente sind gehebelt (ROE); Gebühren und Funding nicht enthalten.", "Procenty zysku/straty są z dźwignią (ROE); bez opłat i fundingu.", "Відсотки прибутку/збитку з плечем (ROE); комісії та фандинг не враховано.", "損益率はレバレッジ込み(ROE)で、手数料と資金調達料は含みません。", "Les pourcentages sont avec levier (ROE) ; frais et funding non inclus."],
["Sadece kripto USDT-M işlemleri gösterilir.", "Only crypto USDT-M trades are shown.", "Nur Krypto-USDT-M-Trades werden angezeigt.", "Pokazywane są tylko transakcje krypto USDT-M.", "Показано лише крипто-угоди USDT-M.", "暗号資産のUSDT-M取引のみ表示します。", "Seuls les trades crypto USDT-M sont affichés."],
["Yatırım tavsiyesi değildir.", "Not investment advice.", "Keine Anlageberatung.", "To nie jest porada inwestycyjna.", "Не є інвестиційною порадою.", "投資助言ではありません。", "Ceci n'est pas un conseil en investissement."],
["Net Kazanç ({0} teminat)", "Net Profit ({0} margin)", "Nettogewinn ({0} Margin)", "Zysk netto (depozyt {0})", "Чистий прибуток (маржа {0})", "純利益 (証拠金{0})", "Gain net (marge {0})"],
["Ücret dahil · ödenen ücret:", "Fees included · fees paid:", "Inkl. Gebühren · gezahlt:", "Z opłatami · zapłacone opłaty:", "З комісіями · сплачено:", "手数料込み · 支払手数料:", "Frais inclus · frais payés :"],
["Toplam İşlem", "Total Trades", "Trades gesamt", "Łącznie transakcji", "Усього угод", "総取引数", "Total des trades"],
["{0} tarihinden beri · son 7G:", "since {0} · last 7D:", "seit {0} · letzte 7T:", "od {0} · ostatnie 7D:", "з {0} · останні 7Д:", "{0}以降 · 直近7日:", "depuis le {0} · 7 derniers J :"],
["Kazanma Oranı", "Win Rate", "Trefferquote", "Skuteczność", "Відсоток виграшів", "勝率", "Taux de réussite"],
["Kâr Faktörü (PF)", "Profit Factor (PF)", "Profit-Faktor (PF)", "Współczynnik zysku (PF)", "Профіт-фактор (PF)", "プロフィットファクター (PF)", "Facteur de profit (PF)"],
["ücret dahil", "fees included", "inkl. Gebühren", "z opłatami", "з комісіями", "手数料込み", "frais inclus"],
["· 1'in üstü kârlı, altı zararlı", "· above 1 = profitable, below = losing", "· über 1 = profitabel, darunter = Verlust", "· powyżej 1 zysk, poniżej strata", "· вище 1 прибуток, нижче збиток", "· 1超は利益、1未満は損失", "· > 1 rentable, < 1 perdant"],
["1'in üstü kârlı", "above 1 = profitable", "über 1 = profitabel", "powyżej 1 = zysk", "вище 1 = прибуток", "1超は利益", "> 1 = rentable"],
["Maks. Düşüş (DD)", "Max Drawdown (DD)", "Max. Drawdown (DD)", "Maks. obsunięcie (DD)", "Макс. просідання (DD)", "最大ドローダウン (DD)", "Drawdown max (DD)"],
["Zirve kazanç:", "Peak profit:", "Spitzengewinn:", "Szczyt zysku:", "Пік прибутку:", "最大利益:", "Gain max :"],
["Ort. Kâr / Zarar", "Avg. Win / Loss", "Ø Gewinn / Verlust", "Śr. zysk / strata", "Сер. прибуток / збиток", "平均 利益 / 損失", "Gain / perte moy."],
["Beklenti:", "Expectancy:", "Erwartung:", "Wartość oczekiwana:", "Очікування:", "期待値:", "Espérance :"],
["/işlem", "/trade", "/Trade", "/transakcja", "/угода", "/取引", "/trade"],
["kazanma", "win rate", "Treffer", "skuteczność", "виграшів", "勝率", "réussite"],
["{0} Kilitli", "{0} Locked", "{0} gesichert", "{0} zablokowanych", "{0} зафіксовано", "{0}件確定", "{0} verrouillés"],
["stopla:", "by stop:", "per Stop:", "stopem:", "стопом:", "ストップ:", "par stop :"],
["Toplam", "Total", "Gesamt", "Łącznie", "Разом", "合計", "Total"],
["toplam", "total", "gesamt", "łącznie", "разом", "合計", "total"],
["Dönem Net Kâr ({0})", "Period Net Profit ({0})", "Nettogewinn Zeitraum ({0})", "Zysk netto okresu ({0})", "Чистий прибуток за період ({0})", "期間純利益 ({0})", "Gain net période ({0})"],
["Ort. Günlük Kazanç", "Avg. Daily Profit", "Ø Tagesgewinn", "Śr. zysk dzienny", "Сер. денний прибуток", "平均日次利益", "Gain quotidien moy."],
["/gün", "/day", "/Tag", "/dzień", "/день", "/日", "/jour"],
["Kârlı / Zararlı Gün", "Winning / Losing Days", "Gewinn- / Verlusttage", "Dni zyskowne / stratne", "Прибуткові / збиткові дні", "勝ち日 / 負け日", "Jours gagnants / perdants"],
["En İyi / En Kötü Gün", "Best / Worst Day", "Bester / Schlechtester Tag", "Najlepszy / najgorszy dzień", "Найкращий / найгірший день", "最高 / 最低の日", "Meilleur / pire jour"],
["Bu aralıkta kapanan işlem yok.", "No closed trades in this range.", "Keine geschlossenen Trades in diesem Zeitraum.", "Brak zamkniętych transakcji w tym okresie.", "Немає закритих угод у цьому діапазоні.", "この期間の決済取引はありません。", "Aucun trade clôturé sur cette période."],
["ⓘ {0} günlük {1} kapanan işlem üzerinden hesaplandı (TR günü, {2} teminat). Detay için grafikte bir güne dokun veya üzerine gel.", "ⓘ Calculated from {1} closed trades over {0} days (TR day, {2} margin). Tap or hover a day on the chart for details.", "ⓘ Berechnet aus {1} geschlossenen Trades an {0} Tagen (TR-Tag, {2} Margin). Für Details einen Tag im Chart antippen.", "ⓘ Obliczono z {1} zamkniętych transakcji w {0} dniach (dzień TR, depozyt {2}). Dotknij dnia na wykresie, aby zobaczyć szczegóły.", "ⓘ Розраховано за {1} закритими угодами за {0} днів (день TR, маржа {2}). Торкніться дня на графіку для деталей.", "ⓘ {0}日間・{1}件の決済取引から計算 (TR日、証拠金{2})。詳細はチャートの日をタップ。", "ⓘ Calculé sur {1} trades clôturés en {0} jours (jour TR, marge {2}). Touchez un jour du graphique pour le détail."],
["Ort:", "Avg:", "Ø:", "Śr.:", "Сер.:", "平均:", "Moy. :"],
["Başlangıç:", "Start:", "Start:", "Start:", "Початок:", "開始:", "Départ :"],
["Kümülatif:", "Cumulative:", "Kumuliert:", "Skumulowane:", "Кумулятивно:", "累積:", "Cumulé :"],
["Kümülatif", "Cumulative", "Kumuliert", "Skumulowane", "Кумулятивно", "累積", "Cumulé"],
["Gün:", "Day:", "Tag:", "Dzień:", "День:", "日:", "Jour :"],
["{0} coin · 5dk mum kapanışı · sinyal:", "{0} coins · 5m candle close · signals:", "{0} Coins · 5m-Kerzenschluss · Signale:", "{0} coinów · zamknięcie świecy 5m · sygnały:", "{0} монет · закриття свічки 5m · сигнали:", "{0}コイン · 5m足確定 · シグナル:", "{0} coins · clôture bougie 5m · signaux :"],
["Durum (L|S)", "Status (L|S)", "Status (L|S)", "Stan (L|S)", "Стан (L|S)", "状態 (L|S)", "État (L|S)"],
["Fiyat Değişimi", "Price Change", "Kursänderung", "Zmiana ceny", "Зміна ціни", "価格変動", "Variation du prix"],
["Fiyat", "Price", "Kurs", "Cena", "Ціна", "価格", "Prix"],
["Skor", "Score", "Score", "Wynik", "Рахунок", "スコア", "Score"],
["Özet", "Summary", "Übersicht", "Podsumowanie", "Підсумок", "概要", "Résumé"],
["Sinyal", "Signal", "Signal", "Sygnał", "Сигнал", "シグナル", "Signal"],
["AÇIK", "OPEN", "OFFEN", "OTWARTY", "ВІДКРИТО", "保有中", "OUVERT"],
["{0} sembol (kâra göre sıralı)", "{0} symbols (sorted by profit)", "{0} Symbole (nach Gewinn sortiert)", "{0} symboli (wg zysku)", "{0} символів (за прибутком)", "{0}銘柄 (利益順)", "{0} symboles (triés par gain)"],
["Net PnL ($)", "Net PnL ($)", "Netto-PnL ($)", "PnL netto ($)", "Чистий PnL ($)", "純PnL ($)", "PnL net ($)"],
["Sebep", "Reason", "Grund", "Powód", "Причина", "理由", "Raison"],
["Henüz işlem yok.", "No trades yet.", "Noch keine Trades.", "Brak transakcji.", "Угод ще немає.", "まだ取引はありません。", "Aucun trade pour l'instant."],
["Henüz olay yok.", "No events yet.", "Noch keine Ereignisse.", "Brak zdarzeń.", "Подій ще немає.", "まだイベントはありません。", "Aucun événement pour l'instant."],
["Henüz kapanan işlem yok.", "No closed trades yet.", "Noch keine geschlossenen Trades.", "Brak zamkniętych transakcji.", "Закритих угод ще немає.", "まだ決済取引はありません。", "Aucun trade clôturé pour l'instant."],
["[SİNYAL]", "[SIGNAL]", "[SIGNAL]", "[SYGNAŁ]", "[СИГНАЛ]", "[シグナル]", "[SIGNAL]"],
["[KAPAT]", "[CLOSE]", "[SCHLIESSEN]", "[ZAMKNIJ]", "[ЗАКРИТТЯ]", "[決済]", "[CLÔTURE]"],
["AÇ", "OPEN", "ERÖFFNEN", "OTWÓRZ", "ВІДКРИТИ", "建玉", "OUVRIR"],
["{0} tarihinden bu yana {1} kapanan işlem", "{1} closed trades since {0}", "{1} geschlossene Trades seit {0}", "{1} zamkniętych transakcji od {0}", "{1} закритих угод з {0}", "{0}以降の決済取引 {1}件", "{1} trades clôturés depuis le {0}"],
["tüm işlemler", "all trades", "alle Trades", "wszystkie transakcje", "усі угоди", "全取引", "tous les trades"],
["işlem ücreti dahil net ({0} giriş + çıkış), toplam ücret", "net incl. fees ({0} entry + exit), total fees", "netto inkl. Gebühren ({0} Ein- + Ausstieg), Gebühren gesamt", "netto z opłatami ({0} wejście + wyjście), łączne opłaty", "чисто з комісіями ({0} вхід + вихід), усього комісій", "手数料込み純額 ({0} エントリー+決済)、手数料合計", "net frais inclus ({0} entrée + sortie), frais totaux"],
["hafta pazartesi–pazar (TR saati)", "week Monday–Sunday (TR time)", "Woche Montag–Sonntag (TR-Zeit)", "tydzień poniedziałek–niedziela (czas TR)", "тиждень понеділок–неділя (час TR)", "週は月曜〜日曜 (TR時間)", "semaine lundi–dimanche (heure TR)"],
["({0} kârlı)", "({0} winners)", "({0} Gewinner)", "({0} zyskownych)", "({0} прибуткових)", "(勝ち{0}件)", "({0} gagnants)"],
["({0} zararlı)", "({0} losers)", "({0} Verlierer)", "({0} stratnych)", "({0} збиткових)", "(負け{0}件)", "({0} perdants)"],
["Profit factor (kâr ÷ zarar):", "Profit factor (profit ÷ loss):", "Profit-Faktor (Gewinn ÷ Verlust):", "Współczynnik zysku (zysk ÷ strata):", "Профіт-фактор (прибуток ÷ збиток):", "プロフィットファクター (利益 ÷ 損失):", "Facteur de profit (gains ÷ pertes) :"],
["{0} işlem", "{0} trades", "{0} Trades", "{0} transakcji", "{0} угод", "{0}件", "{0} trades"],
["Kâr/Zarar", "P/L", "G/V", "Zysk/Strata", "Прибуток/Збиток", "損益", "Gain/Perte"],
["Kapanış", "Closed", "Geschlossen", "Zamknięcie", "Закриття", "決済", "Clôture"],
["ücret", "fee", "Gebühr", "opłata", "комісія", "手数料", "frais"],
["İşlem yok.", "No trades.", "Keine Trades.", "Brak transakcji.", "Немає угод.", "取引なし。", "Aucun trade."],
["BU HAFTA", "THIS WEEK", "DIESE WOCHE", "TEN TYDZIEŃ", "ЦЕЙ ТИЖДЕНЬ", "今週", "CETTE SEMAINE"],
["Hafta", "Week", "Woche", "Tydzień", "Тиждень", "週", "Semaine"],
["İşlem", "Trades", "Trades", "Transakcje", "Угоди", "取引", "Trades"],
["Kârlı", "Winners", "Gewinner", "Zyskowne", "Прибуткові", "勝ち", "Gagnants"],
["Zararlı", "Losers", "Verlierer", "Stratne", "Збиткові", "負け", "Perdants"],
["Kâr", "Profit", "Gewinn", "Zysk", "Прибуток", "利益", "Gain"],
["Zarar", "Loss", "Verlust", "Strata", "Збиток", "損失", "Perte"],
["YENİ LONG", "NEW LONG", "NEUER LONG", "NOWY LONG", "НОВИЙ LONG", "新規LONG", "NOUVEAU LONG"],
["YENİ SHORT", "NEW SHORT", "NEUER SHORT", "NOWY SHORT", "НОВИЙ SHORT", "新規SHORT", "NOUVEAU SHORT"],
["Bitget canlı verisi alınamadı:", "Could not load Bitget live data:", "Bitget-Live-Daten nicht verfügbar:", "Nie udało się pobrać danych Bitget:", "Не вдалося отримати дані Bitget:", "Bitgetのライブデータを取得できません:", "Données Bitget indisponibles :"],
["Bot verisi alınamadı:", "Could not load bot data:", "Bot-Daten nicht verfügbar:", "Nie udało się pobrać danych bota:", "Не вдалося отримати дані бота:", "ボットデータを取得できません:", "Données du bot indisponibles :"],
["için mum verisi yok", "has no candle data", "keine Kerzendaten", "brak danych świec", "немає даних свічок", "のローソク足データなし", "pas de données de bougies"],
["5dk", "5m", "5m", "5m", "5m", "5m", "5m"], ["15dk", "15m", "15m", "15m", "15m", "15m", "15m"], ["30dk", "30m", "30m", "30m", "30m", "30m", "30m"],
["45dk", "45m", "45m", "45m", "45m", "45m", "45m"], ["1s", "1h", "1h", "1h", "1h", "1h", "1h"], ["4s", "4h", "4h", "4h", "4h", "4h", "4h"],
["Net:", "Net:", "Netto:", "Netto:", "Нетто:", "純益:", "Net :"],
["coin", "coins", "Coins", "coinów", "монет", "コイン", "coins"],
  ];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const L = /[\p{L}\p{N}]/u;
  const RULES = D.map(row => {
    const k = row[0];
    let src = esc(k).replace(/\\\{d(\d)\\\}/g, "(\\d+)").replace(/\\\{(\d)\\\}/g, "(\\S+)");
    const order = [...k.matchAll(/\{d?(\d)\}/g)].map(m => +m[1]);
    if (L.test(k[0])) src = "(?<![\\p{L}\\p{N}])" + src;
    if (L.test(k[k.length - 1])) src += "(?![\\p{L}\\p{N}])";
    return { re: new RegExp(src, "gu"), row, order, len: k.length };
  }).sort((a, b) => b.len - a.len);
  const IDX = Object.fromEntries(LANGS.map(([c], i) => [c, i]));
  let lang = localStorage.getItem("lang") || "tr";
  if (!(lang in IDX)) lang = "tr";

  function t(text) {
    if (lang === "tr" || !text || !text.trim()) return text;
    const li = IDX[lang], store = [];
    for (const r of RULES) {
      r.re.lastIndex = 0;
      text = text.replace(r.re, (...m) => {
        const out = r.row[li].replace(/\{(\d)\}/g, (_, n) => t(m[1 + r.order.indexOf(+n)] ?? ""));
        store.push(out);
        return "\uE000" + (store.length - 1) + "\uE001";
      });
    }
    for (let i = 0; i < 5 && text.includes("\uE000"); i++) text = text.replace(/\uE000(\d+)\uE001/g, (_, n) => store[+n]);
    return text;
  }

  const orig = new WeakMap(), done = new WeakMap(), ATTRS = ["title", "placeholder"];
  function doText(n) {
    if (done.get(n) !== n.data) orig.set(n, n.data);
    const out = t(orig.get(n));
    done.set(n, out);
    if (n.data !== out) n.data = out;
  }
  function doAttr(el, a) {
    const key = "i18n_" + a, cur = el.getAttribute(a);
    if (cur === null) return;
    if (el[key + "_out"] !== cur) el[key] = cur;
    const out = t(el[key]);
    el[key + "_out"] = out;
    if (cur !== out) el.setAttribute(a, out);
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || root.tagName === "SCRIPT" || root.tagName === "STYLE" || root.id === "lang") return;
    for (const a of ATTRS) if (root.hasAttribute(a)) doAttr(root, a);
    for (const c of root.childNodes) walk(c);
  }
  let busy = false;
  const obs = new MutationObserver(ms => {
    if (busy) return;
    busy = true;
    for (const m of ms) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttr(m.target, m.attributeName);
      else m.addedNodes.forEach(walk);
    }
    obs.takeRecords();
    busy = false;
  });
  let titleTr = document.title;
  function apply() {
    busy = true;
    document.documentElement.lang = lang;
    document.title = t(titleTr);
    walk(document.body);
    obs.takeRecords();
    busy = false;
  }
  function set(code) {
    lang = code in IDX ? code : "tr";
    localStorage.setItem("lang", lang);
    try { if (window.OkiraApp) window.OkiraApp.setLang(lang); } catch (e) { /* uygulama dışı */ }
    apply();
    window.dispatchEvent(new Event("langchange"));
  }
  function mount(parent) {
    const s = document.createElement("select");
    s.id = "lang"; s.className = "toggle-btn"; s.setAttribute("aria-label", "Language");
    s.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join("");
    s.value = lang;
    s.onchange = () => set(s.value);
    parent.prepend(s);
  }
  function init(parent) {
    if (parent) mount(parent);
    try { if (window.OkiraApp) window.OkiraApp.setLang(lang); } catch (e) { /* uygulama dışı */ }
    apply();
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  return { t, init, set, get lang() { return lang; } };
})();
