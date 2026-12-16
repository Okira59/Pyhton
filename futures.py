"""Bitget USDT vadeli (futures) 10x simülasyon botu – 24 saatte en çok hareket eden coinler.

Her çalışmada hacim şartını geçen tüm kripto coinleri (TOP_N>0 ise 24 saatte en çok hareket eden TOP_N tanesini) (memecoin/yeni coinler dahil, 24s hacmi ≥ $300 bin) (TradFi hisse/endeks/emtia hariç; ve açık işlemi olan coinleri) tarar.
5dk, 15dk, 30dk, 45dk, 1s ve 4s grafiklerde EMA, Bollinger, RSI, StochRSI (0/100), MACD DEMA ve
Hacim göstergelerinin yönünü puanlar. 5dk'da güçlü sinyal + üst zaman dilimlerinde
onay olunca, ayrıca 5dk hacim son 20 mum ortalamasının 2 katını geçip 15dk ADX 25'in üstündeyse
10x LONG/SHORT işlem açılmış sayılır (coin başına tek işlem). Kaldıraçlı
zarar %13'e ulaşınca işlem kapatılır (kaymayla en fazla ~%15); kâr %15'i geçince kademeli iz süren stop devreye girer. Her işlem Bitget bakiyesinin %15'i (en az $10,
en fazla $1000) isolated teminatla açılır. BTC filtresi varsayılan açık (BTC_FILTER=0 ile kapanır: BTC 1s EMA50 üstünde sadece LONG,
altında sadece SHORT). Aynı anda en fazla 5 işlem açık olur (doluyken sinyal bildirilir,
işlem açılmaz; aynı anda gelen sinyallerden puanı en yüksek olanlar önce açılır). 7/24 çalışır (hafta sonu dahil).
Gerçek emir gönderilmez; yalnızca Telegram bildirimi ve panel.
"""
import argparse
import json
import os
import time
from concurrent.futures import ProcessPoolExecutor

import pandas as pd
import requests

import bitget_trade
import bot
import dashboard
from bot import _closed_only, send_telegram, status_due
from indicators import adx, bollinger, ema, macd_dema, rsi, stoch_buy, stoch_rsi, stoch_sell

# ---------------------------------------------------------------- AYARLAR ---
TOP_N = int(os.getenv("TOP_N", "0"))  # 0 = hacim şartını geçen tüm coinler
MIN_VOL_USD = float(os.getenv("MIN_VOL_USD", "300000"))  # taranacak coinde en az 24s hacim ($)
# Sıkı coin kontrolü: sinyal gelse de bu şartlardan biri tutmazsa işlem açılmaz
MIN_BARS = int(os.getenv("MIN_BARS", "50"))              # her zaman diliminde (4s dahil) en az bu kadar mum (göstergeler güvenilir olsun)
MAX_SPREAD_PCT = float(os.getenv("MAX_SPREAD_PCT", "0.15"))  # alış-satış farkı fiyatın %'si
MAX_FUNDING_PCT = float(os.getenv("MAX_FUNDING_PCT", "0.05"))  # bizim ödeyeceğimiz fonlama oranı bundan büyükse açılmaz
MAX_DRIFT_PCT = float(os.getenv("MAX_DRIFT_PCT", "0.5"))  # fiyat sinyalden sonra bu kadar aleyhe gittiyse açılmaz
WORKERS = 5
TIMEFRAMES = {"5dk": 5, "15dk": 15, "30dk": 30, "45dk": 45, "1s": 60, "4s": 240}
GRAN = {"5dk": "5m", "15dk": "15m", "30dk": "30m", "1s": "1H", "4s": "4H"}  # 45dk = 15dk'dan
HIGHER = [n for n in TIMEFRAMES if n != "5dk"]
EMA_FAST, EMA_SLOW = 9, 21
BB_PERIOD, BB_STD = 20, 2.0
RSI_PERIOD = 14
VOLUME_PERIOD = 20

MIN_SCORE_5M = int(os.getenv("MIN_SCORE_5M", "5"))         # 5dk'da 6 göstergeden en az bu kadarı aynı yönde
MIN_SCORE_HIGHER = int(os.getenv("MIN_SCORE_HIGHER", "4"))  # üst zaman diliminde onay puanı
MIN_HIGHER_TFS = int(os.getenv("MIN_HIGHER_TFS", "4"))      # 5 üst zaman diliminden en az bu kadarı onaylamalı
VOL_MULT = float(os.getenv("VOL_MULT", "2"))   # sinyal mumunda 5dk hacim, son 20 mum ortalamasının bu katından büyük olmalı (0 = kapalı)
ADX_TF = os.getenv("ADX_TF", "15dk")           # trend gücü filtresinin zaman dilimi
ADX_MIN = float(os.getenv("ADX_MIN", "25"))    # bu zaman diliminde ADX(14) bu değerin üstünde olmalı (0 = kapalı)

LEVERAGE = float(os.getenv("LEVERAGE", "10"))
SL_ROE = float(os.getenv("SL_ROE", "13"))  # ilk zarar durdur tetikleme, kaldıraçlı % (10x'te fiyat %1,3); kaymayla en fazla ~%15
TRAIL_START_ROE = float(os.getenv("TRAIL_START_ROE", "15"))  # kâr bu ROE'ye ulaşınca iz süren stop başlar
TRAIL_GAP_ROE = float(os.getenv("TRAIL_GAP_ROE", "15"))      # stop, en yüksek kârın bu kadar ROE gerisinden başlar
TRAIL_STEP = float(os.getenv("TRAIL_STEP", "0.5"))           # kâr her 1 ROE arttıkça takip mesafesi bu kadar daralır
TRAIL_MIN_ROE = float(os.getenv("TRAIL_MIN_ROE", "3"))       # en dar takip mesafesi (ROE)
MARGIN_USD = float(os.getenv("MARGIN_USD", "10"))  # işlem başına isolated teminat ($); Bitget açıksa her çalışmada bakiyeden hesaplanır
MARGIN_PCT = float(os.getenv("MARGIN_PCT", "15"))  # teminat = Bitget hesap bakiyesinin %'si (0 = sabit MARGIN_USD)
MARGIN_MIN = float(os.getenv("MARGIN_MIN", "10"))
MARGIN_MAX = float(os.getenv("MARGIN_MAX", "1000"))
FEE_RATE = float(os.getenv("FEE_RATE", "0.0006"))  # Bitget taker işlem ücreti (giriş ve çıkışta ayrı ayrı)
MAX_OPEN = int(os.getenv("MAX_OPEN", "5"))  # aynı anda en fazla açık işlem
MAX_SAME_DIR = int(os.getenv("MAX_SAME_DIR", "0")) or MAX_OPEN  # bir yönde en fazla açık işlem (0 = yön limiti yok)
BTC_FILTER = os.getenv("BTC_FILTER", "1") == "1"  # yeni işlemler sadece BTC trendi yönünde açılır
BTC_EMA = int(os.getenv("BTC_EMA", "50"))          # BTC 1s kapanışı bu EMA'nın üstünde = LONG, altında = SHORT

