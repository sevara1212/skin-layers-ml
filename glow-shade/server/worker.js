/* Porla API. Cloudflare serves ../site as files and sends /api/* here.
   GET    /api/products   the shade table
   POST   /api/profile    save a result -> {id, token}
   PUT    /api/profile    update it            (Authorization: Bearer id.token)
   DELETE /api/profile    delete everything    (Authorization: Bearer id.token)
   POST   /api/preorder   {tier, contact}      (Authorization: Bearer id.token) */
const PRICE = { match: 99000, glow: 249000, plus: 299000 };
const ONE = {
  lang: ["uz", "ru", "en"], undertone: ["warm", "cool", "neutral", "olive"], finish: ["matte", "satin", "dewy", "any"],
  season: ["bright_spring", "soft_autumn", "deep_autumn", "soft_summer", "deep_winter"],
  budget: ["student", "middle", "premium"], store: ["bloom", "m_cosmetic", "both"], problem: ["light", "dark", "yellow", "pink"], face_shape: ["oval", "round", "square", "heart", "oblong", "diamond"]
};
const KEYS = ["metal", "vein", "sun", "white", "lips", "flush", "hair", "eye", "fshade", "fail", "skin", "finish", "cover", "budget", "store", "style", "extra"];
const HEAD = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const json = (body, status = 200, more) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, ...more } });
class Bad extends Error { constructor(status, code) { super(code); this.status = status; } }
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, "0")).join("");
const hash = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const secret = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const pick = (k, v, empty) => { if (v == null && empty) return null; if (!ONE[k].includes(v)) throw new Bad(400, "bad_" + k); return v; };
const whole = (v, a, b, name, empty) => { if (v == null && empty) return null; if (!Number.isInteger(v) || v < a || v > b) throw new Bad(400, "bad_" + name); return v; };

async function body(req) {
  const text = await req.text();
  if (text.length > 8000) throw new Bad(413, "too_big");
  let b; try { b = JSON.parse(text); } catch { throw new Bad(400, "bad_json"); }
  if (!b || typeof b != "object" || Array.isArray(b)) throw new Bad(400, "bad_json");
  return b;
}
async function mine(req, db) {
  const m = /^Bearer ([0-9a-f]{48})\.([0-9a-f]{48})$/.exec(req.headers.get("authorization") || "");
  const row = m && await db.prepare("SELECT id FROM profiles WHERE id=? AND token_hash=?").bind(m[1], await hash(m[2])).first();
  if (!row) throw new Bad(401, "not_yours");
  return row.id;
}
function clean(b) {
  const answers = {}, a = b.answers && typeof b.answers == "object" ? b.answers : {};
  for (const k of KEYS) if (k == "fshade" ? Number.isInteger(a[k]) && a[k] > 0 && a[k] < 11 : /^[a-z_]{1,12}$/.test(a[k])) answers[k] = a[k];
  const brands = (Array.isArray(b.brands) ? b.brands : []).filter(x => typeof x == "string" && x.length < 40).slice(0, 40);
  if (typeof b.confidence != "number" || !(b.confidence >= 0 && b.confidence <= 1)) throw new Bad(400, "bad_confidence");
  const picks = (Array.isArray(b.picks) ? b.picks : []).slice(0, 12).map(p => ({ id: String(p?.id).slice(0, 80), category: CATS.includes(p?.category) ? p.category : "foundation", place: p?.place === 9 ? 9 : whole(p?.place, 1, 2, "place") })); // place 9: the product chosen for her set
  return {
    row: [pick("lang", b.lang), JSON.stringify(answers), JSON.stringify(brands), pick("finish", b.finish, 1), pick("budget", b.budget, 1), pick("store", b.store, 1),
      whole(b.scan_depth, 1, 10, "scan_depth", 1), whole(b.scan_lean, -1, 1, "scan_lean", 1), whole(b.depth, 1, 10, "depth"), pick("undertone", b.undertone), pick("season", b.season), b.confidence, pick("face_shape", b.face_shape, 1), /^[a-z]{1,12}$/.test(b.skin || "") ? b.skin : null, whole(b.total, 0, 100000000, "total", 1)],
    picks, problem: pick("problem", b.problem, 1)
  };
}
const COLS = ["lang", "answers", "brands", "finish", "budget", "store", "scan_depth", "scan_lean", "depth", "undertone", "season", "confidence", "face_shape", "skin_type", "total_budget"];
const CATS = ["foundation", "concealer", "lip", "blush", "bronzer", "eyeshadow"];
const extras = (db, id, c) => [
  db.prepare("DELETE FROM picks WHERE profile_id=?").bind(id),
  // only products that exist in the table can be saved as a recommendation
  ...c.picks.map(p => db.prepare("INSERT OR REPLACE INTO picks SELECT ?,id,?,? FROM products WHERE id=?").bind(id, p.category, p.place, p.id)),
  ...(c.problem ? [db.prepare("INSERT OR IGNORE INTO rematches (profile_id,problem) VALUES (?,?)").bind(id, c.problem)] : [])
];

async function api(req, env, path) {
  const db = env.DB, way = req.method + " " + path, from = req.headers.get("origin");
  if (req.method != "GET" && from && new URL(from).host != new URL(req.url).host) throw new Bad(403, "other_site");
  if (way == "GET /api/products") {
    const { results } = await db.prepare("SELECT id,store,brand,line,category AS cat,shade AS code,depth AS d,undertone AS u,finish,coverage AS cover,skin_types AS skin,price,url,hex,stock,checked_on AS checked,image AS img FROM products WHERE active=1 AND stock!='no' ORDER BY rowid").all();
    return json(results, 200, { "cache-control": "public, max-age=300" });
  }
  if (way == "POST /api/profile") {
    const c = clean(await body(req)), id = secret(), token = secret();
    await db.batch([db.prepare(`INSERT INTO profiles (id,token_hash,${COLS}) VALUES (?,?${",?".repeat(COLS.length)})`).bind(id, await hash(token), ...c.row), ...extras(db, id, c)]);
    return json({ id, token }, 201);
  }
  if (way == "PUT /api/profile") {
    const id = await mine(req, db), c = clean(await body(req));
    await db.batch([db.prepare(`UPDATE profiles SET ${COLS.map(k => k + "=?")},updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(...c.row, id), ...extras(db, id, c)]);
    return json({ ok: true });
  }
  if (way == "DELETE /api/profile") {
    await db.prepare("DELETE FROM profiles WHERE id=?").bind(await mine(req, db)).run(); // picks, rematch and pre-order go with it
    return json({ ok: true });
  }
  if (way == "POST /api/preorder") {
    const id = await mine(req, db), b = await body(req), who = String(b.contact || "").trim();
    if (!Object.hasOwn(PRICE, b.tier)) throw new Bad(400, "bad_tier");
    if (!/^(@?[A-Za-z][A-Za-z0-9_]{4,31}|\+?[0-9][0-9 ()-]{7,18}[0-9])$/.test(who)) throw new Bad(400, "bad_contact");
    await db.prepare("INSERT INTO preorders (profile_id,tier,price,contact) VALUES (?,?,?,?) ON CONFLICT (profile_id) DO UPDATE SET tier=excluded.tier,price=excluded.price,contact=excluded.contact").bind(id, b.tier, PRICE[b.tier], who).run();
    return json({ ok: true }, 201);
  }
  throw new Bad(404, "not_found");
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await api(req, env, path); }
    catch (e) { if (e instanceof Bad) return json({ error: e.message }, e.status); console.error(e); return json({ error: "server" }, 500); }
  }
};
