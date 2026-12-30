"""Refresh the M Cosmetic rows of shades.csv from mcosmetic.uz.

    python3 tools/import_mcosmetic.py /tmp/mc-pages

Reads only /c/ and /p/ pages, which the site's robots.txt allows, one at a time with a pause, and keeps
them in the folder you give so a second run doesn't fetch them again. Use an empty folder to refresh prices.
Do NOT point this at Bloom: its public offer (12.1) forbids automated data collection. Bloom rows are edited by hand.
"""
import csv, datetime, html, json, math, os, re, subprocess, sys, time
B = "https://www.mcosmetic.uz"; D = os.path.abspath(sys.argv[1]); os.makedirs(D, exist_ok=True)
CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shades.csv")
CATS = {"tonal-nye-sredstva-4975": ("foundation", 60), "bb-i-cc-kremy-4976": ("foundation", 20), "korrektory-i-konsilery-4977": ("concealer", 60),
        "bronzery-i-konturing-4978": ("bronzer", 30), "rumyana-4980": ("blush", 16)}

def get(path):
    f = os.path.join(D, path.split("/")[-1] + ".html")
    if not os.path.exists(f):
        subprocess.run(["curl", "-sS", "-m", "25", "-L", "-f", "-o", f, "--", B + path]); time.sleep(1)
    return open(f, errors="ignore").read() if os.path.exists(f) else ""

def lab(h):
    v = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v]
    f = lambda t: t ** (1/3) if t > .008856 else 7.787 * t + 16 / 116
    x, y, z = f((.4124*r+.3576*g+.1805*b)/.95047), f(.2126*r+.7152*g+.0722*b), f((.0193*r+.1192*g+.9505*b)/1.08883)
    return 116*y-16, 500*(x-y), 200*(y-z)

CHART = [lab(h)[0] for h in "#f6e0d0 #f0d2bc #e8c3a6 #deb18f #d19f7a #bd8862 #a06f4c #80563a #62402b #452c1f".split()]
WORDS = [(1.5, r"фарфор|porcelain|\bfair|молочн|milk|ultra light|very light|shell|ракуш"), (2.5, r"ivory|слонов|айвори|ivoire|vanil|ванил|светло-(розов|кремов)|\blight\b|light (porc|van)"),
         (3.5, r"светл|light|peach|персик|pearl"), (4, r"nude|нюд|natural|натурал|естеств|beige|беж|sand|песоч|rose|розов"), (5, r"medium|golden|золот|honey|медов|sun"),
         (6, r"темн|тёмн|\bdark|tan\b|caramel|карамел|bronz|загар"), (8, r"cocoa|какао|choco|шоколад|mocha|мокко")]
def depth(h, name):
    L = lab(h)[0]; d = 1 if L >= CHART[0] else 10
    for i in range(9):
        if CHART[i] >= L >= CHART[i+1]: d = i + 1 + (CHART[i]-L) / (CHART[i]-CHART[i+1])
    w = [x for x, p in WORDS if re.search(p, name, re.I)]
    return max(1, min(10, round(d if not w else (d * 2 + (max(w) if max(w) > 4.5 else w[0])) / 3)))
def tone(h, name):
    if re.search(r"warm|тепл|тёпл|gold|золот|honey|медов|peach|персик|\b[\d.]+(D/\d)?W\b", name, re.I): return "warm"
    if re.search(r"cool|холод|rose|розов|pink|\b[\d.]+(R/\d)?C\b|\b[\d.]+R\b", name, re.I): return "cool"
    if re.search(r"olive|олив", name, re.I): return "olive"
    if re.search(r"\b[\d.]+N\b|neutral|нейтр", name, re.I): return "neutral"
    _, a, b = lab(h); q = math.degrees(math.atan2(b, a)); return "warm" if q > 69 else "cool" if q < 54 else "neutral"
def skinlike(h): L, a, b = lab(h); return L > 18 and 0 < a < 34 and b > 2

