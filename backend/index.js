import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'path';
import { fileURLToPath } from 'url';

import { connectDB } from './src/config/db.js';
import { initCronWorker } from './src/utils/cronWorker.js';

import { apiLimiter } from './src/middlewares/rateLimiter.js';
import { notFound, errorHandler } from './src/middlewares/errorHandler.js';

import authRoutes from './src/routes/authRoutes.js';
import itemRoutes from './src/routes/itemRoutes.js';
import claimRoutes from './src/routes/claimRoutes.js';
import notificationRoutes from './src/routes/notificationRoutes.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. Security HTTP headers via Helmet
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false, // Allow Leaflet tiles & Cloudinary assets
  })
);

// 2. CORS configuration for HttpOnly cookie credentials
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  })
);

// 3. Body parsers & Cookie parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// 4. Sanitize data against NoSQL query injection (Express 5 compatible)
app.use((req, res, next) => {
  if (req.body) {
    req.body = mongoSanitize.sanitize(req.body);
  }
  if (req.params) {
    req.params = mongoSanitize.sanitize(req.params);
  }
  if (req.query) {
    // In Express 5 req.query is a getter, sanitize keys in-place
    for (const key of Object.keys(req.query)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete req.query[key];
      }
    }
  }
  next();
});

// 5. Rate limiting for general API
app.use('/api', apiLimiter);

// 6. Static files for uploads (fallback when local storage is used)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 7. Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'FoundIt Lost & Found API',
  });
});

// 8. Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/notifications', notificationRoutes);

// 9. Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Port 5001 avoids conflict with macOS AirPlay Receiver on port 5000
const PORT = process.env.PORT || 5001;

// Start database and server
const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`[Server] FoundIt API server running on http://localhost:${PORT}`);
    });

    // Initialize hourly background cron worker
    initCronWorker();
  } catch (err) {
    console.error('[Server] Critical startup error:', err.message);
    process.exit(1);
  }
};

startServer();

export default app;
