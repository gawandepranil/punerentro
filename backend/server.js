const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const { Pool } = require('pg');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"]
  }
});
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
    },
  },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});
app.use(limiter);

// Auth specific rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 auth attempts per windowMs
  message: 'Too many authentication attempts, please try again later.',
});

// PostgreSQL Pool
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'punerentro',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'yourpassword',
});

// Middleware
app.use(cors({ origin: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// JWT Middleware
const authenticateToken = async (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'punerentro_secret');
    const result = await pool.query('SELECT id, email, is_verified FROM users WHERE id = $1', [decoded.id]);
    if (!result.rows.length) return res.status(403).json({ error: 'Invalid token' });
    req.user = result.rows[0];
    req.user.is_admin = req.user.email?.includes('admin');
    next();
  } catch (err) {
    res.status(403).json({ error: 'Invalid token' });
  }
};

const optionalAuthenticateToken = async (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'punerentro_secret');
    const result = await pool.query('SELECT id, email, is_verified FROM users WHERE id = $1', [decoded.id]);
    if (result.rows.length) {
      req.user = result.rows[0];
      req.user.is_admin = req.user.email?.includes('admin');
    }
  } catch (err) {
    // ignore invalid token for public endpoints
  }
  next();
};

// ─── AUTH ROUTES ───────────────────────────────────────────────────

