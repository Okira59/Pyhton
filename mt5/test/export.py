import bt2, json, pandas as pd, datetime as dtm
CFG = dict(tf="h", rb=40, rs=60, sl=1.0, tp=2.0, spread=1.0)
def go(src, mode="new", **kw):
    bt2.P.update(CFG); bt2.P.update(kw); return bt2.run(src, mode=mode)
out = {"updated": dtm.datetime.now(dtm.timezone.utc).isoformat(timespec="seconds"),
       "config": dict(symbol="XAUUSD", tf="H1", ema="50/200", rsi="40/60", sl_atr=1.0, tp_atr=2.0, lots=0.05, lock=50, target=100, max_open=1),
       "variants": []}
for name, src, mode, kw in [("Seçilen ayar · Bitget (MT5 fiyatı)", "X15", "new", {}),
                            ("Seçilen ayar · Bitget · 2 kat makas", "X15", "new", {"spread": 2.0}),
                            ("Seçilen ayar · Yahoo altın vadeli", "GCF", "new", {}),
                            ("Seçilen ayar · Yahoo · 2 kat makas", "GCF", "new", {"spread": 2.0}),
                            ("Aynı sinyal, kilit YOK · Bitget", "X15", "none", {}),
                            ("15 dakikalık (günde ~2 işlem) · Bitget", "X15", "new", {"tf": "15min", "sl": 1.0, "tp": 1.0}),
                            ("15 dakikalık · Bitget · 2 kat makas", "X15", "new", {"tf": "15min", "sl": 1.0, "tp": 1.0, "spread": 2.0})]:
    r, tr = go(src, mode, **kw)
    out["variants"].append(dict(name=name, **{k: (float(v) if hasattr(v, "item") else v) for k, v in r.items()}))
    if name.startswith("Seçilen ayar · Bitget (MT5"):
        tr["day"] = (tr.t + pd.Timedelta(hours=2)).dt.date.astype(str)
        dd = tr.groupby("day").pnl.sum()
        out["summary"] = out["variants"][-1]
        out["equity"] = [[d, round(v, 2)] for d, v in dd.cumsum().items()]
        out["daily"] = [[d, round(v, 2)] for d, v in dd.items()]
        mo = tr.groupby(tr.t.dt.strftime("%Y-%m")).pnl.agg(["sum", "count"])
        out["monthly"] = [[m, round(a.sum_ if False else a["sum"], 2), int(a["count"])] for m, a in mo.iterrows()]
        out["why"] = tr.why.value_counts().to_dict()
        out["trades"] = [dict(et=int(a.et.timestamp()), t=int(a.t.timestamp()), d=int(a.d), e=round(a.e, 2), x=round(a.x, 2), pnl=round(a.pnl, 2), why=a.why)
                         for a in tr.tail(150).itertuples()]
json.dump(out, open("/home/ubuntu/repos/Pyhton/docs/data/okiraforex.json", "w"), ensure_ascii=False, separators=(",", ":"))
for v in out["variants"]: print(v)
print(out["why"], len(out["equity"]))