STATE_FILE = os.getenv("STATE_FILE", "futures_state.json")
REPORT_TZ = os.getenv("REPORT_TZ", "Europe/Istanbul")  # gün sonu raporu bu saat diliminde gece yarısı gönderilir
MAX_EVENT_AGE = pd.Timedelta(minutes=30)
MAX_HISTORY = 300
# ----------------------------------------------------------------------------

API = "https://api.bitget.com/api/v2/mix/market/"
CHECKS = ["EMA", "BOLLINGER", "RSI", "STOCHRSI", "MACD", "HACIM"]
TF_5M = pd.Timedelta(minutes=5)
AGG = {"Open": "first", "High": "max", "Low": "min", "Close": "last", "Volume": "sum"}


def _get(endpoint: str, params: dict):
    for attempt in range(6):
        try:
            r = requests.get(API + endpoint, params=params, timeout=15)
        except requests.RequestException:
            time.sleep(1 + attempt)
            continue
        if r.status_code == 429:
            time.sleep(1 + attempt)
            continue
        r.raise_for_status()
        time.sleep(0.1)
        return r.json().get("data") or []
    raise RuntimeError(f"Bitget isteği başarısız: {endpoint} {params}")


def crypto_contracts() -> dict:
    """Sadece kripto USDT-M kontratları; TradFi (hisse, endeks, emtia, döviz: isRwa=YES) hariç."""
    return {c["symbol"]: c for c in _get("contracts", {"productType": "USDT-FUTURES"}) if c.get("isRwa") != "YES"}


def top_symbols(crypto: dict, n: int = TOP_N) -> list:
    """Son 24 saatte en çok hareket eden n kripto vadeli kontrat (memecoin ve yeni coinler dahil): [(sembol, hacim_milyon_usdt)].
    Sıralama |24s değişim|; çok sığ kontratları elemek için 24s hacmi MIN_VOL_USD altındakiler alınmaz."""
    d = [x for x in _get("tickers", {"productType": "USDT-FUTURES"})
         if x["symbol"] in crypto and float(x.get("usdtVolume") or 0) >= MIN_VOL_USD]
    d.sort(key=lambda x: -abs(float(x.get("change24h") or 0)))
    return [(x["symbol"], round(float(x.get("usdtVolume") or 0) / 1e6, 1)) for x in (d[:n] if n > 0 else d)]


def price_places() -> dict:
    return {c["symbol"]: int(c.get("pricePlace") or 2) for c in _get("contracts", {"productType": "USDT-FUTURES"})}


def _resample(df: pd.DataFrame, minutes: int) -> pd.DataFrame:
    if minutes == 5:
        return df
    origin = "epoch" if minutes == 240 else "start_day"
    return df.resample(f"{minutes}min", origin=origin).agg(AGG).dropna()


def _candles(symbol: str, gran: str, minutes: int) -> pd.DataFrame:
    rows = _get("candles", {"symbol": symbol, "productType": "USDT-FUTURES", "granularity": gran, "limit": 1000})
    df = pd.DataFrame([r_[:6] for r_ in rows], columns=["ts", "Open", "High", "Low", "Close", "Volume"]).astype(float)
    df.index = pd.to_datetime(df.pop("ts").astype("int64"), unit="ms", utc=True)
    return _closed_only(df[~df.index.duplicated()].sort_index(), pd.Timedelta(minutes=minutes))


def fetch_frames(symbol: str) -> dict:
    """Canlı tarama: her zaman dilimi Bitget'ten ayrı çekilir (son 1000 mum)."""
    fr = {n: _candles(symbol, g, TIMEFRAMES[n]) for n, g in GRAN.items()}
    fr["45dk"] = _closed_only(_resample(fr["15dk"], 45), pd.Timedelta(minutes=45))
    return fr


def frames_from_5m(m5: pd.DataFrame) -> dict:
    """Geçmiş testi: tüm zaman dilimleri 5dk mumlardan üretilir."""
    return {n: _closed_only(_resample(m5, m), pd.Timedelta(minutes=m)) for n, m in TIMEFRAMES.items()}


def btc_trend() -> pd.Series:
    """BTC 1s trendi (kapanmış mumlar): +1 = kapanış EMA'nın üstünde, -1 = altında. İndeks = mum kapanış zamanı."""
    h1 = _candles("BTCUSDT", "1H", 60)
    t = (h1.Close - ema(h1.Close, BTC_EMA)).apply(lambda v: (v > 0) - (v < 0))
    t.index = t.index + pd.Timedelta(hours=1)
    return t


def btc_dir(trend, t: pd.Timestamp) -> int:
    """t anında bilinen son BTC 1s trendi (veri yoksa 0 = işlem açılmaz)."""
    if trend is None or not len(trend) or t < trend.index[0]:
        return 0
    return int(trend.asof(t))


