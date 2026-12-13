//+------------------------------------------------------------------+
//| OkiraForex.mq5 - Sade Forex al-sat botu (MT5 Expert Advisor)      |
//| Yön: EMA 50/200 | Giriş: RSI 14 | SL/TP: ATR 14                   |
//| Kâr kilidi: 70 USD'de 50 USD kilitlenir, 100 USD'de tamamen durur |
//+------------------------------------------------------------------+
#property copyright "OkiRa"
#property version   "1.20"

#include <Trade\Trade.mqh>

//==================== AYARLAR (tek yer) ============================
input string          InpSymbols     = "XAUUSD";   // Semboller: virgüllü liste | * = Piyasa Gözlemi | FOREX = kurumdaki tüm döviz+metal
input string          InpSuffix      = "";        // Kurum sembol eki (ör. .m, -pro). Yoksa boş
input ENUM_TIMEFRAMES InpTF          = PERIOD_H1; // Zaman dilimi
input double          InpLots        = 0.01;      // Lot (her işlem)
input int             InpEmaFast     = 50;        // Hızlı EMA
input int             InpEmaSlow     = 200;       // Yavaş EMA
input int             InpRsiPeriod   = 14;        // RSI periyodu
input double          InpRsiBuy      = 40;        // AL: yükseliş trendinde RSI bu seviyeyi yukarı keserse
input double          InpRsiSell     = 60;        // SAT: düşüş trendinde RSI bu seviyeyi aşağı keserse
input int             InpAtrPeriod   = 14;        // ATR periyodu
input double          InpSlAtr       = 1.0;       // Zarar durdur = ATR x bu
input double          InpTpAtr       = 2.0;       // Kâr al = ATR x bu
input int             InpMaxOpen     = 1;         // Aynı anda en fazla kaç işlem (tüm semboller toplamı). 1 = açık işlem kapanmadan yenisi açılmaz
input double          InpLockProfit  = 10;        // Korunan kâr (USD): koruma başlayınca günlük kâr bunun altına düşmez
input double          InpProtectAt   = 10;        // Koruma başlangıcı (USD): günlük kâr buna ulaşınca InpLockProfit kilitlenir, işlemler devam eder
input double          InpDailyTarget = 20;        // Günlük hedef (USD): ulaşınca tüm işlemler kapanır, sistem tamamen durur (BAŞLAT bekler)
input bool            InpWeekendClose      = true; // Hafta kapanışı: Cuma son seans bitmeden tüm işlemleri kapat, hafta sonuna işlem taşıma
input int             InpWeekendCloseMin   = 30;   // Cuma kapanışından kaç dakika önce açık işlemler kapatılsın
input int             InpWeekendNoEntryMin = 180;  // Cuma kapanışından kaç dakika önce yeni işlem açılmasın
input ulong           InpMagic       = 590100;    // Magic number (diğer EA/elle işlemlerden ayırır)
input int             InpSlippage    = 30;        // İzin verilen kayma (point)
//===================================================================

CTrade   trade;
string   syms[];
int      hFast[], hSlow[], hRsi[], hAtr[];
datetime lastBar[];
string   gvLock, gvStart, gvLockStart, gvCloseAll, gvFloor, gvFloorStart;
double   gClosed = 0, gTotal = 0;
int      gOpen = 0;
string   gLastMsg = "";
long     gFailMsc = -1;   // son başarısız denemedeki tick zamanı: piyasa kapalıyken her saniye tekrar denemesin

bool NewTickSinceFail(string s) { return SymbolInfoInteger(s, SYMBOL_TIME_MSC) != gFailMsc; }
void MarkFail(string s)         { gFailMsc = SymbolInfoInteger(s, SYMBOL_TIME_MSC); }
const string BTN = "OkiraForexBtn";
const string PNL = "OkiraForexP_";
#define FLOOR_BUFFER (InpLockProfit * 0.02)   // kilit seviyesinin bu kadar USD üstünde koru (kayma/komisyon payı)
const double MIN_SL_ATR   = 0.5;   // kilit aktifken SL bundan (ATR x) daha yakın olacaksa işlem açılmaz