// Register
app.post('/api/auth/register', authLimiter, [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('Invalid gender'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, email, password, phone, gender } = req.body;
  try {
    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (exists.rows.length) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash, phone, gender) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, email',
      [name, email, hash, phone || null, gender || null]
    );
    const token = jwt.sign({ id: result.rows[0].id, email: result.rows[0].email }, process.env.JWT_SECRET || 'punerentro_secret', { expiresIn: '7d' });
    res.status(201).json({ user: result.rows[0], token });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', authLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').exists().withMessage('Password required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (!result.rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    await pool.query('UPDATE users SET last_active = NOW() WHERE id = $1', [user.id]);
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET || 'punerentro_secret', { expiresIn: '7d' });
    res.json({ user: { id: user.id, name: user.name, email: user.email }, token });
  } catch (err) {
    res.status(500).json({ error: 'Login failed. Please try again.' });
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
app.get('/api/listings', optionalAuthenticateToken, async (req, res) => {
  const { type, gender, min_price, max_price, area, amenities, bhk_type, search, limit = 12, offset = 0 } = req.query;
  const userId = req.user?.id;
  let query = `
    SELECT l.*, u.name as owner_name, u.avatar as owner_avatar, u.phone as owner_phone,
           COALESCE(u.average_rating, 0) as owner_rating,
           COALESCE(u.is_verified, false) as owner_verified,
           ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images,
           ${userId ? 'BOOL_OR(s.user_id IS NOT NULL) as is_saved' : 'false as is_saved'}
    FROM listings l
    JOIN users u ON l.user_id = u.id
    LEFT JOIN listing_images li ON l.id = li.listing_id
    ${userId ? 'LEFT JOIN saved_listings s ON l.id = s.listing_id AND s.user_id = ' + userId : ''}
    WHERE l.is_active = true
  `;
  const params = [];
  let i = 1;
  if (type)      { query += ` AND l.listing_type = $${i++}`; params.push(type); }
  if (gender)    { query += ` AND (l.preferred_gender = $${i++} OR l.preferred_gender = 'any')`; params.push(gender); }
  if (min_price) { query += ` AND l.price >= $${i++}`; params.push(min_price); }
  if (max_price) { query += ` AND l.price <= $${i++}`; params.push(max_price); }
  if (area)      { query += ` AND l.area ILIKE $${i++}`; params.push(`%${area}%`); }
  if (bhk_type)  { query += ` AND l.bhk_type = $${i++}`; params.push(bhk_type); }
  if (amenities) {
    amenities.split(',').forEach(a => {
      query += ` AND l.amenities ILIKE $${i++}`;
      params.push(`%${a.trim()}%`);
    });
  }
  if (search) {
    query += ` AND (l.title ILIKE $${i++} OR l.description ILIKE $${i++} OR l.address ILIKE $${i++} OR u.name ILIKE $${i++})`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  // Build filtered count query (same WHERE clause, no GROUP BY/LIMIT)
  let countQuery = `SELECT COUNT(DISTINCT l.id) FROM listings l JOIN users u ON l.user_id = u.id WHERE l.is_active = true`;
  const countParams = [...params.slice(0, params.length)]; // same params without limit/offset
  let ci = 1;
  if (type)      { countQuery += ` AND l.listing_type = $${ci++}`; }
  if (gender)    { countQuery += ` AND (l.preferred_gender = $${ci++} OR l.preferred_gender = 'any')`; }
  if (min_price) { countQuery += ` AND l.price >= $${ci++}`; }
  if (max_price) { countQuery += ` AND l.price <= $${ci++}`; }
  if (area)      { countQuery += ` AND l.area ILIKE $${ci++}`; }
  if (bhk_type)  { countQuery += ` AND l.bhk_type = $${ci++}`; }
  if (amenities) { amenities.split(',').forEach(() => { countQuery += ` AND l.amenities ILIKE $${ci++}`; }); }
  if (search)    { countQuery += ` AND (l.title ILIKE $${ci++} OR l.description ILIKE $${ci++} OR l.address ILIKE $${ci++} OR u.name ILIKE $${ci++})`; }

  const filterParams = params.slice(); // before pushing limit/offset

  let orderBy = 'l.created_at DESC';
  if (req.query.sort === 'price_asc')  orderBy = 'l.price ASC';
  if (req.query.sort === 'price_desc') orderBy = 'l.price DESC';
  if (req.query.sort === 'oldest')     orderBy = 'l.created_at ASC';
  query += ` GROUP BY l.id, u.name, u.avatar, u.phone, u.average_rating, u.is_verified ORDER BY ${orderBy} LIMIT $${i++} OFFSET $${i++}`;
  params.push(parseInt(limit), parseInt(offset));

  try {
    const [result, count] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, filterParams)
    ]);
    res.json({ listings: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    // If average_rating or is_verified column missing, run schema migration
    if (err.message.includes('average_rating') || err.message.includes('is_verified')) {
      try {
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS average_rating NUMERIC(3,2) DEFAULT 0`);
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false`);
        // Retry once
        const retry = await pool.query(query, params);
        const retryCount = await pool.query(countQuery, filterParams);
        return res.json({ listings: retry.rows, total: parseInt(retryCount.rows[0].count) });
      } catch (e2) {
        return res.status(500).json({ error: e2.message });
      }
    }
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
    const listingData = await pool.query(`
      SELECT l.*, u.name as owner_name, u.avatar as owner_avatar, u.phone as owner_phone,
             ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images
      FROM listings l
      JOIN users u ON l.user_id = u.id
      LEFT JOIN listing_images li ON l.id = li.listing_id
      WHERE l.id = $1
      GROUP BY l.id, u.name, u.avatar, u.phone
    `, [listing.id]);
    const payload = listingData.rows[0];
    io.emit('newListing', payload);
    res.status(201).json(payload);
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

// ─── SAVED LISTINGS ────────────────────────────────────────────────

app.post('/api/saved-listings', authenticateToken, async (req, res) => {
  const { listing_id } = req.body;
  try {
    await pool.query(
      'INSERT INTO saved_listings (user_id, listing_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [req.user.id, listing_id]
    );
    res.status(201).json({ message: 'Listing saved!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/saved-listings/:id', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM saved_listings WHERE user_id = $1 AND listing_id = $2',
      [req.user.id, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Saved listing not found' });
    res.json({ message: 'Listing unsaved!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/saved-listings', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT l.*, u.name as owner_name, u.avatar as owner_avatar, u.phone as owner_phone,
             ARRAY_AGG(li.image_url) FILTER (WHERE li.image_url IS NOT NULL) as images
      FROM saved_listings s
      JOIN listings l ON s.listing_id = l.id
      LEFT JOIN users u ON l.user_id = u.id
      LEFT JOIN listing_images li ON l.id = li.listing_id
      WHERE s.user_id = $1 AND l.is_active = true
      GROUP BY l.id, u.id ORDER BY s.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reports', authenticateToken, [
  body('listing_id').isInt().withMessage('Listing is required'),
  body('reported_user_id').isInt().withMessage('Reported user is required'),
  body('reason').trim().isLength({ min: 3 }).withMessage('Reason is required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { listing_id, reported_user_id, reason, description } = req.body;
  try {
    await pool.query(
      'INSERT INTO reports (from_user_id, listing_id, reported_user_id, reason, description) VALUES ($1,$2,$3,$4,$5)',
      [req.user.id, listing_id, reported_user_id, reason, description || null]
    );
    res.status(201).json({ message: 'Report submitted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── REVIEWS ───────────────────────────────────────────────────────

app.post('/api/reviews', authenticateToken, async (req, res) => {
  const { to_user_id, listing_id, rating, comment } = req.body;
  if (!to_user_id || !rating) return res.status(400).json({ error: 'Required fields missing' });
  try {
    const result = await pool.query(
      'INSERT INTO reviews (from_user_id, to_user_id, listing_id, rating, comment) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, to_user_id, listing_id || null, rating, comment || null]
    );
    // Update average rating
    await pool.query(`
      UPDATE users SET average_rating = (
        SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE to_user_id = $1
      ) WHERE id = $1
    `, [to_user_id]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reviews/:userId', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, u.name as from_name, u.avatar as from_avatar
      FROM reviews r
      JOIN users u ON r.from_user_id = u.id
      WHERE r.to_user_id = $1
      ORDER BY r.created_at DESC
    `, [req.params.userId]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── MESSAGES ──────────────────────────────────────────────────────

app.post('/api/messages', authenticateToken, [
  body('to_user_id').isInt().withMessage('Valid recipient required'),
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be 1-1000 characters'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { to_user_id, listing_id, message } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO messages (from_user_id, to_user_id, listing_id, message) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.user.id, to_user_id, listing_id || null, message]
    );
    // Emit to recipient
    io.to(`user_${to_user_id}`).emit('newMessage', result.rows[0]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages/:userId', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT m.*, u.name as from_name, u.avatar as from_avatar
      FROM messages m
      JOIN users u ON m.from_user_id = u.id
      WHERE (m.from_user_id = $1 AND m.to_user_id = $2) OR (m.from_user_id = $2 AND m.to_user_id = $1)
      ORDER BY m.created_at ASC
    `, [req.user.id, req.params.userId]);
    // Mark as read
    await pool.query(
      'UPDATE messages SET is_read = true WHERE to_user_id = $1 AND from_user_id = $2 AND is_read = false',
      [req.user.id, req.params.userId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/conversations', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT u.id, u.name, u.avatar, u.average_rating,
             (SELECT message FROM messages WHERE (from_user_id = $1 AND to_user_id = u.id) OR (from_user_id = u.id AND to_user_id = $1) ORDER BY created_at DESC LIMIT 1) as last_message,
             (SELECT created_at FROM messages WHERE (from_user_id = $1 AND to_user_id = u.id) OR (from_user_id = u.id AND to_user_id = $1) ORDER BY created_at DESC LIMIT 1) as last_message_time,
             (SELECT COUNT(*) FROM messages WHERE to_user_id = $1 AND from_user_id = u.id AND is_read = false) as unread_count
      FROM messages m
      JOIN users u ON (u.id = m.from_user_id OR u.id = m.to_user_id) AND u.id != $1
      WHERE m.from_user_id = $1 OR m.to_user_id = $1
      ORDER BY last_message_time DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── VERIFICATION ──────────────────────────────────────────────────

app.post('/api/verification/send', authenticateToken, async (req, res) => {
  const { type } = req.body; // 'email' or 'phone'
  if (!['email', 'phone'].includes(type)) return res.status(400).json({ error: 'Invalid type' });
  try {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await pool.query(
      'INSERT INTO verification_codes (user_id, code, type, expires_at) VALUES ($1,$2,$3,$4)',
      [req.user.id, code, type, expiresAt]
    );
    // TODO: Integrate email/SMS provider (e.g. Nodemailer for email, Twilio for SMS)
    // to actually send the code to the user. Never return code in response in production.
    console.log(`[DEV ONLY] Verification code for user ${req.user.id}: ${code}`); // log to server console only
    res.json({ message: `Verification code sent to your ${type}. Check your ${type} inbox.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/verification/verify', authenticateToken, async (req, res) => {
  const { code, type } = req.body;
  try {
    const result = await pool.query(
      'SELECT * FROM verification_codes WHERE user_id = $1 AND code = $2 AND type = $3 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
      [req.user.id, code, type]
    );
    if (!result.rows.length) return res.status(400).json({ error: 'Invalid or expired code' });
    await pool.query('UPDATE users SET is_verified = true WHERE id = $1', [req.user.id]);
    await pool.query('DELETE FROM verification_codes WHERE user_id = $1 AND type = $2', [req.user.id, type]);
    res.json({ message: 'Account verified!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN ROUTES ──────────────────────────────────────────────────

// Middleware to check admin (for demo, check if user email contains 'admin')
const requireAdmin = (req, res, next) => {
  if (!req.user?.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

app.get('/api/admin/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [users, listings, reports] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM users'),
      pool.query('SELECT COUNT(*) FROM listings WHERE is_active = true'),
      pool.query('SELECT COUNT(*) FROM reports WHERE status = $1', ['pending'])
    ]);
    res.json({
      totalUsers: parseInt(users.rows[0].count),
      totalListings: parseInt(listings.rows[0].count),
      pendingReports: parseInt(reports.rows[0].count)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

app.get('/api/admin/reports', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, u.name as reporter_name, l.title as listing_title
      FROM reports r
      JOIN users u ON r.from_user_id = u.id
      LEFT JOIN listings l ON r.listing_id = l.id
      ORDER BY r.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

app.put('/api/admin/reports/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { status } = req.body;
  try {
    await pool.query('UPDATE reports SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ message: 'Report updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update report' });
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

server.listen(PORT, () => console.log(`PuneRentro server running on port ${PORT}`));

// Socket.io for real-time messaging
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join user room
  socket.on('join', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined room`);
  });

  // Handle typing indicators
  socket.on('typing', (data) => {
    socket.to(`user_${data.to}`).emit('typing', { from: data.from });
  });

  socket.on('stopTyping', (data) => {
    socket.to(`user_${data.to}`).emit('stopTyping', { from: data.from });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});