BRANDS = "BEAUTY BOMB|BELOR ?DESIGN|DIVAGE|EVELINE COSMETICS|EVELINE|INFLUENCE BEAUTY|L['’]AVANT|L['’]OR[EÉ]AL PARIS|LAF|LUXVISAGE|MAYBELLINE|MIXIT|NINELLE|PUPA|SEVENTEEN|SHU|STELLARY|VIVIENNE SABO|GOLDEN ROSE|MISSHA|HOLIKA HOLIKA|TOPFACE|CATRICE|ESSENCE|RELOUIS|MISS TAIS|ARTDECO|NOTE|FLORMAR|PROVOC|ART-?VISAGE|DEBORAH|RIMMEL|BOURJOIS|NYX|TIRTIR"
NICE = {"LAF": "LAF", "SHU": "SHU", "NYX": "NYX", "TIRTIR": "TIRTIR", "PUPA": "Pupa", "BELORDESIGN": "Belor Design", "EVELINE COSMETICS": "Eveline"}
def names(full):
    m = re.search(BRANDS, full, re.I)
    if not m: return None, None
    raw = m[0].upper().replace("’", "'"); brand = NICE.get(raw) or raw.replace("OREAL", "ORÉAL").title().replace("'O", "'O").replace("'A", "'A")
    rest = full[:m.start()] + " " + full[m.end():]
    rest = re.sub(r"\bSPF ?\d*|№ ?\S+|\bтон ?\S+|\bт\d+|\d+([.,]\d+)? ?(мл|г|ml|g)\b.*|:\d+/\d+|(?<=[А-Яа-я])/\S+", " ", rest)
    line = re.sub(r"\s+", " ", " ".join(re.findall(r"[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9&'’+-]*|(?<=[a-z] )(?:II|I|\din\d|24H)", rest))).strip()
    line = re.sub(r"\bBB-\s*", "BB ", line).replace(" h AI", " AI").replace("Match Step", "Match 1 Step").strip(" -")
    line = {"energie": "C-energie"}.get(line, line)
    if not line and re.search("кушон", full, re.I): line = "Cushion"
    if line == "HOTTIE SUMMER Luminous Glow Foundation Cream": line = "Hottie Summer Luminous Glow"
    return brand, line.title() if line.isupper() and len(line) > 4 else line
FIN = {"Матовый": "matte", "Натуральный": "satin", "Сатиновый": "satin", "Сияющий": "dewy"}
SKIN = {"Для всех типов кожи": "all", "Для жирной кожи": "oily", "Для комбинированной кожи": "comb", "Для сухой кожи": "dry", "Для проблемной кожи": "oily"}
KIND = {"foundation": "Foundation", "concealer": "Concealer", "bronzer": "Bronzer", "blush": "Blush"}

rows, seen, today = [], set(), datetime.date.today().isoformat()
for cat, (kind, most) in CATS.items():
    for p in list(dict.fromkeys(re.findall(r'href="(/p/[^"?]+)', get("/c/" + cat))))[:most]:
        h = get(p); ld = None
        for j in re.findall(r"<script[^>]*ld\+json[^>]*>(.*?)</script>", h, re.S):
            try: d = json.loads(j)
            except ValueError: continue
            if isinstance(d, dict) and d.get("@type") == "Product": ld = d
        if not ld: continue
        pr = {x["name"]: x["value"] for x in ld.get("additionalProperty", [])}; full = html.unescape(ld["name"])
        k = "concealer" if re.search("консил|коррект", full, re.I) else "blush" if re.search("румян", full, re.I) else kind
        if re.search("палет|набор|скульпт|контур|хайлайт|пигмент|пудр|праймер|в 1|салфет", full, re.I): continue
        brand, line = names(full)
        if not brand: print("no brand:", full); continue
        fin = FIN.get(pr.get("Финиш"), "")
        if not fin: fin = "matte" if re.search(r"\bmatt?e?\b|матов|матир", full, re.I) else "dewy" if re.search("сияни|glow", full, re.I) else ""
        cover = "full" if re.search("плотн|маскир|full cover|extra cover|camoufl", full, re.I) else "light" if re.search("флюид|л[её]гк|естественн|bb|cc", full, re.I) else ""
        own = html.unescape((re.search(r"Цвет(?:<!-- -->)?:(?:<!-- -->)? ?(?:<!-- -->)? ?<span[^>]*>([^<]+)", h) or [0, ""])[1]).strip()
        for hx, nm in re.findall(r'data-choice-value="(#[0-9a-f]{6})" data-type="colorList"><input data-radio="([^"]*)"', h):
            nm = html.unescape(nm).strip(); code = re.sub(r"\s+", " ", re.sub(r"^(№|тон|Тон)\s*", "", nm)); code = re.sub(r"\s*\(.*", "", code)
            key = (brand, line, k, code)
            if key in seen or not skinlike(hx) or (k in ("foundation", "concealer") and lab(hx)[0] < 25): continue
            seen.add(key); face = k in ("foundation", "concealer")
            rows.append(dict(store="m_cosmetic", brand=brand, product_name=line or KIND[k], category=k, shade_name="", shade_code=code, depth_1_to_10=depth(hx, code) if face else "",
                undertone=tone(hx, code), finish=fin, coverage=cover, skin_types=SKIN.get(pr.get("Тип кожи"), ""), price_som=int(float(ld["offers"]["price"])), product_url=B + p,
                in_stock=("yes" if ld["offers"]["availability"].endswith("InStock") else "no") if nm == own else "unknown", last_checked_date=today, swatch_hex=hx,
                notes="color, price and finish from the store page; depth and undertone worked out from the color and shade name", price_seen_date=today))
old = list(csv.DictReader(open(CSV))); done = {r["category"] for r in rows}
keep = [r for r in old if r["store"] != "m_cosmetic" or r["category"] not in done]
with open(CSV, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(old[0])); w.writeheader(); w.writerows(keep + rows)
print(len(keep), "rows kept,", len(rows), "M Cosmetic shades written")