//--- kilit durumu: 0 = çalışıyor, 1 = günlük hedef ile durdu, 2 = elle durduruldu, 3 = korunan kâra geriledi (yeni günde kendisi devam eder)
int      LockState()          { return GlobalVariableCheck(gvLock) ? (int)GlobalVariableGet(gvLock) : 0; }
bool     FloorOn()            { return GlobalVariableCheck(gvFloor) && GlobalVariableCheck(gvFloorStart); }
datetime DayStart()           { return StringToTime(TimeToString(TimeTradeServer(), TIME_DATE)); }
datetime PeriodStart()
{
   if((LockState() == 1 || LockState() == 3) && GlobalVariableCheck(gvLockStart)) return (datetime)GlobalVariableGet(gvLockStart);
   if(FloorOn()) return (datetime)GlobalVariableGet(gvFloorStart);   // kilit aktifken gün dönse de aynı dönem sürer
   datetime s = GlobalVariableCheck(gvStart) ? (datetime)GlobalVariableGet(gvStart) : 0;
   datetime d = DayStart();
   return s > d ? s : d;
}

//--- sembol listesi
void AddSymbol(string s)
{
   StringTrimLeft(s); StringTrimRight(s);
   if(s == "") return;
   for(int i = 0; i < ArraySize(syms); i++) if(syms[i] == s) return;
   if(!SymbolSelect(s, true)) { PrintFormat("Sembol bulunamadı: %s", s); return; }
   int n = ArraySize(syms);
   ArrayResize(syms, n + 1);
   syms[n] = s;
}

bool IsForexOrMetal(string s)
{
   ENUM_SYMBOL_CALC_MODE m = (ENUM_SYMBOL_CALC_MODE)SymbolInfoInteger(s, SYMBOL_TRADE_CALC_MODE);
   if(m == SYMBOL_CALC_MODE_FOREX || m == SYMBOL_CALC_MODE_FOREX_NO_LEVERAGE) return true;
   string p = s; StringToUpper(p);
   return StringFind(p, "XAU") == 0 || StringFind(p, "XAG") == 0 || StringFind(p, "XPT") == 0 || StringFind(p, "XPD") == 0;
}

void BuildSymbols()
{
   ArrayResize(syms, 0);
   string list = InpSymbols; StringTrimLeft(list); StringTrimRight(list);
   string up = list; StringToUpper(up);
   if(list == "")                 AddSymbol(_Symbol);
   else if(list == "*")           { for(int i = 0; i < SymbolsTotal(true); i++)  AddSymbol(SymbolName(i, true)); }
   else if(up == "FOREX")         { for(int i = 0; i < SymbolsTotal(false); i++) { string s = SymbolName(i, false); if(IsForexOrMetal(s)) AddSymbol(s); } }
   else
   {
      string parts[];
      int n = StringSplit(list, ',', parts);
      for(int i = 0; i < n; i++) { StringTrimLeft(parts[i]); StringTrimRight(parts[i]); if(parts[i] != "") AddSymbol(parts[i] + InpSuffix); }
   }
}

//--- günlük kâr: kapanan işlemler + açık işlemlerin anlık kâr/zararı (sadece bu EA)
double ClosedProfit(datetime from)
{
   double sum = 0;
   if(!HistorySelect(from, TimeTradeServer() + 86400)) return 0;
   for(int i = HistoryDealsTotal() - 1; i >= 0; i--)
   {
      ulong d = HistoryDealGetTicket(i);
      if(HistoryDealGetInteger(d, DEAL_MAGIC) != (long)InpMagic) continue;
      if((datetime)HistoryDealGetInteger(d, DEAL_TIME) < from) continue;
      sum += HistoryDealGetDouble(d, DEAL_PROFIT) + HistoryDealGetDouble(d, DEAL_SWAP)
           + HistoryDealGetDouble(d, DEAL_COMMISSION) + HistoryDealGetDouble(d, DEAL_FEE);
   }
   return sum;
}

