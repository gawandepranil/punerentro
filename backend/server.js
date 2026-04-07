const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// PostgreSQL Pool
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'punerentro',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'yourpassword',
});

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// JWT Middleware
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'punerentro_secret');
    next();
  } catch {
    res.status(403).json({ error: 'Invalid token' });
  }
};

// ─── AUTH ROUTES ───────────────────────────────────────────────────

// Register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone, gender } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  try {
    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (exists.rows.length) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash, phone, gender) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, email',
      [name, email, hash, phone || null, gender || null]
    );
    const token = jwt.sign({ id: result.rows[0].id }, process.env.JWT_SECRET || 'punerentro_secret', { expiresIn: '7d' });
    res.status(201).json({ user: result.rows[0], token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (!result.rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'punerentro_secret', { expiresIn: '7d' });
    res.json({ user: { id: user.id, name: user.name, email: user.email }, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get current user profile
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, email, phone, gender, avatar, created_at FROM users WHERE id = $1', [req.user.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── LISTING ROUTES ────────────────────────────────────────────────

// Get all listings (with filters)
app.get('/api/listings', async (req, res) => {
  const { type, gender, min_price, max_price, area, limit = 12, offset = 0 } = req.query;
  let query = `
    SELECT l.*, u.name as owner_name, u.avatar as owner_avatar, u.phone as owner_phone,
           ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images
    FROM listings l
    JOIN users u ON l.user_id = u.id
    LEFT JOIN listing_images li ON l.id = li.listing_id
    WHERE l.is_active = true
  `;
  const params = [];
  let i = 1;
  if (type) { query += ` AND l.listing_type = $${i++}`; params.push(type); }
  if (gender) { query += ` AND (l.preferred_gender = $${i++} OR l.preferred_gender = 'any')`; params.push(gender); }
  if (min_price) { query += ` AND l.price >= $${i++}`; params.push(min_price); }
  if (max_price) { query += ` AND l.price <= $${i++}`; params.push(max_price); }
  if (area) { query += ` AND l.area ILIKE $${i++}`; params.push(`%${area}%`); }
  query += ` GROUP BY l.id, u.name, u.avatar, u.phone ORDER BY l.created_at DESC LIMIT $${i++} OFFSET $${i++}`;
  params.push(limit, offset);
  try {
    const result = await pool.query(query, params);
    const count = await pool.query('SELECT COUNT(*) FROM listings WHERE is_active = true');
    res.json({ listings: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single listing
app.get('/api/listings/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT l.*, u.name as owner_name, u.avatar as owner_avatar, u.phone as owner_phone, u.email as owner_email,
             ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images
      FROM listings l
      JOIN users u ON l.user_id = u.id
      LEFT JOIN listing_images li ON l.id = li.listing_id
      WHERE l.id = $1
      GROUP BY l.id, u.name, u.avatar, u.phone, u.email
    `, [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Listing not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create listing
app.post('/api/listings', authenticateToken, upload.array('images', 6), async (req, res) => {
  const { title, description, price, area, address, listing_type, preferred_gender, amenities, bhk_type } = req.body;
  if (!title || !price || !address || !listing_type) return res.status(400).json({ error: 'Required fields missing' });
  try {
    const result = await pool.query(`
      INSERT INTO listings (user_id, title, description, price, area, address, listing_type, preferred_gender, amenities, bhk_type)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *
    `, [req.user.id, title, description, price, area, address, listing_type, preferred_gender || 'any', amenities || null, bhk_type || null]);
    const listing = result.rows[0];
    if (req.files?.length) {
      for (const file of req.files) {
        await pool.query('INSERT INTO listing_images (listing_id, image_url) VALUES ($1,$2)', [listing.id, `/uploads/${file.filename}`]);
      }
    }
    res.status(201).json(listing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update listing
app.put('/api/listings/:id', authenticateToken, async (req, res) => {
  const { title, description, price, area, address, listing_type, preferred_gender, amenities, bhk_type, is_active } = req.body;
  try {
    const owner = await pool.query('SELECT user_id FROM listings WHERE id = $1', [req.params.id]);
    if (!owner.rows.length || owner.rows[0].user_id !== req.user.id) return res.status(403).json({ error: 'Unauthorized' });
    const result = await pool.query(`
      UPDATE listings SET title=$1, description=$2, price=$3, area=$4, address=$5,
      listing_type=$6, preferred_gender=$7, amenities=$8, bhk_type=$9, is_active=$10, updated_at=NOW()
      WHERE id=$11 RETURNING *
    `, [title, description, price, area, address, listing_type, preferred_gender, amenities, bhk_type, is_active, req.params.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete listing
app.delete('/api/listings/:id', authenticateToken, async (req, res) => {
  try {
    const owner = await pool.query('SELECT user_id FROM listings WHERE id = $1', [req.params.id]);
    if (!owner.rows.length || owner.rows[0].user_id !== req.user.id) return res.status(403).json({ error: 'Unauthorized' });
    await pool.query('DELETE FROM listing_images WHERE listing_id = $1', [req.params.id]);
    await pool.query('DELETE FROM listings WHERE id = $1', [req.params.id]);
    res.json({ message: 'Listing deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// My listings
app.get('/api/my-listings', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT l.*, ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images
      FROM listings l
      LEFT JOIN listing_images li ON l.id = li.listing_id
      WHERE l.user_id = $1
      GROUP BY l.id ORDER BY l.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── CONTACT / ENQUIRY ─────────────────────────────────────────────

app.post('/api/enquiries', authenticateToken, async (req, res) => {
  const { listing_id, message } = req.body;
  try {
    await pool.query(
      'INSERT INTO enquiries (from_user_id, listing_id, message) VALUES ($1,$2,$3)',
      [req.user.id, listing_id, message]
    );
    res.status(201).json({ message: 'Enquiry sent!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/enquiries', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT e.*, u.name as from_name, u.phone as from_phone, u.email as from_email,
             l.title as listing_title
      FROM enquiries e
      JOIN users u ON e.from_user_id = u.id
      JOIN listings l ON e.listing_id = l.id
      WHERE l.user_id = $1
      ORDER BY e.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── AREAS (for dropdown) ──────────────────────────────────────────

app.get('/api/areas', async (req, res) => {
  const areas = [
    'Baner', 'Balewadi', 'Hinjewadi', 'Kothrud', 'Shivajinagar', 'Aundh',
    'Wakad', 'Pimple Saudagar', 'Viman Nagar', 'Kalyani Nagar', 'Koregaon Park',
    'Hadapsar', 'Magarpatta', 'Warje', 'Sinhagad Road', 'Katraj', 'Kondhwa',
    'Undri', 'Sus', 'Ambegaon', 'Pashan', 'Bavdhan', 'Karve Nagar', 'Deccan',
    'FC Road', 'Camp', 'Yerawada', 'Dhanori', 'Lohegaon', 'Wagholi'
  ];
  res.json(areas);
});

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', project: 'PuneRentro', author: 'Pragati' }));

app.listen(PORT, () => console.log(`PuneRentro server running on port ${PORT}`));
