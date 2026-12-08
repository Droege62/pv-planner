CREATE TABLE IF NOT EXISTS weather_model_forecasts_v64 (
id INTEGER PRIMARY KEY AUTOINCREMENT,
target_date TEXT NOT NULL,
model_id TEXT NOT NULL,
issued_at TEXT NOT NULL,
saved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
pv_before_16_kwh REAL NOT NULL CHECK(pv_before_16_kwh>=0),
pv_daily_kwh REAL NOT NULL CHECK(pv_daily_kwh>=pv_before_16_kwh),
hourly_json TEXT NOT NULL,
conversion_version TEXT NOT NULL,
UNIQUE(target_date,model_id,issued_at,conversion_version)
);