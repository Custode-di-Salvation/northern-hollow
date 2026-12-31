 CREATE TABLE IF NOT EXISTS bookings (
 reference TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, category TEXT NOT NULL,
 unit INTEGER NOT NULL, arrival TEXT NOT NULL, departure TEXT NOT NULL,
 guests INTEGER NOT NULL, character TEXT NOT NULL, companions TEXT, notes TEXT,
 created TEXT DEFAULT CURRENT_TIMESTAMP, cancelled TEXT
 );
 CREATE INDEX IF NOT EXISTS calendar ON bookings(category,arrival,departure);
CREATE TRIGGER IF NOT EXISTS no_overlap BEFORE INSERT ON bookings
WHEN EXISTS(SELECT 1 FROM bookings WHERE category=new.category AND unit=new.unit AND cancelled IS NULL AND arrival<new.departure AND departure>new.arrival)
BEGIN SELECT RAISE(ABORT,'overlap'); END;
