"""shades.csv -> site/products.js. Run after every edit: python3 tools/build_products.py"""
import csv, hashlib, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
ok = {"store":{"bloom","m_cosmetic"},"category":{"foundation","concealer","blush","bronzer","lip","eyeshadow"},"undertone":{"warm","cool","neutral","olive"},"in_stock":{"yes","no","unknown"},"finish":{"","matte","satin","dewy"},"coverage":{"","light","medium","full"}}
hosts = {"bloom":"https://bloombeauty.uz/","m_cosmetic":"https://www.mcosmetic.uz/"}
out, bad, ids = [], [], set()
for n, r in enumerate(csv.DictReader(open(os.path.join(here,"..","shades.csv"))), 2):
    for k, v in ok.items():
        if r[k] not in v: bad.append(f"line {n}: {k} is '{r[k]}'")
    face = r["category"] in ("foundation","concealer")
    if face and r["depth_1_to_10"] not in map(str, range(1,11)): bad.append(f"line {n}: depth must be 1-10")
    if not r["price_som"].isdigit(): bad.append(f"line {n}: price must be a whole number")
    if r["store"] in hosts and not r["product_url"].startswith(hosts[r["store"]]): bad.append(f"line {n}: link is not on the store's site")
    if r["in_stock"] == "no": continue
    # the id stays the same when a price or color changes, so saved results keep pointing at the right shade
    code = r["shade_code"] or r["shade_name"]
    i = hashlib.sha1("|".join([r["store"], r["brand"], r["product_name"], r["category"], code]).encode()).hexdigest()[:12]
    if i in ids: bad.append(f"line {n}: same shade listed twice ({r['brand']} {r['product_name']} {code})")
    ids.add(i)
    out.append(dict(id=i,skin=r["skin_types"],stock=r["in_stock"],store=r["store"],brand=r["brand"],line=r["product_name"],cat=r["category"],code=code,d=int(r["depth_1_to_10"] or 0),u=r["undertone"],finish=r["finish"],cover=r["coverage"],price=int(r["price_som"] or 0),url=r["product_url"],hex=r["swatch_hex"],checked=r["last_checked_date"],img=r.get("image","")))
if bad: sys.exit("\n".join(bad))
open(os.path.join(here,"..","site","products.js"),"w").write("/* generated from shades.csv */\nwindow.PRODUCTS=[\n"+",\n".join(json.dumps(o,ensure_ascii=False) for o in out)+"\n];\n")
q = lambda v: "NULL" if v in ("", None) else str(v) if isinstance(v, int) else "'" + v.replace("'", "''") + "'"
cols = dict(id="id",store="store",brand="brand",line="line",category="cat",shade="code",depth="d",undertone="u",finish="finish",coverage="cover",skin_types="skin",price="price",url="url",hex="hex",stock="stock",checked_on="checked",image="img")
with open(os.path.join(here,"..","server","seed.sql"),"w") as f:
    f.write("-- generated from shades.csv by tools/build_products.py. Safe to run again: updates rows, hides shades that left the table\nUPDATE products SET active=0;\n")
    for o in out:
        f.write(f"INSERT INTO products ({','.join(cols)}) VALUES ({','.join(q(o[k] or None) if k=='d' else q(o[k]) for k in cols.values())}) ON CONFLICT (id) DO UPDATE SET {','.join(f'{c}=excluded.{c}' for c in cols if c!='id')},active=1;\n")
print(len(out), "shades written to site/products.js and server/seed.sql")
