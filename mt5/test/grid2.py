import bt2, itertools, pandas as pd, sys
from multiprocessing import Pool
src, tf = sys.argv[1], sys.argv[2]
def job(c):
    (rb, rs), sl, tp = c
    bt2.P.update(dict(tf=tf, rb=rb, rs=rs, sl=sl, tp=tp))
    d = bt2.load(src); out = []
    for m in ["none", "new"]:
        r, tr = bt2.run(src, mode=m, data=d)
        half = d.index[len(d)//2]
        y = tr.groupby(tr.t < half).pnl.sum() if len(tr) else {}
        out.append(dict(tf=tf, rsi=f"{rb}/{rs}", sl=sl, tp=tp, mode=m, h1=round(y.get(True,0)), h2=round(y.get(False,0)), **r))
    return out
cs = list(itertools.product([(50,50),(45,55),(40,60),(35,65)], [1.0,1.5,2.0], [1.0,1.5,2.0,3.0]))
with Pool(8) as p: rows = sum(p.map(job, cs), [])
df = pd.DataFrame(rows); df.to_csv(f"g_{src}_{tf}.csv", index=False)
n = df[df["mode"]=="new"].sort_values("pnl", ascending=False)
print(n[["tf","rsi","sl","tp","trades","per_day","win","pnl","h1","h2","maxdd","days_ge50","days_100","loss_days","worstday","floorstop","skip"]].head(12).to_string())
print("none best:", df[df["mode"]=="none"].pnl.max(), "new positive:", (n.pnl>0).sum(), "/", len(n))