def directions(df: pd.DataFrame) -> pd.DataFrame:
    """Her mum için gösterge yönleri: +1 = yükseliş (LONG), -1 = düşüş (SHORT), 0 = nötr."""
    c, o, v = df.Close, df.Open, df.Volume
    e_fast, e_slow = ema(c, EMA_FAST), ema(c, EMA_SLOW)
    up, mid, low = bollinger(c, BB_PERIOD, BB_STD)
    r = rsi(c, RSI_PERIOD)
    k, _ = stoch_rsi(c)
    m, sig, _ = macd_dema(c)
    vol_hi = v > v.rolling(VOLUME_PERIOD).mean()

    def dirn(bull, bear):
        return bull.astype(int) - bear.astype(int)

    out = pd.DataFrame({
        "EMA": dirn((e_fast > e_slow) & (c > e_fast), (e_fast < e_slow) & (c < e_fast)),
        "BOLLINGER": dirn((c > mid) & (c < up), (c < mid) & (c > low)),
        "RSI": dirn((r > 50) & (r < 70), (r < 50) & (r > 30)),
        "STOCHRSI": dirn(stoch_buy(k), stoch_sell(k)),
        "MACD": dirn(m > sig, m < sig),
        "HACIM": dirn(vol_hi & (c > o), vol_hi & (c < o)),
    }, index=df.index)
    out["score"] = out[CHECKS].sum(axis=1)
    return out


def build(frames: dict, min5=None, minh=None, ntf=None) -> pd.DataFrame:
    min5 = MIN_SCORE_5M if min5 is None else min5
    minh = MIN_SCORE_HIGHER if minh is None else minh
    ntf = MIN_HIGHER_TFS if ntf is None else ntf
    base = frames["5dk"].copy()
    base["close_time"] = base.index + TF_5M
    base["volx"] = base["Volume"] / base["Volume"].rolling(VOLUME_PERIOD).mean()
    for name, minutes in TIMEFRAMES.items():
        s = directions(frames[name])
        if name == ADX_TF:
            s["adx"] = adx(frames[name])
        s = s.add_suffix(f"_{name}")
        s["close_time"] = s.index + pd.Timedelta(minutes=minutes)
        base = pd.merge_asof(base.sort_values("close_time"), s.sort_values("close_time"),
                             on="close_time", direction="backward")
    base.index = base["close_time"]
    base = base.dropna(subset=[f"score_{n}" for n in TIMEFRAMES])
    hs = base[[f"score_{n}" for n in HIGHER]]
    long_ = (base["score_5dk"] >= min5) & (hs.ge(minh).sum(axis=1) >= ntf)
    short = (base["score_5dk"] <= -min5) & (hs.le(-minh).sum(axis=1) >= ntf)
    strong = (base["volx"] > VOL_MULT) & (base[f"adx_{ADX_TF}"] > ADX_MIN)
    sig = (long_ & strong).astype(int) - (short & strong).astype(int)
    base["signal"] = sig
    base["new_signal"] = sig.where((sig != 0) & (sig != sig.shift()), 0)
    return base


def levels(direction: int, entry: float):
    """(iz süren stopun başladığı fiyat, ilk zarar durdur fiyatı)"""
    return (entry * (1 + direction * TRAIL_START_ROE / LEVERAGE / 100),
            entry * (1 - direction * SL_ROE / LEVERAGE / 100))


def trail_gap(peak_roe: float) -> float:
    """Kademeli takip: kâr arttıkça mesafe daralır (en az TRAIL_MIN_ROE)."""
    return max(TRAIL_MIN_ROE, TRAIL_GAP_ROE - TRAIL_STEP * (peak_roe - TRAIL_START_ROE))


def trail_stop(direction: int, entry: float, peak: float) -> float:
    r = roe(direction, entry, peak)
    return entry * (1 + direction * (r - trail_gap(r)) / LEVERAGE / 100)


def roe(direction: int, entry: float, price: float) -> float:
    return direction * (price - entry) / entry * 100 * LEVERAGE


def usd(r: float, margin: float = MARGIN_USD) -> float:
    return margin * r / 100


def fee_usd(entry: float, exit_price: float, margin: float = MARGIN_USD) -> float:
    """Giriş + çıkış taker ücreti ($): pozisyon büyüklüğü × FEE_RATE, iki yön."""
    return margin * LEVERAGE * FEE_RATE * (1 + exit_price / entry)


def net_usd(e: dict) -> float:
    """Kapanan işlemin ücret düşülmüş kârı/zararı. Ücret alanı olmayan eski kayıtlarda ücret tahmin edilir."""
    gross = e.get("usd", usd(e["pct"]))
    if "fee" in e:
        return gross - e["fee"]
    margin = abs(gross * 100 / e["pct"]) if e.get("pct") else MARGIN_USD
    return gross - fee_usd(e["entry"], e["exit"], margin)


def _side(d: int) -> str:
    return "🟢 LONG" if d == 1 else "🔴 SHORT"


def _coin(sym: str) -> str:
    return sym[:-4] if sym.endswith("USDT") else sym


def _open_text(sym: str, dp: int, row: pd.Series, d: int) -> str:
    act, sl = levels(d, row["Close"])
    return "\n".join([f"{'🟢⚠️🟢' if d == 1 else '🔴⚠️🔴'} FUTURES – {_coin(sym)} {'LONG' if d == 1 else 'SHORT'} AÇ ({LEVERAGE:g}x)",
                      f"Giriş fiyatı: {row['Close']:.{dp}f}",
                      f"Zarar durdur: {sl:.{dp}f}",
                      f"Kar al : {act:.{dp}f}"])


def _close_text(sym: str, dp: int, pos: dict, row: pd.Series, exit_price: float, reason: str) -> str:
    r = roe(pos["dir"], pos["entry"], exit_price)
    return (f"{'✅' if r >= 0 else '❌'} FUTURES – {_coin(sym)} İŞLEMİ KAPAT ({_side(pos['dir'])} {LEVERAGE:g}x)\n"
            f"Bitget {sym}  |  {row['close_time']:%Y-%m-%d %H:%M} UTC\n"
            f"Sebep: {reason}\n"
            f"Giriş: {pos['entry']:.{dp}f}  →  Çıkış: {exit_price:.{dp}f}\n"
            f"{'Kâr' if r >= 0 else 'Zarar'}: {r:+.2f}% ({LEVERAGE:g}x)  =  {usd(r, pos.get('margin', MARGIN_USD)):+.2f}$"
            f"  ·  fiyat {r / LEVERAGE:+.2f}%\n"
            f"Ücret: -{fee_usd(pos['entry'], exit_price, pos.get('margin', MARGIN_USD)):.2f}$  ·  Net: "
            f"{usd(r, pos.get('margin', MARGIN_USD)) - fee_usd(pos['entry'], exit_price, pos.get('margin', MARGIN_USD)):+.2f}$")