double OpenProfit(int &count)
{
   double sum = 0; count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != (long)InpMagic) continue;
      sum += PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
      count++;
   }
   return sum;
}

int WeekEndSec(string s)   // Cuma son işlem seansının bitişi (gün başından saniye)
{
   datetime from, to;
   int end = 0;
   for(uint k = 0; SymbolInfoSessionTrade(s, FRIDAY, k, from, to); k++) end = MathMax(end, (int)MathMin((long)to, 86400));
   return end > 0 ? end : 86400;
}

bool NearWeekClose(string s, int minutes)
{
   if(!InpWeekendClose) return false;
   MqlDateTime t;
   TimeToStruct(TimeTradeServer(), t);
   return t.day_of_week == FRIDAY && t.hour * 3600 + t.min * 60 + t.sec >= WeekEndSec(s) - minutes * 60;
}

void WeekendClose()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != (long)InpMagic) continue;
      string ps = PositionGetString(POSITION_SYMBOL);
      if(!NearWeekClose(ps, InpWeekendCloseMin) || !NewTickSinceFail(ps)) continue;
      trade.SetTypeFillingBySymbol(ps);
      if(trade.PositionClose(t)) Notify(StringFormat("%s hafta kapanışı: işlem #%I64u kapatıldı, hafta sonuna açık işlem kalmadı", ps, t));
      else { MarkFail(ps); PrintFormat("Hafta kapanışı: #%I64u kapatılamadı: %s", t, trade.ResultRetcodeDescription()); }
   }
}

void CloseAll(string why)
{
   bool tried = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != (long)InpMagic) continue;
      string ps = PositionGetString(POSITION_SYMBOL);
      if(!NewTickSinceFail(ps)) continue;
      tried = true;
      trade.SetTypeFillingBySymbol(ps);
      if(!trade.PositionClose(t)) { MarkFail(ps); PrintFormat("Kapatılamadı #%I64u: %s", t, trade.ResultRetcodeDescription()); }
   }
   if(tried) Print("Tüm işlemler kapatıldı: ", why);
}

bool HasPosition(string s)
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == (long)InpMagic && PositionGetString(POSITION_SYMBOL) == s) return true;
   }
   return false;
}

int CountOpen()
{
   int n = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == (long)InpMagic) n++;
   }
   for(int i = OrdersTotal() - 1; i >= 0; i--)   // gönderilmiş ama henüz dolmamış emirler de sayılır
   {
      ulong o = OrderGetTicket(i);
      if(o != 0 && OrderGetInteger(ORDER_MAGIC) == (long)InpMagic) n++;
   }
   return n;
}

//--- kilit / manuel açılış
void Lock(int state, string why)
{
   if(state == 1 || state == 3) GlobalVariableSet(gvLockStart, (double)PeriodStart());
   GlobalVariableSet(gvLock, state);
   Notify("OkiraForex DURDU: " + why + (state == 3 ? ". Yeni günde kendiliğinden devam eder." : ". Tekrar açmak için grafikteki BAŞLAT düğmesine basın."));
   UpdateButton();
}

void Notify(string msg)
{
   gLastMsg = TimeToString(TimeTradeServer(), TIME_MINUTES) + " " + msg;
   Print(msg);
   SendNotification(msg);
}

void Unlock(string how = "elle tekrar BAŞLATILDI")
{
   GlobalVariableSet(gvLock, 0);
   GlobalVariableSet(gvStart, (double)TimeTradeServer());   // kâr sayacı bu andan itibaren sıfırdan başlar
   GlobalVariableDel(gvLockStart);
   GlobalVariableDel(gvCloseAll);
   GlobalVariableDel(gvFloor);
   GlobalVariableDel(gvFloorStart);
   gLastMsg = TimeToString(TimeTradeServer(), TIME_MINUTES) + " " + how;
   Print("OkiraForex " + how + ".");
   UpdateButton();
}

