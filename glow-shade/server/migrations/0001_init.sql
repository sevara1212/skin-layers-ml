-- Rangim database (Cloudflare D1, which is SQLite). No table holds a photo or a face scan image.
CREATE TABLE products (
  id TEXT PRIMARY KEY, store TEXT NOT NULL, brand TEXT NOT NULL, line TEXT NOT NULL, category TEXT NOT NULL,
  shade TEXT NOT NULL, depth INTEGER, undertone TEXT NOT NULL, finish TEXT, coverage TEXT, skin_types TEXT,
  price INTEGER NOT NULL, url TEXT NOT NULL, hex TEXT NOT NULL, stock TEXT NOT NULL, checked_on TEXT, active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX products_pick ON products (category, active, depth);

-- one row per person's result. token_hash proves it is hers; there is no login
CREATE TABLE profiles (
  id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, lang TEXT NOT NULL, answers TEXT NOT NULL, brands TEXT NOT NULL,
  finish TEXT, budget TEXT, store TEXT, scan_depth INTEGER, scan_lean INTEGER,
  depth INTEGER NOT NULL, undertone TEXT NOT NULL, season TEXT NOT NULL, confidence REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- what we recommended her
CREATE TABLE picks (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id),
  category TEXT NOT NULL, place INTEGER NOT NULL, PRIMARY KEY (profile_id, category, place)
);
-- "neither shade fits": what was wrong, once per person
CREATE TABLE rematches (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE, problem TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE preorders (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE, tier TEXT NOT NULL, price INTEGER NOT NULL,
  contact TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