def update_trail(sym: str, dp: int, pos: dict, extreme: float, t: pd.Timestamp):
    """Zirveyi günceller; kâr TRAIL_START_ROE'ye ulaştıysa kademeli iz süren stopu kurar/ilerletir.
    İz süren stop ilk kez devreye girerse TAKIP olayı döner."""
    d = pos["dir"]
    peak = max(pos.get("peak", pos["entry"]), extreme) if d == 1 else min(pos.get("peak", pos["entry"]), extreme)
    pos["peak"] = float(peak)
    if roe(d, pos["entry"], peak) < TRAIL_START_ROE:
        return None
    ts = trail_stop(d, pos["entry"], peak)
    if (ts > pos["sl"]) if d == 1 else (ts < pos["sl"]):
        pos["sl"] = float(ts)
    if pos.get("trail"):
        return None
    pos["trail"] = True
    r = roe(d, pos["entry"], pos["sl"])
    return (t, "TAKIP",
            f"🔒 FUTURES – {_coin(sym)} İZ SÜREN STOP DEVREDE ({_side(d)} {LEVERAGE:g}x)\n"
            f"Kâr +%{roe(d, pos['entry'], peak):.1f} ROE'ye ulaştı.\n"
            f"Yeni stop: {pos['sl']:.{dp}f} (en az {r:+.1f}% = {usd(r, pos.get('margin', MARGIN_USD)):+.2f}$ kilitli)\n"
            f"Kademeli takip: şu an zirvenin %{trail_gap(roe(d, pos['entry'], peak)):.1f} ROE gerisinde; kâr arttıkça daralır (en az %{TRAIL_MIN_ROE:g}).",
            {"sym": sym, "dp": dp, "dir": d, "sl": pos["sl"]})


def process_events(sym: str, dp: int, data: pd.DataFrame, cs: dict, since=None, on_signal=None) -> list:
    """Bir coinin mumlarını sırayla işler (coin başına tek işlem). (zaman, tür, mesaj, bilgi) listesi döner.
    on_signal verilirse yeni sinyalde işlem açılmaz, on_signal(row, yön) çağrılır (açma kararı sonra verilir)."""
    events = []
    rows = data if since is None else data[data["close_time"] > since]
    for _, row in rows.iterrows():
        pos = cs.get("position")
        if pos and row["close_time"] > pd.Timestamp(pos["time"]):
            if "act" not in pos:  # eski (sabit hedefli) pozisyonlar iz süren stopa geçer
                pos["act"] = levels(pos["dir"], pos["entry"])[0]
                pos.pop("tp", None)
            if not pos.get("trail"):  # iz süren stop devrede değilse ilk stop ve takip başlangıcı güncel ayara göre
                pos["act"], pos["sl"] = map(float, levels(pos["dir"], pos["entry"]))
            d, sl = pos["dir"], pos["sl"]
            live = pos.pop("live", None)
            if live and live["bar"] == dashboard.ts(row["close_time"] - TF_5M):
                sl = live["sl0"]  # bu mumda stop anlık fiyatla yükseltildi: mum aralığı eski stopla kontrol edilir
            # temkinli: mum içinde önce mevcut stop kontrol edilir, zirve sonra güncellenir
            exit_price = reason = None
            if (row["Low"] <= sl) if d == 1 else (row["High"] >= sl):
                op = float(row["Open"])
                exit_price = op if (op <= sl if d == 1 else op >= sl) else sl  # mum stopun ötesinde açıldıysa açılıştan
            elif sl != pos["sl"] and ((row["Close"] <= pos["sl"]) if d == 1 else (row["Close"] >= pos["sl"])):
                exit_price = float(row["Close"])  # yükseltilmiş iz süren stopun ötesinde kapandı
            if exit_price is not None:
                reason = (f"İz süren stop (zirve kâr +%{roe(d, pos['entry'], pos['peak']):.1f})" if pos.get("trail")
                          else f"-%{SL_ROE:g} zarar durdur")
            else:
                ev = update_trail(sym, dp, pos, row["High"] if d == 1 else row["Low"], row["close_time"])
                if ev:
                    events.append(ev)
            if exit_price is not None:
                events.append(_close_event(sym, dp, pos, row, exit_price, reason))
                cs["position"] = pos = None
        sig = int(row["new_signal"])
        if sig != 0 and not pos:
            if on_signal is not None:
                on_signal(row, sig)
            else:
                events.append(open_position(sym, dp, row, sig, cs))
                pos = cs["position"]
    return events


def _close_event(sym: str, dp: int, pos: dict, row, exit_price: float, reason: str):
    return (row["close_time"], "KAPAT", _close_text(sym, dp, pos, row, exit_price, reason),
            {"sym": sym, "dp": dp, "dir": pos["dir"], "entry": pos["entry"], "exit": exit_price,
             "pct": round(roe(pos["dir"], pos["entry"], exit_price), 2), "reason": reason,
             "usd": round(usd(roe(pos["dir"], pos["entry"], exit_price), pos.get("margin", MARGIN_USD)), 2),
             "fee": round(fee_usd(pos["entry"], exit_price, pos.get("margin", MARGIN_USD)), 2)})


