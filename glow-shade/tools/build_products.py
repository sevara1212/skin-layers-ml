"""shades.csv -> site/products.js. Run after every edit: python3 tools/build_products.py"""
import csv, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
ok = {"store":{"bloom","m_cosmetic"},"category":{"foundation","concealer","blush","bronzer","lip","eyeshadow"},"undertone":{"warm","cool","neutral","olive"},"in_stock":{"yes","no","unknown"}}
hosts = {"bloom":"https://bloombeauty.uz/","m_cosmetic":"https://www.mcosmetic.uz/"}
out, bad = [], []
for n, r in enumerate(csv.DictReader(open(os.path.join(here,"..","shades.csv"))), 2):
    for k, v in ok.items():
        if r[k] not in v: bad.append(f"line {n}: {k} is '{r[k]}'")
    face = r["category"] in ("foundation","concealer")
    if face and r["depth_1_to_10"] not in map(str, range(1,11)): bad.append(f"line {n}: depth must be 1-10")
    if not r["price_som"].isdigit(): bad.append(f"line {n}: price must be a whole number")
    if r["store"] in hosts and not r["product_url"].startswith(hosts[r["store"]]): bad.append(f"line {n}: link is not on the store's site")
    if r["in_stock"] == "no": continue
    out.append(dict(store=r["store"],brand=r["brand"],line=r["product_name"],cat=r["category"],code=r["shade_code"] or r["shade_name"],d=int(r["depth_1_to_10"] or 0),u=r["undertone"],finish=r["finish"],cover=r["coverage"],price=int(r["price_som"] or 0),url=r["product_url"],hex=r["swatch_hex"],checked=r["last_checked_date"],seen=r["price_seen_date"]))
if bad: sys.exit("\n".join(bad))
open(os.path.join(here,"..","site","products.js"),"w").write("/* generated from shades.csv */\nwindow.PRODUCTS=[\n"+",\n".join(json.dumps(o,ensure_ascii=False) for o in out)+"\n];\n")
print(len(out), "shades written")
