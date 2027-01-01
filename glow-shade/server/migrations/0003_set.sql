-- her skin type and total budget for the whole set, and a small product photo per shade.
-- picks.place: 1 and 2 are the two shades to test, 9 is the product chosen for her set
ALTER TABLE profiles ADD COLUMN skin_type TEXT;
ALTER TABLE profiles ADD COLUMN total_budget INTEGER;
ALTER TABLE products ADD COLUMN image TEXT;