void UpdateButton()
{
   bool on = LockState() == 0;
   if(ObjectFind(0, BTN) < 0)
   {
      ObjectCreate(0, BTN, OBJ_BUTTON, 0, 0, 0);
      ObjectSetInteger(0, BTN, OBJPROP_CORNER, CORNER_RIGHT_UPPER);
      ObjectSetInteger(0, BTN, OBJPROP_XDISTANCE, 170);
      ObjectSetInteger(0, BTN, OBJPROP_YDISTANCE, 30);
      ObjectSetInteger(0, BTN, OBJPROP_XSIZE, 160);
      ObjectSetInteger(0, BTN, OBJPROP_YSIZE, 36);
      ObjectSetInteger(0, BTN, OBJPROP_COLOR, clrWhite);
      ObjectSetInteger(0, BTN, OBJPROP_FONTSIZE, 11);
   }
   ObjectSetString(0, BTN, OBJPROP_TEXT, on ? "DURDUR" : "BAŞLAT");
   ObjectSetInteger(0, BTN, OBJPROP_BGCOLOR, on ? clrFireBrick : clrSeaGreen);
   ObjectSetInteger(0, BTN, OBJPROP_STATE, false);
   ChartRedraw();
}

void OnChartEvent(const int id, const long &lparam, const double &dparam, const string &sparam)
{
   if(id != CHARTEVENT_OBJECT_CLICK || sparam != BTN) return;
   if(LockState() == 0)
   {
      if(MessageBox("Sistem durdurulsun mu? (açık işlemler kapanmaz)", "OkiraForex", MB_YESNO | MB_ICONQUESTION) == IDYES)
         Lock(2, "elle durduruldu");
   }
   else if(MessageBox("Sistem tekrar başlatılsın mı? Günlük kâr sayacı sıfırdan başlar.", "OkiraForex", MB_YESNO | MB_ICONQUESTION) == IDYES)
      Unlock();
   UpdateButton();
}

//--- kâr kilidi (50) ve günlük hedef (100)
void Totals()
{
   int n = 0;
   double open = OpenProfit(n);
   gClosed = ClosedProfit(PeriodStart());
   gTotal = gClosed + open;
   gOpen = n;
}

void CheckDailyLock()
{
   Totals();
   if(gOpen == 0 && GlobalVariableCheck(gvLockStart) && DayStart() > (datetime)GlobalVariableGet(gvLockStart)
      && (LockState() == 3 || (LockState() == 1 && (MQLInfoInteger(MQL_TESTER) || TerminalInfoInteger(TERMINAL_VPS)))))
   {   // korunan kâra gerileme: ertesi gün devam. Test aracında ve MQL5 VPS'te (düğmeye basılamaz) günlük hedeften sonra da her gün BAŞLAT'a basılmış sayılır
      Unlock(LockState() == 3 ? "yeni gün: kendiliğinden devam ediyor" : (MQLInfoInteger(MQL_TESTER) ? "test aracı: yeni gün, BAŞLAT'a basılmış sayıldı" : "VPS: yeni gün, BAŞLAT'a basılmış sayıldı"));
      Totals();
   }
   if(LockState() == 0)
   {
      if(!FloorOn() && gTotal >= InpProtectAt)
      {
         GlobalVariableSet(gvFloorStart, (double)PeriodStart());
         GlobalVariableSet(gvFloor, 1);
         Notify(StringFormat("Kâr %.2f USD: %.0f USD kâr kilitlendi, işlemler devam ediyor (hedef %.0f USD)", gTotal, InpLockProfit, InpDailyTarget));
      }
      if(FloorOn())
      {
         if(gTotal >= InpDailyTarget)
         {
            GlobalVariableSet(gvCloseAll, 1);
            Lock(1, StringFormat("günlük hedef %.0f USD'ye ulaşıldı (%.2f USD)", InpDailyTarget, gTotal));
         }
         else if(gTotal < InpLockProfit)
         {
            GlobalVariableSet(gvCloseAll, 1);
            Lock(3, StringFormat("kâr kilit seviyesine (%.0f USD) geriledi, %.2f USD korundu", InpLockProfit, gTotal));
         }
         else if(gOpen > 0) ProtectFloor();
      }
      if(LockState() == 0 && FloorOn() && gOpen == 0 && DayStart() > (datetime)GlobalVariableGet(gvFloorStart))
      {   // yeni gün: kilitli kâr cepte, sayaç sıfırdan başlar
         Notify(StringFormat("Gün bitti: %.2f USD kâr cepte, yeni gün sayacı sıfırdan başladı", gTotal));
         GlobalVariableDel(gvFloor); GlobalVariableDel(gvFloorStart);
         Totals();
      }
   }
   if(GlobalVariableCheck(gvCloseAll))   // karar verildiyse tüm pozisyonlar kapanana kadar dene
   {
      if(gOpen > 0) CloseAll("kâr kilidi / günlük hedef");
      else          GlobalVariableDel(gvCloseAll);
   }
   DrawPanel();
}

