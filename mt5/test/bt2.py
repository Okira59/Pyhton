import pandas as pd, numpy as np
SPREAD = {"XAUUSD":0.30,"GCF":0.30,"X1H":0.30,"X15":0.30,"USDJPY":0.015}
CONTRACT = {"XAUUSD":100,"GCF":100,"X1H":100,"X15":100}
P = dict(tf="h", rb=50, rs=50, sl=1.5, tp=3.0, spread=1.0, minsl=0.5)
def load(s, start=None):
    df = pd.read_csv(f"{s}.csv", parse_dates=["t"])
    df["t"] = df.t.dt.floor(P["tf"]); df = df.groupby("t").agg(o=("o","first"),h=("h","max"),l=("l","min"),c=("c","last")).iloc[:-1]
    df["ef"] = df.c.ewm(span=50, adjust=False).mean(); df["es"] = df.c.ewm(span=200, adjust=False).mean()
    d = df.c.diff(); up = d.clip(lower=0).ewm(alpha=1/14, adjust=False).mean(); dn = (-d.clip(upper=0)).ewm(alpha=1/14, adjust=False).mean()
    df["rsi"] = 100 - 100/(1+up/dn)
    tr = pd.concat([df.h-df.l, (df.h-df.c.shift()).abs(), (df.l-df.c.shift()).abs()], axis=1).max(axis=1)
    df["atr"] = tr.rolling(14).mean()
    df = df.iloc[220:].copy(); df["sig"] = 0
    p = df.shift(1); pp = df.shift(2)
    df.loc[(p.ef > p.es) & (pp.rsi < P["rb"]) & (p.rsi >= P["rb"]), "sig"] = 1
    df.loc[(p.ef < p.es) & (pp.rsi > P["rs"]) & (p.rsi <= P["rs"]), "sig"] = -1
    df["atr1"] = p.atr
    return df if start is None else df[df.index >= start]

BUF = 1.0

def run(sym, lots=0.05, mode="new", floor=50, target=100, start=None, data=None, protect=70):
    d = data if data is not None else load(sym, start)
    units = lots * CONTRACT.get(sym, 100000); sp = P["spread"] * SPREAD.get(sym, 0.00015)
    pos = None; trades = []; state = 0; floor_on = False; day = None; closed = 0.0; daily = {}; stats = dict(target=0, floorstop=0, floordays=0, skip=0)
    def close(t, price, why):
        nonlocal pos, closed
        pnl = units * (price - pos["e"]) * pos["d"]; trades.append(dict(et=pos["et"], t=t, d=pos["d"], e=pos["e"], x=price, pnl=pnl, why=why)); closed += pnl
        daily[day] = daily.get(day, 0) + pnl; pos = None
    lvl = lambda X: pos["e"] + pos["d"] * (X - closed) / units
    for t, r in zip(d.index, d.itertuples()):
        dk = (t + pd.Timedelta(hours=2)).date()
        if dk != day:
            day = dk
            if state == 1: state = 0; floor_on = False; closed = 0.0     # 50'ye gerileme: EA ertesi gün kendisi devam eder; 100 hedefi: kullanıcı ertesi gün BAŞLAT'a basar varsayımı
            elif pos is None or not floor_on: floor_on = False; closed = 0.0   # gün bitti: kâr cepte, sayaç sıfırlanır
        if state == 0 and pos is None and r.sig != 0 and r.atr1 > 0:
            dsl = P["sl"] * r.atr1
            if mode == "new" and floor_on:
                room = (closed - floor - BUF) * 0.95 / units
                if room < P["minsl"] * r.atr1: stats["skip"] += 1; dsl = None
                else: dsl = min(dsl, room)
            if dsl:
                e = r.o + sp if r.sig > 0 else r.o
                pos = dict(et=t, d=int(r.sig), e=e, sl=e - r.sig*dsl, tp=e + r.sig*P["tp"]*r.atr1)
        if pos is None: continue
        dr = pos["d"]; worst = r.l if dr > 0 else r.h + sp; best = r.h if dr > 0 else r.l + sp
        fl = lambda p: units * (p - pos["e"]) * dr
        if (worst - pos["sl"]) * dr <= 0:
            close(t, pos["sl"], "SL")
            if mode == "new" and floor_on and closed < floor - 0.01: state = 1; stats["floorstop"] += 1
            continue
        if mode == "new":
            if floor_on and closed + fl(worst) < floor: close(t, lvl(floor), "KILIT50"); state = 1; stats["floorstop"] += 1; continue
            if not floor_on and closed + fl(best) >= protect:
                floor_on = True; stats["floordays"] += 1
            if floor_on:   # EA'daki ProtectFloor: SL kapanışta kâr 50+1 USD kalacak yere, fiyatın gerisinde kalıyorsa çekilir
                ns = lvl(floor + BUF)
                if (best - ns) * dr > 0 and (ns - pos["sl"]) * dr > 0: pos["sl"] = ns
            if closed + fl(best) >= target:
                X = lvl(target)
                close(t, pos["tp"] if (pos["tp"] - X) * dr < 0 else X, "HEDEF100"); state = 1; stats["target"] += 1; continue
        if (best - pos["tp"]) * dr >= 0:
            close(t, pos["tp"], "TP")
            if mode == "new" and closed >= target: state = 1; stats["target"] += 1
            elif mode == "new" and closed >= protect and not floor_on: floor_on = True; stats["floordays"] += 1
    tr = pd.DataFrame(trades); dd = pd.Series(daily)
    eq = tr.pnl.cumsum() if len(tr) else pd.Series([0.0])
    ndays = len(set((t + pd.Timedelta(hours=2)).date() for t in d.index))
    res = dict(start=str(d.index[0].date()), days=ndays, trades=len(tr), per_day=round(len(tr)/ndays, 2),
               win=round((tr.pnl > 0).mean()*100, 1) if len(tr) else 0, pnl=round(tr.pnl.sum(), 0), maxdd=round((eq.cummax()-eq).max(), 0),
               days_ge50=int((dd >= 49.9).sum()), days_100=stats["target"], loss_days=int((dd < 0).sum()), worstday=round(dd.min(), 0), **{k: stats[k] for k in ["floorstop","skip"]})
    return res, tr
