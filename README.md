# FoundIt - Smart Lost & Found Platform (MERN)

A full-stack MERN (MongoDB, Express, React, Node.js) web application for reporting, discovering, claiming, and automatically matching Lost & Found belongings using geospatial queries, MongoDB Atlas Search, and automated background jobs.

---

## 🚀 Tech Stack & Highlights

- **Backend**: Node.js, Express.js (ES Modules), Mongoose
- **Database Architecture**: MongoDB GeoJSON Points with `2dsphere` index, Aggregation Pipeline with Atlas `$search`, `$geoNear`, and `$match` stages
- **Security & Hardening**:
  - `bcryptjs` password hashing
  - `jsonwebtoken` stored securely in **HttpOnly cookies**
  - `helmet` security HTTP headers
  - `express-rate-limit` rate-limiting protection
  - `express-mongo-sanitize` for NoSQL injection prevention
  - **Cloudflare Turnstile** CAPTCHA verification (`@marsidev/react-turnstile`)
- **Validation**: Strict **Zod** schema validation middleware for all request payloads
- **Image Storage**: `multer` and `multer-storage-cloudinary` (Cloudinary CDN integration with automatic local fallback)
- **Maps & Geolocation**: Leaflet & `react-leaflet`, browser HTML5 Geolocation API, automatic fallback city, interactive pin drop
- **Transactional Email**: `nodemailer` configured for **Brevo (Sendinblue) SMTP** relay (`smtp-relay.brevo.com:587`)
- **Background Jobs**: `node-cron` hourly worker running `$geoNear` to automatically match 'Found' items with active 'Lost' items within 10 miles and dispatch smart notifications
- **Frontend**: React 19 (Vite), React Router v6, Tailwind CSS, Axios (`withCredentials: true`), Lucide Icons

---

## 🏛️ Architecture

### Strict Backend MVC Structure
```
backend/
├── index.js                     # Express app initialization, middlewares, routes, DB connection & cron boot
├── uploads/                     # Local storage fallback directory for uploaded item photos
├── src/
│   ├── config/
│   │   ├── db.js                # Mongoose connection with automatic in-memory fallback
│   │   └── cloudinary.js        # Cloudinary SDK v2 configuration
│   ├── models/
│   │   ├── User.js              # User schema (name, email, hashed password with select: false)
│   │   ├── Item.js              # Item schema (GeoJSON Point, 2dsphere index, category, type, status, Cloudinary URL)
│   │   ├── Claim.js             # Claim schema (item ref, claimant ref, message, status: Pending/Approved/Rejected)
│   │   └── Notification.js      # Notification schema (user ref, message, isRead)
│   ├── controllers/
│   │   ├── authController.js    # Register, login, logout (clears cookie), getMe
│   │   ├── itemController.js    # Create item, getItems (Atlas $search + $geoNear + $match pipeline), stats, update, delete
│   │   ├── claimController.js   # Create claim, get item claims, update status (approves & auto-resolves item + Brevo email)
│   │   └── notificationController.js # Get notifications, mark read, mark all read
│   ├── routes/
│   │   ├── authRoutes.js        # /api/auth/*
│   │   ├── itemRoutes.js        # /api/items/*
│   │   ├── claimRoutes.js       # /api/claims/*
│   │   └── notificationRoutes.js# /api/notifications/*
│   ├── middlewares/
│   │   ├── authMiddleware.js    # JWT HttpOnly cookie verification
│   │   ├── validateMiddleware.js# Zod body validation middleware
│   │   ├── turnstileMiddleware.js# Cloudflare Turnstile token validation
│   │   ├── uploadMiddleware.js   # Multer + Cloudinary storage
│   │   ├── rateLimiter.js       # Express rate limiters for auth and API
│   │   └── errorHandler.js      # Centralized error handler
│   ├── validators/
│   │   ├── authValidator.js     # Zod schemas for register/login
│   │   ├── itemValidator.js     # Zod schemas for item creation/update
│   │   └── claimValidator.js    # Zod schemas for claim creation/status update
│   ├── services/
│   │   └── emailService.js      # Brevo SMTP nodemailer transport & claim approval mailer
│   └── utils/
│       └── cronWorker.js        # node-cron hourly matching worker ($geoNear within 10 miles)
└── test/
    └── testRunner.js            # Automated end-to-end integration test suite
```