//--- kilit aktifken açık işlemin SL'ini, kapanırsa toplam kâr kilit seviyesinde kalacak yere çek
void ProtectFloor()
{
   if(gOpen != 1) return;   // birden fazla işlemde koruma CheckDailyLock'taki toplu kapatma ile yapılır
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != (long)InpMagic) continue;
      string s   = PositionGetString(POSITION_SYMBOL);
      bool   buy = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;
      double op  = PositionGetDouble(POSITION_PRICE_OPEN), cur = PositionGetDouble(POSITION_SL), tp = PositionGetDouble(POSITION_TP);
      double vol = PositionGetDouble(POSITION_VOLUME), swap = PositionGetDouble(POSITION_SWAP);
      double pt  = SymbolInfoDouble(s, SYMBOL_POINT);
      int    dg  = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      double need = InpLockProfit + FLOOR_BUFFER - gClosed - swap;   // bu işlemin SL'de getirmesi gereken kâr
      double d = 1000 * pt, unit = 0;
      if(!OrderCalcProfit(buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, s, vol, op, buy ? op + d : op - d, unit) || unit <= 0) return;
      double sl = NormalizeDouble(buy ? op + d * need / unit : op - d * need / unit, dg);
      if(cur != 0 && (buy ? sl <= cur + pt : sl >= cur - pt)) return;   // mevcut SL zaten daha iyi
      double minD = (SymbolInfoInteger(s, SYMBOL_TRADE_STOPS_LEVEL) + 2) * pt;
      if(buy ? sl > SymbolInfoDouble(s, SYMBOL_BID) - minD : sl < SymbolInfoDouble(s, SYMBOL_ASK) + minD) return;   // fiyat çok yakın: toplu kapatma korur
      if(!NewTickSinceFail(s)) return;
      if(!trade.PositionModify(t, sl, tp)) { MarkFail(s); return; }
      Notify(StringFormat("%s zarar durdur %s seviyesine çekildi: kapanırsa günlük kâr %.0f USD'de kalır", s, DoubleToString(sl, dg), InpLockProfit));
      return;
   }
}

//--- grafik paneli
void Box(string name, int x, int y, int w, int h, color bg)
{
   string n = PNL + name;
   if(ObjectFind(0, n) < 0)
   {
      ObjectCreate(0, n, OBJ_RECTANGLE_LABEL, 0, 0, 0);
      ObjectSetInteger(0, n, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, n, OBJPROP_BORDER_TYPE, BORDER_FLAT);
      ObjectSetInteger(0, n, OBJPROP_BACK, false);
      ObjectSetInteger(0, n, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, n, OBJPROP_HIDDEN, true);
   }
   ObjectSetInteger(0, n, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, n, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, n, OBJPROP_XSIZE, MathMax(w, 1));
   ObjectSetInteger(0, n, OBJPROP_YSIZE, h);
   ObjectSetInteger(0, n, OBJPROP_BGCOLOR, bg);
   ObjectSetInteger(0, n, OBJPROP_COLOR, bg);
}

