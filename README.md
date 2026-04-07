# 🏠 PuneRentro

**Pune's no-brokerage room & roommate finding platform.**  
Built by **Pragati** | Tech Stack: HTML/CSS/JS + Node.js + Express + PostgreSQL

---

## 📁 Project Structure

```
punerentro/
├── frontend/             # Static HTML frontend
│   ├── index.html        # Homepage
│   ├── listings.html     # Browse all listings
│   ├── listing.html      # Single listing detail
│   ├── post-listing.html # Post a new listing
│   ├── login.html        # Login page
│   ├── register.html     # Register page
│   ├── dashboard.html    # User dashboard
│   ├── about.html        # About page
│   ├── css/
│   │   └── style.css     # All styles
│   └── js/
│       ├── api.js        # API client
│       ├── app.js        # Shared utilities
│       ├── home.js       # Home page logic
│       └── listings.js   # Listings page logic
│
├── backend/              # Node.js + Express backend
│   ├── server.js         # Main server file
│   ├── package.json
│   ├── .env.example      # Copy to .env and fill values
│   └── uploads/          # (auto-created) uploaded images
│
└── database/
    └── schema.sql        # PostgreSQL schema + seed data
```

---

## 🚀 Setup Instructions

### Step 1 — PostgreSQL Database

1. Install PostgreSQL if not already: https://www.postgresql.org/download/
2. Create the database and run the schema:

```bash
psql -U postgres
CREATE DATABASE punerentro;
\q

psql -U postgres -d punerentro -f database/schema.sql
```

---

### Step 2 — Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy env file and edit it
cp .env.example .env
# Open .env and set your DB_PASSWORD and other values

# Create uploads folder
mkdir uploads

# Start the server
npm run dev     # development (with nodemon)
# or
npm start       # production
```

Server runs at: `http://localhost:5000`

---

### Step 3 — Frontend

The frontend is plain HTML/CSS/JS — just open `frontend/index.html` in your browser!

**Or serve it with a local server:**
```bash
cd frontend
npx serve .
# or
python3 -m http.server 3000
```

Then open: `http://localhost:3000`

> **Note:** The frontend calls the backend at `http://localhost:5000/api`.  
> If your backend URL is different, update `API_BASE` in `frontend/js/api.js`.

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | No | Register user |
| POST | `/api/auth/login` | No | Login |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/listings` | No | All listings (filterable) |
| GET | `/api/listings/:id` | No | Single listing |
| POST | `/api/listings` | Yes | Create listing |
| PUT | `/api/listings/:id` | Yes | Update listing |
| DELETE | `/api/listings/:id` | Yes | Delete listing |
| GET | `/api/my-listings` | Yes | My listings |
| POST | `/api/enquiries` | Yes | Send enquiry |
| GET | `/api/enquiries` | Yes | My enquiries |
| GET | `/api/areas` | No | List of Pune areas |

---

## 🔧 Filter Parameters (GET /api/listings)

| Param | Example | Description |
|-------|---------|-------------|
| `type` | `pg` | room / pg / flat / roommate |
| `area` | `Baner` | Neighbourhood name |
| `gender` | `female` | male / female / any |
| `min_price` | `5000` | Minimum rent |
| `max_price` | `10000` | Maximum rent |
| `limit` | `12` | Results per page |
| `offset` | `0` | Pagination offset |

---

## 🔑 Sample Login Credentials (from seed data)

```
Email:    pragati@punerentro.in
Password: password   (note: seeded with bcrypt hash of "password")
```

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| File Upload | Multer |
| Fonts | Sora + DM Sans (Google Fonts) |

---

## 📦 Backend Dependencies

```json
{
  "express": "^4.18.2",
  "pg": "^8.11.3",
  "bcryptjs": "^2.4.3",
  "jsonwebtoken": "^9.0.2",
  "multer": "^1.4.5-lts.1",
  "cors": "^2.8.5",
  "dotenv": "^16.3.1"
}
```

---

## 🚢 Deployment Tips

- **Frontend**: Deploy on Vercel, Netlify, or GitHub Pages (update `API_BASE` in `api.js` to your production URL)
- **Backend**: Deploy on Railway, Render, or a VPS
- **Database**: Use Railway PostgreSQL, Supabase, or Neon.tech (free tiers available)

---

## 📝 License

Built by **Pragati**. All rights reserved.
