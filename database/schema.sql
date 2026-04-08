-- PuneRentro Database Schema
-- Author: Pragati
-- Run this file to set up your PostgreSQL database

-- Create database (run this separately if needed)
-- CREATE DATABASE punerentro;

-- Connect to the database before running below
-- \c punerentro

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── USERS TABLE ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone       VARCHAR(15),
  gender      VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
  avatar      TEXT,
  is_verified BOOLEAN DEFAULT false,
  average_rating NUMERIC(3,2) DEFAULT 0,
  last_active TIMESTAMP DEFAULT NOW(),
  created_at  TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- ─── LISTINGS TABLE ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS listings (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title            VARCHAR(200) NOT NULL,
  description      TEXT,
  price            NUMERIC(10,2) NOT NULL,
  area             VARCHAR(100),
  address          TEXT NOT NULL,
  listing_type     VARCHAR(30) NOT NULL CHECK (listing_type IN ('room', 'pg', 'flat', 'roommate')),
  preferred_gender VARCHAR(10) DEFAULT 'any' CHECK (preferred_gender IN ('male', 'female', 'any')),
  bhk_type         VARCHAR(20),   -- e.g. '1BHK', '2BHK', 'Studio'
  amenities        TEXT,          -- comma-separated: 'wifi,ac,parking,laundry'
  is_active        BOOLEAN DEFAULT true,
  views            INTEGER DEFAULT 0,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

-- ─── LISTING IMAGES TABLE ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS listing_images (
  id          SERIAL PRIMARY KEY,
  listing_id  INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  image_url   TEXT NOT NULL,
  is_primary  BOOLEAN DEFAULT false,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- ─── ENQUIRIES TABLE ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS enquiries (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id   INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  message      TEXT NOT NULL,
  is_read      BOOLEAN DEFAULT false,
  created_at   TIMESTAMP DEFAULT NOW()
);

-- ─── SAVED LISTINGS TABLE ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS saved_listings (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, listing_id)
);

-- ─── REVIEWS TABLE ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id   INTEGER REFERENCES listings(id) ON DELETE CASCADE, -- optional, for listing-specific reviews
  rating       INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment      TEXT,
  created_at   TIMESTAMP DEFAULT NOW(),
  updated_at   TIMESTAMP DEFAULT NOW()
);

-- ─── MESSAGES TABLE ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id   INTEGER REFERENCES listings(id) ON DELETE CASCADE, -- optional, for listing-related messages
  message      TEXT NOT NULL,
  is_read      BOOLEAN DEFAULT false,
  created_at   TIMESTAMP DEFAULT NOW()
);

-- ─── VERIFICATION CODES TABLE ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS verification_codes (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code       VARCHAR(6) NOT NULL,
  type       VARCHAR(20) NOT NULL CHECK (type IN ('email', 'phone')),
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ─── REPORTS TABLE ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id   INTEGER REFERENCES listings(id) ON DELETE CASCADE,
  reported_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  reason       VARCHAR(100) NOT NULL,
  description  TEXT,
  status       VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved')),
  created_at   TIMESTAMP DEFAULT NOW()
);

