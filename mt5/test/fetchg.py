import json, time, urllib.request, pandas as pd, sys
UA={"User-Agent":"Mozilla/5.0"}
step, out, it = sys.argv[1], sys.argv[2], int(sys.argv[3])
def get(url): return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
rows=[]; end=int(time.time()*1000)
for _ in range(it):
    try: d = get(f"https://www.bitget.com/v1/kline/getMoreKlineDataV2?symbolId=XAUUSD&kLineStep={step}&kLineType=5&endTime={end}")
    except Exception as e: print("err", e); time.sleep(2); continue
    data = d.get("data") or []
    if isinstance(data, dict): data = data.get("dataList") or data.get("list") or []
    if not data: break
    rows += data; first = min(int(r[0]) for r in data)
    if first >= end: break
    end = first - 1; time.sleep(0.25)
df = pd.DataFrame([r[:5] for r in rows], columns=["t","o","h","l","c"]).astype(float).drop_duplicates("t").sort_values("t")
df["t"] = pd.to_datetime(df.t.astype("int64"), unit="ms", utc=True)
df.to_csv(out, index=False); print(out, len(df), df.t.iloc[0], df.t.iloc[-1])
