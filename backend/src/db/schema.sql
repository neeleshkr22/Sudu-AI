CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL CHECK (status IN ('Pending', 'In Progress', 'Completed')) DEFAULT 'Pending',
  due_date TEXT NOT NULL,
  priority_score INTEGER NOT NULL CHECK (priority_score BETWEEN 0 AND 100),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status_due ON orders (status, due_date);
CREATE INDEX IF NOT EXISTS idx_orders_priority ON orders (priority_score DESC);