-- ─── INDEXES ──────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_listings_user_id ON listings(user_id);
CREATE INDEX IF NOT EXISTS idx_listings_area ON listings(area);
CREATE INDEX IF NOT EXISTS idx_listings_type ON listings(listing_type);
CREATE INDEX IF NOT EXISTS idx_listings_price ON listings(price);
CREATE INDEX IF NOT EXISTS idx_listings_active ON listings(is_active);
CREATE INDEX IF NOT EXISTS idx_listing_images_listing_id ON listing_images(listing_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_listing_id ON enquiries(listing_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_from_user ON enquiries(from_user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_from_user ON reviews(from_user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_to_user ON reviews(to_user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_listing ON reviews(listing_id);
CREATE INDEX IF NOT EXISTS idx_messages_from_user ON messages(from_user_id);
CREATE INDEX IF NOT EXISTS idx_messages_to_user ON messages(to_user_id);
CREATE INDEX IF NOT EXISTS idx_messages_listing ON messages(listing_id);
CREATE INDEX IF NOT EXISTS idx_verification_codes_user ON verification_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_from_user ON reports(from_user_id);
CREATE INDEX IF NOT EXISTS idx_reports_listing ON reports(listing_id);

-- ─── SEED DATA (optional sample listings) ─────────────────────────

-- Sample user (password: test1234)
INSERT INTO users (name, email, password_hash, phone, gender) VALUES
  ('Pragati', 'pragati@punerentro.in', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '9876543210', 'female'),
  ('Rahul Sharma', 'rahul@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '9988776655', 'male'),
  ('Anjali Patil', 'anjali@example.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '9011223344', 'female')
ON CONFLICT DO NOTHING;

-- Sample listings
INSERT INTO listings (user_id, title, description, price, area, address, listing_type, preferred_gender, bhk_type, amenities) VALUES
  (2, 'Spacious Room in Baner', 'Well furnished room with attached bathroom. Near highway.', 7500, 'Baner', 'Flat 12, Sai Heights, Baner Road, Pune 411045', 'room', 'any', NULL, 'wifi,ac,parking'),
  (3, 'Girls PG near Hinjewadi IT Park', 'Safe and secure PG for working women. Meals included.', 6000, 'Hinjewadi', 'Sunrise PG, Phase 1, Hinjewadi, Pune 411057', 'pg', 'female', NULL, 'wifi,meals,laundry,security'),
  (2, '2BHK Flat for Sharing in Kothrud', 'Looking for flatmate in 2BHK. Peaceful locality.', 9000, 'Kothrud', 'Flat 4B, Ganesh Complex, Karve Road, Kothrud, Pune 411038', 'flat', 'any', '2BHK', 'wifi,parking,gym'),
  (3, 'Affordable PG in Koregaon Park', 'Budget PG close to restaurants and metro. All utilities included.', 5500, 'Koregaon Park', 'Lane 7, North Main Road, Koregaon Park, Pune 411001', 'pg', 'male', NULL, 'wifi,meals'),
  (2, 'Studio Apartment in Viman Nagar', 'Fully furnished studio flat. Ideal for single professional.', 12000, 'Viman Nagar', 'Shreeji Apartments, Nagar Road, Viman Nagar, Pune 411014', 'flat', 'any', 'Studio', 'wifi,ac,parking,security'),
  (3, 'Roommate Needed in Wakad', 'Looking for a calm, working professional as roommate.', 5000, 'Wakad', 'Green Leaf Society, Wakad, Pune 411057', 'roommate', 'male', '2BHK', 'wifi,gym'),
  (2, 'Premium Flat in Kalyani Nagar', 'Premium apartment with modern amenities and rooftop terrace.', 22000, 'Kalyani Nagar', 'Skyline Tower, Kalyani Nagar, Pune 411014', 'flat', 'any', '3BHK', 'wifi,ac,parking,security,gym'),
  (3, 'Female PG in Aundh', 'Secure female-only PG with meals and WiFi.', 7000, 'Aundh', 'Green Residency, Aundh Road, Pune 411007', 'pg', 'female', NULL, 'wifi,meals,laundry,security'),
  (2, 'Room with Balcony near FC Road', 'Spacious room with balcony and study table.', 8000, 'FC Road', 'Shanti Residency, FC Road, Pune 411004', 'room', 'any', '1BHK', 'wifi,ac'),
  (3, '2BHK Flatshare in Camp', 'Perfect for professionals seeking easy commute.', 10500, 'Camp', 'Park View Apartments, Camp, Pune 411001', 'flat', 'any', '2BHK', 'wifi,parking,ac'),
  (2, 'Compact PG near Magarpatta', 'Semi-furnished PG with fast WiFi and housekeeping.', 6500, 'Magarpatta', 'Sneh PG, Near Magarpatta City, Pune 411028', 'pg', 'any', NULL, 'wifi,mealspkg,laundry,security'),
  (3, 'Single Room in Deccan Gymkhana', 'Private room in a premium society close to colleges.', 8500, 'Deccan', 'Nirvana Residency, Deccan Club Road, Pune 411004', 'room', 'any', '1BHK', 'wifi,ac'),
  (2, 'Female PG in Hadapsar', 'Ready-to-move female-friendly PG near IT parks.', 6800, 'Hadapsar', 'Lotus PG, Hadapsar, Pune 411028', 'pg', 'female', NULL, 'wifi,meals,laundry,security'),
  (3, '2BHK Flat in Wakad', 'Modern 2BHK flat with balcony and smart security.', 18500, 'Wakad', 'Lotus Riviera, Wakad, Pune 411057', 'flat', 'any', '2BHK', 'wifi,ac,parking,security'),
  (2, 'Room for Rent in Pimple Saudagar', 'Quiet single room in a gated community.', 7000, 'Pimple Saudagar', 'Blue Ridge, Pimple Saudagar, Pune 411027', 'room', 'male', '1BHK', 'wifi,laundry,parking'),
  (3, 'PG with Meals in Warje', 'Family PG with 3 meals and water supply. Ideal for students.', 5600, 'Warje', 'Saraswati PG, Warje, Pune 411058', 'pg', 'any', NULL, 'wifi,meals,laundry'),
  (2, 'Luxury 3BHK Flat near Kalyani Nagar', 'Spacious flat with marble floors and gym access.', 24000, 'Kalyani Nagar', 'Regalia Towers, Kalyani Nagar, Pune 411014', 'flat', 'any', '3BHK', 'wifi,ac,parking,security,gym'),
  (3, 'Roommate Wanted near Koregaon Park', 'Looking for a female roommate in 3BHK flat.', 9000, 'Koregaon Park', 'Oakwood Residency, Koregaon Park, Pune 411001', 'roommate', 'female', '3BHK', 'wifi,parking,ac'),
  (2, 'Budget Flat in Shivajinagar', 'Affordable 1BHK flat close to local markets.', 9500, 'Shivajinagar', 'Madhav Residency, Shivajinagar, Pune 411005', 'flat', 'any', '1BHK', 'wifi,parking'),
  (3, 'Shared Room in FC Road', 'Shared room with electricity included.', 6200, 'FC Road', 'Anchor House, FC Road, Pune 411004', 'room', 'any', '1BHK', 'wifi,laundry')
ON CONFLICT DO NOTHING;