void Lbl(string name, int x, int y, string text, color c, int size = 9)
{
   string n = PNL + name;
   if(ObjectFind(0, n) < 0)
   {
      ObjectCreate(0, n, OBJ_LABEL, 0, 0, 0);
      ObjectSetInteger(0, n, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetString(0, n, OBJPROP_FONT, "Arial");
      ObjectSetInteger(0, n, OBJPROP_BACK, false);
      ObjectSetInteger(0, n, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, n, OBJPROP_HIDDEN, true);
   }
   ObjectSetInteger(0, n, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, n, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, n, OBJPROP_FONTSIZE, size);
   ObjectSetInteger(0, n, OBJPROP_COLOR, c);
   ObjectSetString(0, n, OBJPROP_TEXT, text);
}

string OpenText()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != (long)InpMagic) continue;
      string s = PositionGetString(POSITION_SYMBOL);
      int dg = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      return StringFormat("%s %s %.2f lot | %+.2f USD | SL %s TP %s", s,
             PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY ? "AL" : "SAT", PositionGetDouble(POSITION_VOLUME),
             PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP),
             DoubleToString(PositionGetDouble(POSITION_SL), dg), DoubleToString(PositionGetDouble(POSITION_TP), dg));
   }
   return "Açık işlem yok";
}

void DrawPanel()
{
   int st = LockState();
   bool fl = FloorOn();
   string durum = st == 0 ? (fl ? StringFormat("ÇALIŞIYOR · %.0f kilitli", InpLockProfit) : "ÇALIŞIYOR")
                : (st == 1 ? "DURDU · günlük hedef" : (st == 3 ? "DURDU · yarın kendisi devam eder" : "DURDU · elle"));
   color  dc    = st != 0 ? clrTomato : (fl ? clrGold : clrLimeGreen);
   int x = 12, y = 24, w = 380;
   Box("bg", x - 6, y - 6, w, 196, C'23,27,35');
   Lbl("title", x, y, "OkiraForex", clrGold, 11);
   Lbl("state", x + 110, y + 2, durum, dc, 9);
   Lbl("total", x, y + 24, StringFormat("Günlük kâr: %+.2f USD", gTotal), gTotal >= 0 ? clrLimeGreen : clrTomato, 12);
   Lbl("lock", x, y + 50, fl ? StringFormat("Kâr kilidi: AKTİF · en az %.0f USD korunuyor", InpLockProfit)
                            : StringFormat("Kâr kilidi: %.0f USD'de %.0f USD kilitlenir (%.2f USD kaldı)", InpProtectAt, InpLockProfit, MathMax(0.0, InpProtectAt - gTotal)),
       fl ? clrGold : clrSilver);
   Lbl("target", x, y + 68, StringFormat("Günlük hedef: %.0f USD'de tamamen durur (%.2f USD kaldı)", InpDailyTarget, MathMax(0.0, InpDailyTarget - gTotal)), clrSilver);
   int bw = w - 24;
   double f = MathMax(0.0, MathMin(1.0, gTotal / InpDailyTarget));
   Box("bar", x, y + 90, bw, 8, C'38,44,56');
   Box("fill", x, y + 90, (int)(bw * f), 8, fl ? clrGold : clrLimeGreen);
   Box("mark", x + (int)(bw * InpLockProfit / InpDailyTarget), y + 86, 2, 16, clrWhite);
   Box("mark2", x + (int)(bw * InpProtectAt / InpDailyTarget), y + 86, 2, 16, clrGold);
   Lbl("pos", x, y + 108, OpenText(), gOpen > 0 ? clrWhite : clrGray);
   Lbl("cfg", x, y + 128, StringFormat("%d sembol (%s) | %s | %.2f lot | en fazla %d işlem", ArraySize(syms),
       ArraySize(syms) > 0 ? syms[0] + (ArraySize(syms) > 1 ? ",…" : "") : "-", EnumToString(InpTF), InpLots, InpMaxOpen), clrGray, 8);
   Lbl("msg", x, y + 146, gLastMsg == "" ? " " : gLastMsg, clrSilver, 8);
   Lbl("help", x, y + 164, st == 0 ? "Durdurmak için sağ üstte DURDUR" : (st == 3 ? "Yeni günde kendisi başlar (veya sağ üstte BAŞLAT)" : "Tekrar açmak için sağ üstte BAŞLAT"), clrGray, 8);
   ChartRedraw();
}