def live_stop_check(sym: str, dp: int, pos: dict, now: pd.Timestamp):
    """Henüz kapanmamış 5dk mumun en yüksek/en düşük fiyatıyla stop kontrolü (mum kapanışını beklemeden)."""
    rows = _get("candles", {"symbol": sym, "productType": "USDT-FUTURES", "granularity": "5m", "limit": 2})
    open_ms = max(int(r_[0]) for r_ in rows)
    bar = next(r_ for r_ in rows if int(r_[0]) == open_ms)
    if pd.Timestamp(open_ms, unit="ms", tz="UTC") + TF_5M <= now:  # son mum zaten kapanmış, normal akışta işlenir
        return None
    op, high, low, last = float(bar[1]), float(bar[2]), float(bar[3]), float(bar[4])
    d, sl = pos["dir"], pos["sl"]
    live = pos.get("live")
    if live and live["bar"] == open_ms // 1000:
        # bu mumda stop daha önce anlık fiyatla yükseltildi: mum aralığı eski stopla, son fiyat yeni stopla
        hit = ((low <= live["sl0"]) if d == 1 else (high >= live["sl0"])) or ((last <= sl) if d == 1 else (last >= sl))
        px = live["sl0"] if ((low <= live["sl0"]) if d == 1 else (high >= live["sl0"])) else last
    else:
        hit = (low <= sl) if d == 1 else (high >= sl)
        px = op if (op <= sl if d == 1 else op >= sl) else sl
    if hit:
        reason = (f"İz süren stop (zirve kâr +%{roe(d, pos['entry'], pos['peak']):.1f})" if pos.get("trail")
                  else f"-%{SL_ROE:g} zarar durdur")
        return _close_event(sym, dp, pos, {"close_time": now}, px, f"{reason} · anlık fiyat {last:.{dp}f}")
    # stop çalışmadıysa zirve ve iz süren stop, mum kapanışını beklemeden anlık fiyatla güncellenir
    before = pos["sl"]
    ev = update_trail(sym, dp, pos, high if d == 1 else low, now)
    if pos["sl"] != before and not (live and live["bar"] == open_ms // 1000):
        pos["live"] = {"bar": open_ms // 1000, "sl0": before}
    return ev


def open_position(sym: str, dp: int, row: pd.Series, sig: int, cs: dict):
    entry = float(row["Close"])
    act, sl = levels(sig, entry)
    cs["position"] = {"dir": sig, "entry": entry, "act": act, "sl": sl, "peak": entry, "trail": False, "dp": dp,
                      "margin": MARGIN_USD, "time": row["close_time"].isoformat()}
    return (row["close_time"], "SINYAL", _open_text(sym, dp, row, sig),
            {"sym": sym, "dp": dp, "dir": sig, "price": entry})


def veto(sym: str, row: pd.Series, sig: int, data: pd.DataFrame, contract: dict, tick) -> str:
    """Şeytanın avukatı: sisteme tam uymayan coinde işlem açılmaz. Sorun varsa sebebi döner, yoksa boş metin."""
    if tick is None:
        return "anlık fiyat yok"
    if int(data["min_bars"].iloc[-1]) < MIN_BARS:
        return f"geçmiş verisi az (en kısa zaman diliminde {int(data['min_bars'].iloc[-1])} mum < {MIN_BARS})"
    if contract.get("symbolStatus", "normal") != "normal":
        return f"kontrat durumu {contract.get('symbolStatus')}"
    if str(contract.get("offTime", "-1")) not in ("-1", "", "None"):
        return "borsadan çıkarılacak (offTime)"
    if str(contract.get("limitOpenTime", "-1")) not in ("-1", "", "None"):
        return "yeni pozisyon açma kısıtlı"
    bid, ask, last = (float(tick.get(k) or 0) for k in ("bidPr", "askPr", "lastPr"))
    if min(bid, ask, last) <= 0:
        return "fiyat verisi eksik"
    spread = (ask - bid) / last * 100
    if spread > MAX_SPREAD_PCT:
        return f"alış-satış farkı %{spread:.2f} > %{MAX_SPREAD_PCT:g}"
    if pd.isna(row.get("volx")) or pd.isna(row.get(f"adx_{ADX_TF}")):
        return "gösterge değeri eksik"
    funding = float(tick.get("fundingRate") or 0) * 100 * sig  # +: bu yön fonlama öder
    if funding > MAX_FUNDING_PCT:
        return f"fonlama oranı %{funding:.3f} aleyhe > %{MAX_FUNDING_PCT:g}"
    drift = sig * (last - float(row["Close"])) / float(row["Close"]) * 100
    if drift < -MAX_DRIFT_PCT:
        return f"fiyat sinyalden sonra %{-drift:.2f} aleyhe gitti > %{MAX_DRIFT_PCT:g}"
    return ""


def strength(row: pd.Series, d: int) -> int:
    """Sinyal gücü: 5dk puanı + üst zaman dilimlerinde aynı yöndeki puanlar."""
    return d * int(row["score_5dk"]) + sum(max(d * int(row[f"score_{n}"]), 0) for n in HIGHER)


def _limit_event(sym: str, dp: int, row: pd.Series, sig: int, positions: dict):
    n_dir = sum(p["dir"] == sig for p in positions.values())
    head = (f"LİMİT DOLU ({MAX_OPEN}/{MAX_OPEN} işlem açık)" if len(positions) >= MAX_OPEN
            else f"YÖN LİMİTİ DOLU ({n_dir}/{MAX_SAME_DIR} {'LONG' if sig == 1 else 'SHORT'} açık)")
    return (row["close_time"], "LIMIT",
            f"{'🟢' if sig == 1 else '🔴'}⚠️ {head} – bu işlem AÇILMADI\n\n"
            + _open_text(sym, dp, row, sig).replace(" AÇ (", " SİNYALİ ("),
            {"sym": sym, "dp": dp, "dir": sig, "price": float(row["Close"])})


def _scan_one(sym: str):
    try:
        fr = fetch_frames(sym)
        d = build(fr)
        d["min_bars"] = min(len(fr[n]) for n in TIMEFRAMES)
        return d
    except Exception as e:  # yeni listelenen/az verili coinleri atla
        print(f"{sym}: atlandı ({e})")
        return None


def _load_state() -> dict:
    try:
        with open(STATE_FILE) as f:
            st = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        st = {}
    st.setdefault("positions", {})
    st.setdefault("last", {})
    st.setdefault("history", [])
    return st


def _status_text(results: dict, state: dict) -> str:
    pos = state["positions"]
    lines = ["🕐 SAATLİK DURUM – Futures", f"Taranan coin: {len(results)}  |  açık işlem: {len(pos)}/{MAX_OPEN}"
             + (f" (yön başına en fazla {MAX_SAME_DIR})" if MAX_SAME_DIR < MAX_OPEN else ""), ""]
    for sym, p in list(pos.items())[:40]:
        data = results.get(sym)
        if data is None:
            continue
        r = roe(p["dir"], p["entry"], float(data["Close"].iloc[-1]))
        lines.append(f"{_side(p['dir'])} {_coin(sym):<8} {r:+.1f}%  {usd(r, p.get('margin', MARGIN_USD)):+.2f}$"
                     + ("  🔒 stop " + f"{roe(p['dir'], p['entry'], p['sl']):+.1f}%" if p.get("trail") else ""))
    if not pos:
        lines.append("Açık işlem yok.")
    return "\n".join(lines)


def _day(t) -> str:
    return pd.Timestamp(t).tz_convert(REPORT_TZ).strftime("%Y-%m-%d")


def _new_day() -> dict:
    return {"opened": 0, "long": 0, "short": 0, "limit": 0, "limit_long": 0, "limit_short": 0,
            "closed": 0, "wins": 0, "losses": 0, "usd": 0.0, "trail": 0}


def _count(daily: dict, t, kind: str, info: dict):
    c = daily.setdefault(_day(t), _new_day())
    if kind == "SINYAL":
        c["opened"] += 1
        c["long" if info["dir"] == 1 else "short"] += 1
    elif kind == "LIMIT":
        c["limit"] += 1
        c["limit_long" if info["dir"] == 1 else "limit_short"] += 1
    elif kind == "KAPAT":
        c["closed"] += 1
        c["wins" if net_usd(info) > 0 else "losses"] += 1
        c["usd"] = round(c["usd"] + net_usd(info), 2)
    elif kind == "TAKIP":
        c["trail"] += 1


def _seed_daily(state: dict) -> dict:
    """İlk çalıştırmada bugünün açılış/kapanış sayılarını geçmişten doldurur (limit sayıları kayıtlı değil)."""
    today = _day(pd.Timestamp.now(tz="UTC"))
    daily = {}
    for e in state["history"]:
        t = pd.Timestamp(e["t"], unit="s", tz="UTC")
        if _day(t) == today:
            _count(daily, t, e["kind"], e)
    daily.setdefault(today, _new_day())["partial"] = True
    return daily


def _daily_text(day: str, c: dict, results: dict, state: dict) -> str:
    pos = state["positions"]
    lines = [f"📊 GÜN SONU RAPORU – Futures",
             f"{pd.Timestamp(day):%d.%m.%Y} (Türkiye saati)", "",
             f"✅ Açılan işlem: {c['opened']}  (🟢 {c['long']} LONG · 🔴 {c['short']} SHORT)",
             f"⛔ Limit dolu, açılmayan: {c['limit']}  (🟢 {c['limit_long']} · 🔴 {c['limit_short']})",
             f"📶 Toplam sinyal: {c['opened'] + c['limit']}", "",
             f"Kapanan işlem: {c['closed']}  (✅ {c['wins']} kârlı · ❌ {c['losses']} zararlı)",
             f"Günlük kâr/zarar: {c['usd']:+.2f}$",
             f"🔒 İz süren stop devreye giren: {c['trail']}", "",
             f"Gün sonunda açık işlem: {len(pos)}/{MAX_OPEN}"]
    for sym, p in pos.items():
        data = results.get(sym)
        if data is None:
            continue
        r = roe(p["dir"], p["entry"], float(data["Close"].iloc[-1]))
        lines.append(f"{_side(p['dir'])} {_coin(sym):<8} {r:+.1f}%  {usd(r, p.get('margin', MARGIN_USD)):+.2f}$"
                     + ("  🔒" if p.get("trail") else ""))
    if c.get("partial"):
        lines += ["", "ℹ️ Rapor bu gün içinde eklendi; limit dolu sayısı eklendiği andan itibaren sayıldı."]
    return "\n".join(lines)


def _week_start(t) -> pd.Timestamp:
    d = pd.Timestamp(t).tz_convert(REPORT_TZ).normalize()
    return d - pd.Timedelta(days=d.weekday())


def _weekly_text(start: pd.Timestamp, state: dict) -> str:
    end = start + pd.Timedelta(days=7)
    t0, t1 = dashboard.ts(start), dashboard.ts(end)
    rows = [c for c in state.get("closed", []) if t0 <= c["t"] < t1]
    win = [net_usd(c) for c in rows if net_usd(c) > 0]
    loss = [net_usd(c) for c in rows if net_usd(c) <= 0]
    return "\n".join([f"📅 HAFTALIK KÂR/ZARAR – Futures",
                      f"{start:%d.%m.%Y} Pazartesi – {end - pd.Timedelta(days=1):%d.%m.%Y} Pazar", "",
                      f"Kapanan işlem: {len(rows)}",
                      f"✅ Kârlı: {len(win)} işlem  +{sum(win):.2f}$",
                      f"❌ Zararlı: {len(loss)} işlem  {sum(loss):.2f}$",
                      f"Profit factor: {sum(win) / -sum(loss):.2f}" if loss and sum(loss) else "Profit factor: –",
                      f"(işlem ücreti dahil net, %{FEE_RATE * 100:g} giriş + %{FEE_RATE * 100:g} çıkış)", "",
                      f"Kâr − Zarar = Kazanç: {sum(win):.2f}$ − {-sum(loss):.2f}$ = {sum(win) + sum(loss):+.2f}$"])


def _send_private(text: str):
    """Yalnızca özel sohbete gönderir (kanala değil): Bitget hesap bildirimleri."""
    if not (bot.TELEGRAM_TOKEN and bot.TELEGRAM_CHAT_ID):
        return
    try:
        requests.post(f"https://api.telegram.org/bot{bot.TELEGRAM_TOKEN}/sendMessage",
                      data={"chat_id": bot.TELEGRAM_CHAT_ID, "text": text}, timeout=10)
    except requests.RequestException as e:
        print(f"Telegram hatası: {e}")


def account_margin(state: dict) -> float:
    """İşlem başına teminat: Bitget hesap bakiyesinin MARGIN_PCT'si, MARGIN_MIN–MARGIN_MAX arasında.
    Bakiye okunamazsa son bilinen bakiye, o da yoksa MARGIN_USD kullanılır."""
    if MARGIN_PCT <= 0 or not bitget_trade.enabled():
        return MARGIN_USD
    try:
        state["equity"] = round(float(bitget_trade.account().get("accountEquity") or 0), 2)
    except Exception as e:
        print(f"Bitget bakiyesi okunamadı ({type(e).__name__}: {e}); son bilinen bakiye kullanılıyor.")
    eq = state.get("equity") or 0
    if eq <= 0:
        return MARGIN_USD
    return round(min(MARGIN_MAX, max(MARGIN_MIN, eq * MARGIN_PCT / 100)), 2)


def check_and_notify(send: bool = True):
    global MARGIN_USD
    state = _load_state()
    MARGIN_USD = account_margin(state)
    print(f"İşlem başına teminat: ${MARGIN_USD:g}" + (f" (bakiye ${state['equity']:g} × %{MARGIN_PCT:g})" if state.get("equity") else ""))
    crypto = crypto_contracts()
    top = top_symbols(crypto)
    places = price_places()
    # açık işlemi olan coinler önce işlenir: kapanışlar yeni işlemlere yer açsın
    symbols = list(state["positions"]) + [s for s, _ in top if s not in state["positions"]]
    with ProcessPoolExecutor(WORKERS) as ex:
        results = {s: d for s, d in zip(symbols, ex.map(_scan_one, symbols)) if d is not None and len(d)}
    print(f"{len(results)}/{len(symbols)} coin tarandı.")

    now = pd.Timestamp.now(tz="UTC")
    btc = None
    try:
        btc = btc_trend()
    except Exception as e:  # BTC trendi okunamazsa bu çalışmada yeni işlem açılmaz
        print(f"BTC trendi alınamadı ({e}); yeni işlem açılmayacak.")
    if "daily" not in state:
        state["daily"] = _seed_daily(state)
    if "closed" not in state:  # tüm kapanan işlemler (history son MAX_HISTORY olayla sınırlı)
        state["closed"] = [e for e in state["history"] if e["kind"] == "KAPAT"]

    def emit(events):
        for t, kind, text, info in events:
            print(f"\n{text}")
            _count(state["daily"], t, kind, info)
            if kind in ("SINYAL", "KAPAT"):
                state["history"].append({"t": dashboard.ts(t), "kind": kind, **info})
            if kind == "KAPAT":
                state["closed"].append({"t": dashboard.ts(t), "kind": kind, **info})
            if send and now - t <= MAX_EVENT_AGE:
                send_telegram(text)

    def run(sym, data, since, on_signal):
        cs = {"position": state["positions"].get(sym)}
        emit(process_events(sym, places.get(sym, 2), data, cs, since=since, on_signal=on_signal))
        if cs["position"]:
            state["positions"][sym] = cs["position"]
        else:
            state["positions"].pop(sym, None)

    # 1) önce tüm coinlerde kapanışlar işlenir, yeni sinyaller aday olarak toplanır
    cands = {}
    for sym, data in results.items():
        since = state["last"].get(sym)
        if since is not None:
            run(sym, data, pd.Timestamp(since), lambda row, sig, sym=sym: cands.__setitem__(sym, (row, sig)))
        state["last"][sym] = data["close_time"].iloc[-1].isoformat()
    # 1b) açık işlemlerde stop, kapanmamış mumun anlık fiyatıyla da kontrol edilir
    for sym, p in list(state["positions"].items()):
        try:
            ev = live_stop_check(sym, places.get(sym, 2), p, now)
        except Exception as e:  # anlık kontrol başarısızsa sonraki mum kapanışında yakalanır
            print(f"{sym}: anlık stop kontrolü yapılamadı ({e})")
            continue
        if ev:
            emit([ev])
            if ev[1] == "KAPAT":
                state["positions"].pop(sym)
                cands.pop(sym, None)
    # 2) adaylar puanı en yüksekten başlayarak açılır (toplam ve yön limiti)
    tick = {}
    if cands:
        try:
            tick = {x["symbol"]: x for x in _get("tickers", {"productType": "USDT-FUTURES"})}
        except Exception as e:  # anlık fiyat yoksa kontrol yapılamaz → işlem açılmaz
            print(f"Anlık fiyatlar alınamadı ({e}); yeni işlem açılmayacak.")
    for sym, (row, sig) in sorted(cands.items(), key=lambda kv: (-strength(kv[1][0], kv[1][1]), kv[1][0]["close_time"])):
        dp, pos = places.get(sym, 2), state["positions"]
        if sym in pos:
            continue
        if BTC_FILTER and btc_dir(btc, row["close_time"]) != sig:
            print(f"{sym}: {_side(sig)} sinyali BTC trendine ters, açılmadı.")
            continue
        if len(pos) >= MAX_OPEN or sum(p["dir"] == sig for p in pos.values()) >= MAX_SAME_DIR:
            emit([_limit_event(sym, dp, row, sig, pos)])
            continue
        why = veto(sym, row, sig, results[sym], crypto.get(sym, {}), tick.get(sym))
        if why:
            print(f"{sym}: {_side(sig)} sinyali reddedildi – {why}.")
            continue
        cs = {"position": None}
        emit([open_position(sym, dp, row, sig, cs)])
        pos[sym] = cs["position"]
        run(sym, results[sym], row["close_time"], lambda row, sig: None)  # sinyal mumundan sonraki mumlar
    state["history"] = state["history"][-MAX_HISTORY:]
    today = _day(now)
    for day in sorted(d for d in state["daily"] if d < today):
        text = _daily_text(day, state["daily"].pop(day), results, state)
        print(f"\n{text}")
        if send:
            send_telegram(text)
    state["daily"].setdefault(today, _new_day())
    week = _week_start(now)
    sent = pd.Timestamp(state.setdefault("week_sent", week.isoformat()))
    if sent < week:
        text = _weekly_text(week - pd.Timedelta(days=7), state)
        print(f"\n{text}")
        if send:
            send_telegram(text)
        state["week_sent"] = week.isoformat()
    ref = results.get("BTCUSDT")
    if send and ref is not None and status_due(state, ref["close_time"].iloc[-1]):
        send_telegram(_status_text(results, state))
    if bitget_trade.enabled():
        def bnotify(text):
            print(f"\n{text}")
            if send:
                _send_private(text)
        try:
            bitget_trade.sync(state, now, MARGIN_USD, LEVERAGE, MAX_OPEN, bnotify, levels)
        except Exception as e:  # borsa hatası simülasyonu ve bildirimleri engellemesin
            print(f"Bitget senkronu yapılamadı: {type(e).__name__}: {e}")
    with open(STATE_FILE, "w") as f:
        json.dump(state, f, indent=1)
    try:
        export_dashboard(results, top, places, state, btc)
    except Exception as e:  # panel hatası bildirimleri engellemesin
        print(f"Panel verisi yazılamadı: {e}")


def export_dashboard(results: dict, top: list, places: dict, state: dict, btc=None):
    ch = lambda v: "+" if v > 0 else "-" if v < 0 else "0"
    coins = []
    for sym, vol in top:
        data = results.get(sym)
        if data is None:
            continue
        last = data.iloc[-1]
        coins.append({"s": sym, "p": float(last["Close"]), "dp": places.get(sym, 2), "vol": vol,
                      "sig": int(last["signal"]), "t": dashboard.ts(last["close_time"]),
                      "sc": [int(last[f"score_{n}"]) for n in TIMEFRAMES],
                      "volx": round(float(last["volx"]), 2) if pd.notna(last["volx"]) else None,
                      "adx": round(float(last[f"adx_{ADX_TF}"]), 1) if pd.notna(last[f"adx_{ADX_TF}"]) else None,
                      "ind": ["".join(ch(int(last[f"{c}_{n}"])) for c in CHECKS) for n in TIMEFRAMES]})
    prices = {s: float(d["Close"].iloc[-1]) for s, d in results.items()}
    dashboard.write("futures", {
        "source": "Bitget Futures",
        "timeframes": list(TIMEFRAMES),
        "checks": CHECKS,
        "coins": coins,
        "prices": prices,
        "min_score_5m": MIN_SCORE_5M,
        "min_score_higher": MIN_SCORE_HIGHER,
        "min_higher_tfs": MIN_HIGHER_TFS,
        "vol_mult": VOL_MULT,
        "adx_tf": ADX_TF,
        "adx_min": ADX_MIN,
        "leverage": LEVERAGE,
        "trail_start_roe": TRAIL_START_ROE,
        "trail_gap_roe": TRAIL_GAP_ROE,
        "trail_step": TRAIL_STEP,
        "trail_min_roe": TRAIL_MIN_ROE,
        "sl_roe": SL_ROE,
        "margin_usd": MARGIN_USD,
        "margin_pct": MARGIN_PCT if bitget_trade.enabled() else 0,
        "equity": state.get("equity"),
        "fee_rate": FEE_RATE,
        "max_open": MAX_OPEN,
        "max_same_dir": MAX_SAME_DIR,
        "btc_filter": BTC_FILTER,
        "btc_ema": BTC_EMA,
        "btc_trend": btc_dir(btc, pd.Timestamp.now(tz="UTC")),
        "positions": state["positions"],
        "history": state["history"],
        "closed": state.get("closed", []),
        "stats": {**dashboard.stats(state["history"]),
                  "total_usd": round(sum(net_usd(e) for e in state["history"] if e["kind"] == "KAPAT"), 2)},
    })


def show_history(sym: str, days: int):
    bot.SKIP_WEEKEND = False
    m5 = bot._bitget("5m", days, sym)[["Open", "High", "Low", "Close", "Volume"]].dropna()
    data = build(frames_from_5m(_closed_only(m5, TF_5M)))
    events = [e for e in process_events(sym, 4, data, {}) if e[1] in ("SINYAL", "KAPAT")]
    for t, kind, _, info in events:
        if kind == "SINYAL":
            print(f"{t:%m-%d %H:%M}  {_side(info['dir'])} @ {info['price']:g}")
        else:
            print(f"{t:%m-%d %H:%M}  {'✅' if info['pct'] >= 0 else '❌'} KAPAT {info['pct']:+.2f}% ({info['reason']})")
    s = dashboard.stats(dashboard.events_to_list(events))
    print(f"\n{sym}: {s['closed']} kapanan işlem, {s['wins']} kârlı, {s['losses']} zararlı, "
          f"toplam {s['total_pct']:+.2f}% ({LEVERAGE:g}x)")
    return s


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Bitget Futures 10x sinyal botu (simülasyon, en hacimli coinler)")
    p.add_argument("--notify", action="store_true", help="Yeni olayları Telegram'a gönder")
    p.add_argument("--test", action="store_true", help="Telegram'a deneme mesajı gönder")
    p.add_argument("--history", metavar="SEMBOL", help="Bir coinin geçmiş testini göster (ör. BTCUSDT)")
    p.add_argument("--days", type=int, default=60)
    p.add_argument("--rapor", action="store_true", help="Bugünün gün sonu raporunu ekrana yaz (göndermez)")
    p.add_argument("--bitget-test", choices=["baglanti", "emir"],
                   help="Bitget bağlantı testi (emir: demo hesapta küçük BTC işlemi açıp kapatır)")
    args = p.parse_args()
    if args.bitget_test:
        bitget_trade.self_test(order=args.bitget_test == "emir")
        raise SystemExit
    if args.test:
        send_telegram(f"✅ Futures botu bağlandı. {f'24 saatte en çok hareket eden {TOP_N}' if TOP_N > 0 else 'Hacmi yeterli tüm'} coinler 7/24 taranıyor.\n"
                      "🟢 = LONG   🔴 = SHORT  (10x, simülasyon)")
    if args.rapor:
        st = _load_state()
        st.setdefault("daily", _seed_daily(st))
        today = _day(pd.Timestamp.now(tz="UTC"))
        print(_daily_text(today, st["daily"].get(today, _new_day()), {}, st))
    elif args.history:
        show_history(args.history, args.days)
    else:
        check_and_notify(send=args.notify)
