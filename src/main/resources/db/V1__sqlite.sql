-- Product catalog: current quantity is stored for fast reads and constrained to non-negative values.
CREATE TABLE IF NOT EXISTS products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT, sku TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL CHECK(price >= 0),
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
    reorder_level INTEGER NOT NULL DEFAULT 0 CHECK(reorder_level >= 0),
    is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
-- Append-only history of opening balances and later stock receipts/issues.
CREATE TABLE IF NOT EXISTS stock_transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL,
    transaction_type TEXT NOT NULL CHECK(transaction_type IN ('STOCK_IN','STOCK_OUT','OPENING')),
    quantity INTEGER NOT NULL CHECK(quantity > 0), stock_before INTEGER NOT NULL,
    stock_after INTEGER NOT NULL, reason TEXT, created_at TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);
-- Indexes support common catalog filters and recent/product-specific ledger lookups.
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_txn_product_id ON stock_transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_txn_type ON stock_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_txn_created_at ON stock_transactions(created_at);
-- Small key/value store for workspace preferences and one-time startup markers.
CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