//--- sinyal ve işlem
bool Buf(int h, int shift, double &v) { double b[1]; if(CopyBuffer(h, 0, shift, 1, b) != 1) return false; v = b[0]; return true; }

bool CheckSymbol(int i)
{
   string s = syms[i];
   datetime bar = iTime(s, InpTF, 0);
   if(bar == 0 || bar == lastBar[i]) return false;

   double ef, es, r1, r2, atr;
   if(!Buf(hFast[i], 1, ef) || !Buf(hSlow[i], 1, es) || !Buf(hRsi[i], 1, r1) || !Buf(hRsi[i], 2, r2) || !Buf(hAtr[i], 1, atr)) return false;
   lastBar[i] = bar;   // sadece kapanmış mumda bir kez karar ver

   if(LockState() != 0 || CountOpen() >= InpMaxOpen || HasPosition(s) || atr <= 0) return false;
   if(NearWeekClose(s, InpWeekendNoEntryMin)) return false;   // hafta kapanışına az kaldı
   bool hedging = AccountInfoInteger(ACCOUNT_MARGIN_MODE) == ACCOUNT_MARGIN_MODE_RETAIL_HEDGING;
   if(!hedging && PositionSelect(s)) return false;   // netting hesapta başka işlemin pozisyonunu değiştirmesin

   bool buy  = ef > es && r2 < InpRsiBuy  && r1 >= InpRsiBuy;
   bool sell = ef < es && r2 > InpRsiSell && r1 <= InpRsiSell;
   if(!buy && !sell) return false;

   int    dg   = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
   double pt   = SymbolInfoDouble(s, SYMBOL_POINT);
   double minD = (SymbolInfoInteger(s, SYMBOL_TRADE_STOPS_LEVEL) + 2) * pt;
   double sl   = MathMax(atr * InpSlAtr, minD);
   double tp   = MathMax(atr * InpTpAtr, minD);

   double step = SymbolInfoDouble(s, SYMBOL_VOLUME_STEP);
   int    vd   = step > 0 ? (int)MathMax(0.0, MathCeil(-MathLog10(step) - 1e-9)) : 2;
   double lots = MathMax(SymbolInfoDouble(s, SYMBOL_VOLUME_MIN), MathMin(SymbolInfoDouble(s, SYMBOL_VOLUME_MAX), MathRound(InpLots / step) * step));
   lots = NormalizeDouble(lots, vd);

   if(FloorOn())   // kâr kilitliyken: SL'de kapanırsa günlük kâr kilit seviyesinin altına inmesin
   {
      if(gOpen > 0) return false;   // kilitli kâr tek bir işlemin riskine ayrılır
      double room = (gTotal - InpLockProfit - FLOOR_BUFFER) * 0.95, loss = 0;
      double p0 = buy ? SymbolInfoDouble(s, SYMBOL_ASK) : SymbolInfoDouble(s, SYMBOL_BID);
      if(room <= 0 || !OrderCalcProfit(buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, s, lots, p0, buy ? p0 - sl : p0 + sl, loss)) return false;
      if(-loss > room) sl *= room / -loss;
      if(sl < MathMax(atr * MIN_SL_ATR, minD))
      {
         PrintFormat("%s sinyali atlandı: kilitli %.0f USD kârı korumak için zarar durdur çok yakın olurdu", s, InpLockProfit);
         return false;
      }
   }

   double bid = SymbolInfoDouble(s, SYMBOL_BID), ask = SymbolInfoDouble(s, SYMBOL_ASK);
   if(buy ? ask - sl > bid - minD : bid + sl < ask + minD)   // spread zarar durdur mesafesinden geniş (ör. seans açılışı)
   {
      PrintFormat("%s sinyali atlandı: spread %s, zarar durdur mesafesinden geniş", s, DoubleToString(ask - bid, dg));
      return false;
   }

   trade.SetTypeFillingBySymbol(s);
   bool ok;
   if(buy)
   {
      double p = SymbolInfoDouble(s, SYMBOL_ASK);
      ok = trade.Buy(lots, s, p, NormalizeDouble(p - sl, dg), NormalizeDouble(p + tp, dg), "OkiraForex AL");
   }
   else
   {
      double p = SymbolInfoDouble(s, SYMBOL_BID);
      ok = trade.Sell(lots, s, p, NormalizeDouble(p + sl, dg), NormalizeDouble(p - tp, dg), "OkiraForex SAT");
   }
   PrintFormat("%s %s %.2f lot | RSI %.1f | ATR %s | %s", buy ? "AL" : "SAT", s, lots, r1,
               DoubleToString(atr, dg), ok ? "açıldı" : trade.ResultRetcodeDescription());
   return ok;
}

