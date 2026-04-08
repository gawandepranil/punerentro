const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'punerentro',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD
});

async function run() {
  console.log('🚀 Running PuneRentro migrations...\n');

  const cmds = [
    // Role columns
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'customer'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT false",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS agent_approved BOOLEAN DEFAULT false",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS average_rating NUMERIC(3,2) DEFAULT 0",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active TIMESTAMP DEFAULT NOW()",

    // Listing columns
    "ALTER TABLE listings ADD COLUMN IF NOT EXISTS is_property_verified BOOLEAN DEFAULT false",

    // Fix role constraint
    "ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check",
    "ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('customer','agent','admin'))",

    // Bookings table
    `CREATE TABLE IF NOT EXISTS bookings (
      id                SERIAL PRIMARY KEY,
      listing_id        INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      tenant_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      move_in_date      DATE NOT NULL,
      duration_months   INTEGER NOT NULL DEFAULT 1,
      total_amount      NUMERIC(12,2) NOT NULL,
      security_deposit  NUMERIC(12,2),
      status            VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled','payment_pending','confirmed')),
      documents_note    TEXT,
      owner_notes       TEXT,
      payment_method    VARCHAR(50),
      payment_ref       VARCHAR(100),
      created_at        TIMESTAMP DEFAULT NOW(),
      updated_at        TIMESTAMP DEFAULT NOW()
    )`,

    // Indexes
    "CREATE INDEX IF NOT EXISTS idx_bookings_listing ON bookings(listing_id)",
    "CREATE INDEX IF NOT EXISTS idx_bookings_tenant  ON bookings(tenant_id)",
    "CREATE INDEX IF NOT EXISTS idx_bookings_owner   ON bookings(owner_id)",

    // Set sample users role
    "UPDATE users SET role='agent', agent_approved=true WHERE email IN ('rahul@example.com','anjali@example.com') AND role='customer'",
  ];

  for (const cmd of cmds) {
    try {
      await pool.query(cmd);
      console.log('✅ OK:', cmd.substring(0, 80));
    } catch(e) {
      console.log('⚠️  SKIP:', e.message.substring(0, 100));
    }
  }

  // ─── Seed admin user: pragatigejage36@gmail.com / Admin@1234 ─────
  console.log('\n🔑 Seeding admin user: pragatigejage36@gmail.com ...');
  try {
    const existing = await pool.query("SELECT id, role FROM users WHERE email = 'pragatigejage36@gmail.com'");
    if (existing.rows.length) {
      // Update role to admin and update password
      const hash = await bcrypt.hash('Admin@1234', 12);
      await pool.query(
        "UPDATE users SET role='admin', is_banned=false, password_hash=$1 WHERE email='pragatigejage36@gmail.com'",
        [hash]
      );
      console.log('✅ Admin user updated (role=admin, password reset to Admin@1234)');
    } else {
      const hash = await bcrypt.hash('Admin@1234', 12);
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, is_verified, agent_approved)
         VALUES ('Pragati Admin', 'pragatigejage36@gmail.com', $1, 'admin', true, false)`,
        [hash]
      );
      console.log('✅ Admin user created: pragatigejage36@gmail.com / Admin@1234');
    }
  } catch (e) {
    console.log('❌ Admin seed failed:', e.message);
  }

  // ─── Print current users ───────────────────────────────────────────
  const users = await pool.query('SELECT id, name, email, role, agent_approved, is_banned FROM users ORDER BY id');
  console.log('\n📋 Current Users:');
  users.rows.forEach(u => {
    console.log(`  [${u.role.padEnd(8)}] ${u.name.padEnd(20)} ${u.email}  banned=${u.is_banned}`);
  });

  await pool.end();
  console.log('\n✅ Migration complete!');
}

run().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});