### Frontend Modular Architecture
```
frontend/
├── src/
│   ├── api/
│   │   ├── axios.js             # Axios client with withCredentials: true
│   │   ├── items.js             # Items API client
│   │   ├── claims.js            # Claims API client
│   │   └── notifications.js     # Notifications API client
│   ├── context/
│   │   └── AuthContext.jsx      # Authentication session & notifications state
│   ├── components/
│   │   ├── Navbar.jsx           # Top navigation with live notification count badge & "Report" CTA
│   │   ├── Footer.jsx           # Architectural and platform footer
│   │   ├── ProtectedRoute.jsx   # Public Read, Private Write router guard preserving location state
│   │   ├── SimpleMap.jsx        # Reusable Leaflet map with HTML5 Geolocation, fallback city & pin dropping
│   │   ├── ItemCard.jsx         # Card preview with type tag, distance badge, and claim CTA
│   │   ├── ClaimModal.jsx       # Modal to submit claim proof and ownership details
│   │   └── NotificationsDropdown.jsx # Dropdown with real-time notifications and mark-all-read
│   └── pages/
│       ├── FeedPage.jsx         # Public feed, fuzzy search, category filter, Near Me toggle, Map view
│       ├── ItemDetailPage.jsx   # Item details, read-only map pin, claim button
│       ├── ReportItemPage.jsx   # Private write: drop map pin, upload image, select category & type
│       ├── DashboardPage.jsx    # Stats (total lost, total found, active items), my items, claim reviews
│       ├── LoginPage.jsx        # Login form with Cloudflare Turnstile CAPTCHA
│       ├── RegisterPage.jsx     # Registration form with Cloudflare Turnstile CAPTCHA
│       └── NotFoundPage.jsx     # 404 handler
```

---

## 📡 API Endpoints

### 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Rate-limited, Cloudflare Turnstile verified, Zod validated. Issues HttpOnly JWT cookie. |
| `POST` | `/api/auth/login` | Public | Rate-limited, Cloudflare Turnstile verified, Zod validated. Issues HttpOnly JWT cookie. |
| `POST` | `/api/auth/logout` | Public | Clears HttpOnly JWT cookie. |
| `GET` | `/api/auth/me` | Private | Returns current authenticated user and unread notification count. |

### 2. Items (`/api/items`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/items` | Public | Public Feed. Uses Aggregation Pipeline with Atlas `$search` for fuzzy keyword matching, `$geoNear` when `lng`/`lat` are provided, and `$match` for category/type/status filters. |
| `GET` | `/api/items/stats` | Public | Returns summary stats: `totalLost`, `totalFound`, `activeItems`, `resolvedItems`. |
| `GET` | `/api/items/:id` | Public | Returns single item details with reporter info and GeoJSON coordinates. |
| `POST` | `/api/items` | Private | Handles Cloudinary image upload and Zod validation. Stores 2dsphere GeoJSON Point. |
| `GET` | `/api/items/user/me` | Private | Returns all items reported by the authenticated user. |
| `PUT` | `/api/items/:id` | Private | Update item details or status (Owner only). |
| `DELETE` | `/api/items/:id` | Private | Delete reported item (Owner only). |

### 3. Claims (`/api/claims`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/claims` | Private | Submit ownership claim with proof. (Users cannot claim their own items). |
| `GET` | `/api/claims/item/:itemId` | Private | Retrieve all claims for an item (Reporter/Owner only). |
| `GET` | `/api/claims/me` | Private | Retrieve claims submitted by the authenticated user. |
| `PUT` | `/api/claims/:id` | Private | Approve/Reject claim (Owner only). Approving automatically updates Item status to **Resolved**, rejects competing claims, creates in-app notification, and dispatches **Brevo SMTP** email. |

### 4. Notifications (`/api/notifications`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Private | Returns user notifications and unread badge count. |
| `PATCH` | `/api/notifications/:id/read` | Private | Marks specific notification as read. |
| `PATCH` | `/api/notifications/read-all` | Private | Marks all user notifications as read. |

---

## ⚙️ Environment Variables

Create a `.env` file in the `backend/` directory:

```env
# Server
PORT=5000
NODE_ENV=development

# Database Connection (auto-falls back to in-memory MongoDB if unconfigured)
MONGODB_URI=mongodb://127.0.0.1:27017/foundit

# Authentication & JWT
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# Cloudflare Turnstile CAPTCHA
# Cloudflare official always-passing dummy keys for local development:
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
DISABLE_TURNSTILE=false

# Cloudinary Image Uploads (falls back to local uploads if empty)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Brevo (Sendinblue) SMTP Configuration
BREVO_SMTP_HOST=smtp-relay.brevo.com
BREVO_SMTP_PORT=587
BREVO_SMTP_USER=
BREVO_SMTP_PASS=
BREVO_SENDER_EMAIL=no-reply@foundit.app

# Frontend URL
FRONTEND_URL=http://localhost:5173
```

---

## 🏃 Running the Application

### 1. Start the Backend Server
```bash
cd backend
npm install
npm run dev # Or: npm start
```
*Backend runs at `http://localhost:5000`.*

### 2. Start the Frontend Development Server
```bash
cd frontend
npm install
npm run dev
```
*Frontend runs at `http://localhost:5173` with proxy configured for `/api` and `/uploads`.*

### 3. Run the Automated Test Suite
```bash
node backend/test/testRunner.js
```
Runs end-to-end integration tests verifying DB connection, user password hashing, GeoJSON Point creation, 2dsphere indexing, geospatial `$geoNear` aggregation pipeline, claim ownership rules, auto-resolve workflow, and the hourly background matching cron worker.
