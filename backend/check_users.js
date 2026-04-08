const {Pool} = require('pg');
require('dotenv').config();
const p = new Pool({
  host: process.env.DB_HOST||'localhost',
  port: process.env.DB_PORT||5432,
  database: process.env.DB_NAME||'punerentro',
  user: process.env.DB_USER||'postgres',
  password: String(process.env.DB_PASSWORD)
});
p.query("SELECT email, role FROM users;").then(res => {
  console.log("Users:", res.rows);
}).catch(console.error).finally(()=>p.end());