//--- MT5 olayları
int OnInit()
{
   if(InpLockProfit <= 0 || InpProtectAt < InpLockProfit || InpDailyTarget <= InpProtectAt) { Print("Hata: InpDailyTarget > InpProtectAt >= InpLockProfit > 0 olmalı"); return INIT_PARAMETERS_INCORRECT; }

   string key = StringFormat("OkiraForex_%I64d_%I64u_", AccountInfoInteger(ACCOUNT_LOGIN), InpMagic);
   gvLock = key + "kilit"; gvStart = key + "baslangic"; gvLockStart = key + "kilitbaslangic"; gvCloseAll = key + "hepsinikapat";
   gvFloor = key + "karkilidi"; gvFloorStart = key + "karkilidibaslangic";
   if(!GlobalVariableCheck(gvStart)) GlobalVariableSet(gvStart, 0);

   trade.SetExpertMagicNumber(InpMagic);
   trade.SetDeviationInPoints(InpSlippage);

   BuildSymbols();
   int n = ArraySize(syms);
   if(n == 0) { Print("Hata: işlem yapılacak sembol yok"); return INIT_PARAMETERS_INCORRECT; }
   ArrayResize(hFast, n); ArrayResize(hSlow, n); ArrayResize(hRsi, n); ArrayResize(hAtr, n); ArrayResize(lastBar, n);
   for(int i = 0; i < n; i++)
   {
      hFast[i] = iMA(syms[i], InpTF, InpEmaFast, 0, MODE_EMA, PRICE_CLOSE);
      hSlow[i] = iMA(syms[i], InpTF, InpEmaSlow, 0, MODE_EMA, PRICE_CLOSE);
      hRsi[i]  = iRSI(syms[i], InpTF, InpRsiPeriod, PRICE_CLOSE);
      hAtr[i]  = iATR(syms[i], InpTF, InpAtrPeriod);
      lastBar[i] = iTime(syms[i], InpTF, 0);   // açılışta eski sinyale girmesin, yeni mumu beklesin
   }
   if(InpWeekendClose) PrintFormat("Hafta kapanışı: Cuma %02d:%02d (sunucu) kapanışından %d dk önce işlemler kapanır, %d dk önce yeni işlem açılmaz", WeekEndSec(syms[0]) / 3600, WeekEndSec(syms[0]) % 3600 / 60, InpWeekendCloseMin, InpWeekendNoEntryMin);
   PrintFormat("OkiraForex başladı: %d sembol, %s. Durum: %s", n, EnumToString(InpTF), LockState() == 0 ? "ÇALIŞIYOR" : (LockState() == 3 ? "DURDU (yeni günde kendisi devam eder)" : "DURDU (BAŞLAT düğmesini bekliyor)"));
   UpdateButton();
   EventSetTimer(1);
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   EventKillTimer();
   for(int i = 0; i < ArraySize(syms); i++) { IndicatorRelease(hFast[i]); IndicatorRelease(hSlow[i]); IndicatorRelease(hRsi[i]); IndicatorRelease(hAtr[i]); }
   ObjectDelete(0, BTN);
   ObjectsDeleteAll(0, PNL);
}

void OnTimer()
{
   CheckDailyLock();
   WeekendClose();
   for(int i = 0; i < ArraySize(syms); i++) CheckSymbol(i);
}

void OnTick() { OnTimer(); }
