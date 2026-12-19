import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { execSync } from 'child_process';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const WEBSITE_TIMEZONE = process.env.TIMEZONE || 'America/New_York';

// Setup uploads folder in backend and sync with frontend/public/uploads
const backendUploadsDir = path.join(__dirname, 'uploads');
const frontendUploadsDir = path.join(__dirname, '..', 'frontend', 'public', 'uploads');

if (!fs.existsSync(backendUploadsDir)) {
  fs.mkdirSync(backendUploadsDir, { recursive: true });
}
if (!fs.existsSync(frontendUploadsDir)) {
  fs.mkdirSync(frontendUploadsDir, { recursive: true });
}

// Multer storage for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, backendUploadsDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const cleanName = (file.originalname || 'image')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    const ext = path.extname(file.originalname) || '.webp';
    cb(null, `upload_${timestamp}_${cleanName}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Middleware
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://entrepreneur-clone-topaz.vercel.app',
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
const rateBuckets = new Map();
const createRateLimiter = (limit, windowMs) => (req, res, next) => {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').toString().split(',')[0].trim();
  const key = `${req.path}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (entry.count >= limit) {
    return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  }
  entry.count += 1;
  return next();
};
app.use('/api/auth', createRateLimiter(20, 15 * 60 * 1000));
app.use('/api/contact', createRateLimiter(15, 10 * 60 * 1000));
app.use('/api/advertise-leads', createRateLimiter(15, 10 * 60 * 1000));
app.use('/api/newsletter', createRateLimiter(20, 10 * 60 * 1000));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static uploads serving
app.use('/uploads', express.static(backendUploadsDir));
app.use('/uploads', express.static(frontendUploadsDir));

// MySQL Connection Pool for XAMPP entreprenuer_db
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'entreprenuer_db',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// Format date in website timezone
function formatPublicationDate(input) {
  if (!input) return '';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (isNaN(d.getTime())) return String(input);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: WEBSITE_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).format(d);
}

// Slugify helper
function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Placement capacity limits
const PLACEMENT_LIMITS = {
  latest_news: 9,
  hero_section: 8,
  hero_section_2: 1,
  trending_news: 5,
};

async function handlePlacementAssignment(articleId, placement, status) {
  const normPlacement = (placement || 'none').toLowerCase().trim();
  const normStatus = (status || 'published').toLowerCase().replace(/\s+/g, '_');

  if (normStatus !== 'published' || normPlacement === 'none' || !normPlacement) {
    await pool.query('UPDATE articles SET placement_order = NULL WHERE id = ?', [articleId]);
    return;
  }

  const limit = PLACEMENT_LIMITS[normPlacement];
  if (!limit) return;

  // 1. Shift all existing articles with this placement down by 1 position (order = order + 1)
  await pool.query(
    'UPDATE articles SET placement_order = COALESCE(placement_order, 1) + 1 WHERE LOWER(COALESCE(placement, "none")) = ? AND id != ?',
    [normPlacement, articleId]
  );

  // 2. Assign position 1 to the newly assigned article
  await pool.query(
    'UPDATE articles SET placement = ?, placement_order = 1 WHERE id = ?',
    [normPlacement, articleId]
  );

  // 3. Overflow: Any article that moved beyond capacity is automatically removed from homepage placement
  await pool.query(
    'UPDATE articles SET placement = "none", placement_order = NULL WHERE LOWER(COALESCE(placement, "none")) = ? AND placement_order > ?',
    [normPlacement, limit]
  );
}

// ============================================================================
// 1. HEALTH & DATABASE STATUS
// ============================================================================
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 as status, DATABASE() as db');
    const dbName = rows[0]?.db || 'entreprenuer_db';
    const [tables] = await pool.query(`
      SELECT TABLE_NAME as name, TABLE_ROWS as \`rows\`
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
    `, [dbName]);

    res.json({
      status: 'healthy',
      connected: true,
      database: dbName,
      mysql_server: '127.0.0.1:3306 (XAMPP)',
      tables,
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      connected: false,
      message: error.message,
    });
  }
});

app.get('/api/db-status', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 as status, DATABASE() as db');
    const dbName = rows[0]?.db || 'entreprenuer_db';
    const [tables] = await pool.query(`
      SELECT TABLE_NAME as name, TABLE_ROWS as \`rows\`
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
    `, [dbName]);

    res.json({
      connected: true,
      message: `Successfully connected to MySQL database: ${dbName}`,
      database: dbName,
      tables,
    });
  } catch (error) {
    res.json({
      connected: false,
      message: error.message || 'Database connection error',
    });
  }
});

// ============================================================================
// 2. ADMIN STATS & USERS DESK
// ============================================================================
app.get('/api/admin/stats', async (req, res) => {
  try {
    let pendingCount = 0;
    let publishedCount = 0;
    let subscribersCount = 0;
    let usersCount = 0;

    try {
      const [pRows] = await pool.query(
        'SELECT COUNT(*) as c FROM articles WHERE LOWER(COALESCE(status, "published")) = "pending_review" OR LOWER(COALESCE(status, "published")) = "pending review"'
      );
      if (pRows?.[0]) pendingCount = Number(pRows[0].c || 0);
    } catch (e) {}

    try {
      const [pubRows] = await pool.query(
        'SELECT COUNT(*) as c FROM articles WHERE LOWER(COALESCE(status, "published")) = "published"'
      );
      if (pubRows?.[0]) publishedCount = Number(pubRows[0].c || 0);
    } catch (e) {}

    try {
      const [subRows] = await pool.query('SELECT COUNT(*) as c FROM subscribers');
      if (subRows?.[0]) subscribersCount = Number(subRows[0].c || 0);
    } catch (e) {}

    try {
      const [uRows] = await pool.query('SELECT COUNT(*) as c FROM users');
      if (uRows?.[0]) usersCount = Number(uRows[0].c || 0);
    } catch (e) {}

    res.json({
      success: true,
      stats: {
        activeReviews: pendingCount,
        completedReleases: publishedCount,
        newsletterSubs: subscribersCount,
        totalUsers: usersCount,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      stats: { activeReviews: 0, completedReleases: 0, newsletterSubs: 0, totalUsers: 0 },
    });
  }
});

app.get('/api/admin/users', async (req, res) => {
  try {
    const [dbUsers] = await pool.query(
      'SELECT id, name, email, role, avatar, created_at as createdAt FROM users ORDER BY id ASC'
    );
    res.json({ success: true, count: dbUsers.length, users: dbUsers });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/admin/users', async (req, res) => {
  try {
    const { id, name, email, originalEmail, role, password } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: 'Email is required.' });
    }
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const lookupEmail = String(originalEmail || email).trim().toLowerCase();
    const cleanRole = String(role || 'reader').toLowerCase().trim();

    if (password && String(password).trim().length > 0) {
      const passwordHash = await bcrypt.hash(String(password).trim(), 10);
      await pool.query(
        'UPDATE users SET name = ?, email = ?, role = ?, writer_name = ?, password_hash = ? WHERE LOWER(email) = ?',
        [cleanName, cleanEmail, cleanRole, cleanName, passwordHash, lookupEmail]
      );
    } else {
      await pool.query(
        'UPDATE users SET name = ?, email = ?, role = ?, writer_name = ? WHERE LOWER(email) = ?',
        [cleanName, cleanEmail, cleanRole, cleanName, lookupEmail]
      );
    }

    res.json({ success: true, message: 'User updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// SHORTS & REELS API
// ============================================================================
app.get('/api/shorts', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, slot_number as slotNumber, title, video_url as videoUrl, platform, thumbnail_url as thumbnailUrl, duration, status FROM shorts_reels ORDER BY slot_number ASC'
    );
    res.json({ success: true, data: rows || [], total: (rows || []).length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

function sanitizeVideoUrl(rawInput) {
  if (!rawInput) return '';
  let str = String(rawInput).trim();
  const httpMatches = str.match(/https?:\/\/[^\s]+/gi);
  if (httpMatches && httpMatches.length > 0) {
    str = httpMatches[0];
    const secondHttpIdx = str.indexOf('http', 4);
    if (secondHttpIdx !== -1) {
      str = str.slice(0, secondHttpIdx);
    }
  }
  str = str.trim();
  if (!str.startsWith('http://') && !str.startsWith('https://')) {
    str = `https://${str}`;
  }
  try {
    const urlObj = new URL(str);
    const host = urlObj.hostname.toLowerCase();
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      const vidMatch = str.match(/(?:shorts\/|v=|youtu\.be\/|\/v\/|embed\/)([a-zA-Z0-9_-]{11})/);
      if (vidMatch && vidMatch[1]) {
        return `https://www.youtube.com/shorts/${vidMatch[1]}`;
      }
    }
    if (host.includes('instagram.com') || host.includes('instagr.am')) {
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const reelIdx = parts.findIndex(p => p === 'reel' || p === 'reels' || p === 'p');
      if (reelIdx !== -1 && parts[reelIdx + 1]) {
        return `https://www.instagram.com/reel/${parts[reelIdx + 1]}/`;
      }
    }
    // Facebook: handle /share/r/{id} or /reel/{id}
    if (host.includes('facebook.com') || host.includes('fb.watch')) {
      if (urlObj.pathname.includes('/share/r/')) {
        return `https://www.facebook.com${urlObj.pathname}`;
      }
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const reelIdx = parts.findIndex(p => p === 'reel' || p === 'reels');
      if (reelIdx !== -1 && parts[reelIdx + 1]) {
        return `https://www.facebook.com/reel/${parts[reelIdx + 1]}/`;
      }
      return urlObj.toString();
    }
    if (host.includes('rumble.com')) {
      const parts = urlObj.pathname.split('/').filter(Boolean);
      return `https://rumble.com/${parts.join('/')}`;
    }
    return urlObj.toString();
  } catch {
    return str;
  }
}

app.post('/api/shorts', async (req, res) => {
  try {
    const { slotNumber = 1, title, videoUrl, platform = 'YouTube Shorts', thumbnailUrl = '', duration = '0:45', status = 'active' } = req.body;
    if (!title || !videoUrl) {
      return res.status(400).json({ success: false, error: 'Title and Video URL are required.' });
    }
    const cleanVideoUrl = sanitizeVideoUrl(videoUrl);
    const slot = Math.min(Math.max(1, Number(slotNumber) || 1), 12);
    await pool.query(
      `INSERT INTO shorts_reels (slot_number, title, video_url, platform, thumbnail_url, duration, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         video_url = VALUES(video_url),
         platform = VALUES(platform),
         thumbnail_url = VALUES(thumbnail_url),
         duration = VALUES(duration),
         status = VALUES(status)`,
      [slot, title.trim(), cleanVideoUrl, platform, thumbnailUrl.trim(), duration.trim(), status]
    );
    res.json({ success: true, message: `Short & Reel saved to Slot #${slot}` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/shorts', async (req, res) => {
  try {
    const { slot, id } = req.query;
    if (slot) {
      await pool.query('DELETE FROM shorts_reels WHERE slot_number = ?', [Number(slot)]);
    } else if (id) {
      await pool.query('DELETE FROM shorts_reels WHERE id = ?', [Number(id)]);
    } else {
      return res.status(400).json({ success: false, error: 'Slot number or ID required.' });
    }
    res.json({ success: true, message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Auto-fetch Short/Reel metadata (Title, Thumbnail, Duration, Platform)
app.get('/api/shorts/metadata', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ success: false, error: 'URL is required' });
    }

    let title = '';
    let thumbnail = '';
    let duration = '0:45';
    let platform = 'YouTube Shorts';

    const lower = rawUrl.toLowerCase();
    if (lower.includes('youtube') || lower.includes('youtu.be')) {
      platform = 'YouTube Shorts';
      const ytMatch = rawUrl.match(/(?:shorts\/|v=|youtu\.be\/|\/v\/|embed\/)([a-zA-Z0-9_-]{11})/);
      if (ytMatch && ytMatch[1]) {
        const vidId = ytMatch[1];
        thumbnail = `https://img.youtube.com/vi/${vidId}/oar2.jpg`;
        // Check if oar2 (9:16 native Shorts portrait thumbnail) exists
        try {
          const testRes = await fetch(`https://img.youtube.com/vi/${vidId}/oar2.jpg`, { method: 'HEAD', signal: AbortSignal.timeout(2000) });
          if (!testRes.ok) {
            thumbnail = `https://img.youtube.com/vi/${vidId}/hqdefault.jpg`;
          }
        } catch {
          thumbnail = `https://img.youtube.com/vi/${vidId}/hqdefault.jpg`;
        }
      }
      try {
        const oembedRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`);
        if (oembedRes.ok) {
          const oembedData = await oembedRes.json();
          if (oembedData?.title) title = oembedData.title;
          if (!thumbnail && oembedData?.thumbnail_url) thumbnail = oembedData.thumbnail_url;
        }
      } catch (e) {}
    } else if (lower.includes('rumble')) {
      platform = 'Rumble Video';
    } else if (lower.includes('instagram')) {
      platform = 'Instagram Reel';
    } else if (lower.includes('facebook') || lower.includes('fb.watch')) {
      platform = 'Facebook Reel';
    }

    // Attempt to fetch OpenGraph tags if title or thumbnail is missing
    if (!title || !thumbnail || platform !== 'YouTube Shorts') {
      try {
        const pageRes = await fetch(rawUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(3500),
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          if (!title) {
            const ogTitle = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
                            html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i) ||
                            html.match(/<title[^>]*>([^<]+)<\/title>/i);
            if (ogTitle && ogTitle[1]) {
              title = ogTitle[1]
                .replace(/&amp;/g, '&')
                .replace(/&#39;/g, "'")
                .replace(/&quot;/g, '"')
                .replace(/\|.*$/g, '')
                .replace(/-.*$/g, '')
                .trim();
            }
          }

          if (!thumbnail) {
            const ogImg = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
                          html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
            if (ogImg && ogImg[1]) {
              thumbnail = ogImg[1].replace(/&amp;/g, '&').trim();
            }
          }

          const durMatch = html.match(/<meta[^>]*property=["']og:video:duration["'][^>]*content=["']([^"']+)["']/i);
          if (durMatch && durMatch[1]) {
            const secs = parseInt(durMatch[1], 10);
            if (!isNaN(secs) && secs > 0) {
              const mins = Math.floor(secs / 60);
              const rem = secs % 60;
              duration = `${mins}:${rem < 10 ? '0' : ''}${rem}`;
            }
          }
        }
      } catch (e) {}
    }

    // Smart title extraction for Instagram and Facebook
    if (lower.includes('instagram') || lower.includes('instagr.am')) {
      platform = 'Instagram Reel';
      duration = '0:30';
      // Extract creator or reel code: instagram.com/reel/C8_Highlight/ or instagram.com/username/reel/...
      try {
        const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
        const parts = parsed.pathname.split('/').filter(Boolean);
        const reelIdx = parts.findIndex(p => p === 'reel' || p === 'reels' || p === 'p');
        if (reelIdx !== -1 && parts[reelIdx + 1]) {
          const code = parts[reelIdx + 1];
          const creator = reelIdx > 0 ? parts[reelIdx - 1] : '';
          if (creator && creator !== 'instagram' && creator.length > 2) {
            title = `${creator.charAt(0).toUpperCase() + creator.slice(1)} • Instagram Reel`;
          } else {
            const cleanCode = code.replace(/[-_]+/g, ' ').trim();
            title = `Instagram Reel (${cleanCode})`;
          }
        }
      } catch (e) {}
    } else if (lower.includes('facebook') || lower.includes('fb.watch') || lower.includes('fb.com')) {
      platform = 'Facebook Reel';
      duration = '0:45';
      try {
        const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
        const parts = parsed.pathname.split('/').filter(Boolean);
        const reelIdx = parts.findIndex(p => p === 'reel' || p === 'reels');
        if (reelIdx !== -1 && parts[reelIdx + 1]) {
          title = `Facebook Reel • ${parts[reelIdx + 1]}`;
        } else if (parsed.searchParams.get('v')) {
          title = `Facebook Video • ${parsed.searchParams.get('v')}`;
        }
      } catch (e) {}
    }

    // Slug-based fallback for title if still empty or generic placeholder
    if (!title || title.toLowerCase() === 'instagram' || title.toLowerCase().includes('login') || title.toLowerCase() === 'facebook' || title.toLowerCase().includes('discover popular videos')) {
      try {
        const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
        const pathSegments = parsed.pathname.split('/').filter(Boolean);
        const lastSegment = pathSegments.pop() || '';
        const cleanSlug = lastSegment
          .replace(/\.html?$/i, '')
          .replace(/^v[0-9a-z]+-/i, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        if (cleanSlug.length > 2 && !cleanSlug.toLowerCase().includes('reel') && !/^\d+$/.test(cleanSlug)) {
          title = cleanSlug
            .split(' ')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
        }
      } catch (e) {}
    }

    const PLATFORM_VIDEO_PRESETS = {
      rumble: [
        { keywords: ['flight', 'airport', 'plane', 'aviation', 'travel', 'shutdown'], thumbnail: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['nvidia', 'deepseek', 'ai', 'chip', 'tech', 'investigation', 'robot', 'superintelligence'], thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['boxer', 'boxing', 'fight', 'weight', 'george', 'francis', 'match', 'fitness'], thumbnail: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['salah', 'egypt', 'football', 'soccer', 'goal', 'world cup', 'arsenal', 'premier', 'league'], thumbnail: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['referee', 'dean', 'card', 'foul', 'var', 'decision', 'sports'], thumbnail: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['transfer', 'deadline', 'villa', 'everton', 'balogun', 'money', 'deal', 'million', 'football'], thumbnail: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['court', 'hearing', 'legal', 'supreme', 'law', 'justice', 'judge'], thumbnail: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['market', 'fed', 'rate', 'interest', 'finance', 'economy', 'stock', 'investing'], thumbnail: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['news', 'politics', 'stormont', 'budget', 'government', 'report'], thumbnail: 'https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?w=800&auto=format&fit=crop&q=80' },
      ],
      instagram: [
        { keywords: ['fashion', 'beauty', 'makeup', 'style', 'model', 'dress', 'cosmetics'], thumbnail: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['creator', 'lifestyle', 'vlog', 'daily', 'coffee', 'morning', 'routine'], thumbnail: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['fitness', 'workout', 'gym', 'training', 'healthy', 'diet'], thumbnail: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['business', 'startup', 'entrepreneur', 'office', 'career', 'founder'], thumbnail: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['travel', 'nature', 'explore', 'city', 'vacation', 'destination'], thumbnail: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['tech', 'ai', 'gadget', 'coding', 'software', 'future'], thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80' },
      ],
      facebook: [
        { keywords: ['community', 'family', 'story', 'local', 'event', 'share', 'people'], thumbnail: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['interview', 'podcast', 'show', 'talk', 'discussion', 'leader'], thumbnail: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['cooking', 'food', 'recipe', 'kitchen', 'restaurant', 'chef'], thumbnail: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['business', 'finance', 'company', 'economy', 'money', 'growth'], thumbnail: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&auto=format&fit=crop&q=80' },
        { keywords: ['sports', 'match', 'game', 'play', 'team', 'athlete'], thumbnail: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop&q=80' },
      ],
    };

    function getPresetThumbnail(plat, seedText) {
      const pLower = (plat || '').toLowerCase();
      let key = 'rumble';
      if (pLower.includes('instagram')) key = 'instagram';
      else if (pLower.includes('facebook')) key = 'facebook';
      const list = PLATFORM_VIDEO_PRESETS[key] || PLATFORM_VIDEO_PRESETS.rumble;
      const lower = (seedText || '').toLowerCase();
      for (const item of list) {
        if (item.keywords.some((kw) => lower.includes(kw))) {
          return item.thumbnail;
        }
      }
      let hash = 0;
      for (let i = 0; i < seedText.length; i++) {
        hash = (hash << 5) - hash + seedText.charCodeAt(i);
        hash |= 0;
      }
      return list[Math.abs(hash) % list.length].thumbnail;
    }

    if (!thumbnail || thumbnail.endsWith('.svg') || thumbnail.startsWith('/images/shorts-reels/reel_')) {
      if (platform.includes('YouTube')) {
        thumbnail = thumbnail || 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&auto=format&fit=crop&q=80';
      } else {
        thumbnail = getPresetThumbnail(platform, title || rawUrl);
      }
    }
    if (!title || title.toLowerCase() === 'instagram' || title.toLowerCase().includes('login') || title.toLowerCase() === 'facebook' || title.toLowerCase().includes('discover popular videos')) {
      title = `${platform} Highlight Story`;
    }

    res.json({
      success: true,
      title,
      thumbnail,
      duration,
      platform,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// 3. CATEGORIES & AUTHORS
// ============================================================================
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY id ASC');
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const KNOWN_AUTHOR_PROFILES = {
  'sherin-shibu': {
    avatar: '/images/sherin-shibu.jpg',
    role: 'Business News Reporter',
    bio: 'Sherin Shibu is a business news reporter at United States Today. She previously worked for PCMag, Business Insider, and specializes in business trends, consumer technology, and entrepreneurship. Columbia University graduate.',
    linkedin: 'https://www.linkedin.com/in/sherin-shibu',
  },
  'scott-smrkovski': {
    avatar: '/images/home-hero/author-scott.png',
    role: 'Executive Contributor',
    bio: 'Scott Smrkovski is a serial founder, angel investor, and executive contributor specializing in capital efficiency, venture scaling, and founder operational frameworks.',
    linkedin: 'https://www.linkedin.com/in/scott-smrkovski',
  },
  'amanda-breen': {
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=400&auto=format&fit=crop',
    role: 'Senior Features Editor',
    bio: 'Amanda Breen is a senior features editor at United States Today covering wellness, workplace culture, and consumer innovation.',
    linkedin: 'https://www.linkedin.com/in/amanda-breen',
  },
  'dylan-candice-odulio': {
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400&auto=format&fit=crop',
    role: 'News Reporter, United States Today',
    bio: 'Dylan Candice Odulio is a culture, consumer retail, and breaking news reporter at United States Today, covering viral retail trends, corporate strategy, and modern brand controversies.',
    linkedin: 'https://www.linkedin.com/in/dylan-candice-odulio',
  },
  'jason-feifer': {
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&auto=format&fit=crop',
    role: 'Editor in Chief',
    bio: 'Jason Feifer is the Editor in Chief of United States Today magazine, podcast host, and author of Build for Tomorrow. He helps entrepreneurs and modern professionals adapt to change and build future-proof businesses.',
    linkedin: 'https://www.linkedin.com/in/jasonfeifer',
  },
  'ben-angel': {
    avatar: '/images/more-author-2.jpg',
    role: 'Bestselling Author & Contributor',
    bio: "Ben Angel is the author of 'Unstoppable: A 90-Day Plan to Biohack Your Mind and Body for Success'. He has helped thousands of entrepreneurs maximize their cognitive performance and productivity.",
    linkedin: 'https://www.linkedin.com/in/benangel',
  },
  'aytekin-tank': {
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&auto=format&fit=crop',
    role: 'Founder & CEO of Jotform',
    bio: 'Aytekin Tank is the founder and CEO of Jotform and author of Automate Your Busywork. He writes about productivity, tech, and bootstrapping businesses.',
    linkedin: 'https://www.linkedin.com/in/aytekintank',
  },
  'terry-rice': {
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=400&auto=format&fit=crop',
    role: 'Business Consultant & Speaker',
    bio: 'Terry Rice is a business development consultant and podcast host helping solopreneurs build thriving digital enterprises.',
    linkedin: 'https://www.linkedin.com/in/terry-rice4',
  },
  'samra-thsaneem': {
    avatar: '/uploads/upload_1795317297120_modern-muslim-woman-hijab-office-room_285396-11089.webp',
    role: 'Staff Writer',
    bio: 'Executive business contributor at United States Today.',
    linkedin: 'https://www.linkedin.com/in/fathima-samra-8823b634a',
  },
  'samra': {
    avatar: '/uploads/upload_1795317297120_modern-muslim-woman-hijab-office-room_285396-11089.webp',
    role: 'Staff Writer',
    bio: 'Executive business contributor at United States Today.',
    linkedin: 'https://www.linkedin.com/in/fathima-samra-8823b634a',
  },
  'mita-mallick': {
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=300&auto=format&fit=crop',
    role: 'Executive Contributor',
    bio: 'Mita Mallick is a corporate change-maker and author of the Wall Street Journal and USA Today bestseller, Reimagine Inclusion: Debunking 13 Myths to Transform Your Workplace.',
    linkedin: 'https://www.linkedin.com/in/mita-mallick-22103b4',
  },
  'dean-guida': {
    avatar: '/images/more-author-1.jpg',
    role: 'Contributor & Tech CEO',
    bio: "Dean Guida is the founder and CEO of Infragistics, a global software company providing tools and solutions to accelerate application design and development.",
    linkedin: 'https://www.linkedin.com/in/deanguida',
  },
  'rob-aquino': {
    avatar: '/images/more-author-3.jpg',
    role: 'CEO & Business Strategist',
    bio: 'Rob Aquino is the CEO of JBS Corp, specializing in corporate strategy, organizational scaling, and executive leadership development across growth-stage enterprises.',
    linkedin: 'https://www.linkedin.com/in/robaquino',
  },
  'molly-cavanah': {
    avatar: '/images/more-author-4.jpg',
    role: 'Growth Executive & Analyst',
    bio: 'Molly Cavanah is a seasoned growth executive with extensive experience leading revenue operations, user acquisition, and predictive data analytics for venture-backed tech companies.',
    linkedin: 'https://www.linkedin.com/in/mollycavanah',
  },
  'benjamin-ahmed': {
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400&auto=format&fit=crop',
    role: 'Consumer Tech Reporter',
    bio: 'Benjamin Ahmed is a technology journalist covering consumer hardware, smart home ecosystems, AI assistants, and enterprise product roadmaps at United States Today.',
    linkedin: 'https://www.linkedin.com/in/benjamin-ahmed',
  },
  'staff-contributor': {
    avatar: '/images/author-sherin.png',
    role: 'Editorial Desk',
    bio: 'United States Today editorial desk covering breaking market trends, corporate strategy, and executive leadership.',
    linkedin: 'https://www.linkedin.com',
  },
};

app.get('/api/authors', async (req, res) => {
  try {
    // Fetch all real workspace users: writers, admin, default admin, and readers
    const [realUsers] = await pool.query(`
      SELECT id, name, email, role, avatar, writer_name, bio, linkedin_url, created_at 
      FROM users 
      WHERE name NOT IN ('writer', 'writer account') AND email NOT LIKE '%placeholder%'
      ORDER BY 
        CASE 
          WHEN role = 'writer' THEN 1 
          WHEN email = 'akramyoonos006@gmail.com' THEN 2
          WHEN role = 'admin' THEN 3
          ELSE 4 
        END, 
        id ASC
    `);

    // Count published articles per author
    const [articleCounts] = await pool.query(`
      SELECT author_name, COUNT(*) as count 
      FROM articles 
      WHERE author_name IS NOT NULL AND author_name != ''
      GROUP BY author_name
    `);
    const countMap = new Map();
    articleCounts.forEach((r) => {
      countMap.set(String(r.author_name).toLowerCase().trim(), Number(r.count));
    });

    const authorsList = realUsers.map((u) => {
      const displayName = u.writer_name || u.name;
      const cleanEmail = (u.email || '').toLowerCase().trim();
      const isDefaultAdmin = cleanEmail === 'akramyoonos006@gmail.com';
      const roleLower = (u.role || 'reader').toLowerCase().trim();

      // Ensure unique slug for every user (e.g. distinguishing writer vs reader Samra Thasneem)
      let cleanSlug = slugify(displayName);
      if (cleanEmail === 'samrathasneem20@gmail.com') {
        cleanSlug = 'samra-thasneem-reader';
      } else if (cleanEmail === 'admin@gmail.com') {
        cleanSlug = 'samra-admin-user';
      } else if (cleanEmail === 'fathimasamra200305@gmail.com') {
        cleanSlug = 'samra-admin';
      }

      let roleDisplay = 'Staff Writer';
      let badgeDisplay = 'United States Today Staff';
      if (isDefaultAdmin) {
        roleDisplay = 'Default Administrator';
        badgeDisplay = 'United States Today Staff';
      } else if (roleLower === 'admin') {
        roleDisplay = 'Administrator';
        badgeDisplay = 'United States Today Staff';
      } else if (roleLower === 'reader') {
        roleDisplay = 'Reader';
        badgeDisplay = 'Community Member';
      }

      const articleCount = countMap.get(displayName.toLowerCase().trim()) || 0;
      const authorLinkedin = u.linkedin_url && !u.linkedin_url.includes('your-profile')
        ? u.linkedin_url
        : 'https://www.linkedin.com/in/fathima-samra-8823b634a';

      return {
        id: u.id,
        name: displayName,
        slug: cleanSlug,
        role: roleDisplay,
        badge: badgeDisplay,
        avatar: u.avatar || '',
        bio: u.bio || `${displayName} is an active member at United States Today.`,
        linkedinUrl: authorLinkedin,
        email: u.email,
        articleCount,
      };
    });

    res.json({ success: true, count: authorsList.length, data: authorsList });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/authors/:slug', async (req, res) => {
  try {
    const [authors] = await pool.query('SELECT * FROM authors WHERE slug = ?', [req.params.slug]);
    if (authors.length === 0) {
      return res.status(404).json({ success: false, error: 'Author not found' });
    }
    const [articles] = await pool.query(
      'SELECT * FROM articles WHERE author_id = ? ORDER BY id DESC',
      [authors[0].id]
    );
    res.json({
      success: true,
      data: {
        ...authors[0],
        articles,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// 4. ARTICLES API (GET, POST, PUT, DELETE)
// ============================================================================
app.get('/api/articles', async (req, res) => {
  try {
    const { category, author, status, slug, placement, search, counts, page = 1, limit = 20 } = req.query;

    // Status counts for Writer / Admin dashboard tabs
    if (counts === 'true') {
      const [countsRows] = await pool.query(
        'SELECT COALESCE(status, "published") as status, COUNT(*) as count FROM articles GROUP BY COALESCE(status, "published")'
      );
      const countsMap = {
        modified: 0,
        published: 0,
        draft: 0,
        pending_review: 0,
        rejected: 0,
        trash: 0,
      };
      if (Array.isArray(countsRows)) {
        countsRows.forEach((r) => {
          const s = String(r.status).toLowerCase().replace(/\s+/g, '_');
          countsMap[s] = (countsMap[s] || 0) + (Number(r.count) || 0);
        });
      }
      try {
        const [modRows] = await pool.query(
          'SELECT COUNT(*) as c FROM articles WHERE LOWER(status) = "modified" OR (updated_at > created_at AND LOWER(status) != "trash")'
        );
        if (modRows?.[0] && Number(modRows[0].c) > 0) {
          countsMap.modified = Number(modRows[0].c);
        }
      } catch (e) {}
      return res.json({ success: true, counts: countsMap });
    }

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (category) {
      whereClause += ' AND a.category_name = ?';
      params.push(category);
    }
    if (author) {
      whereClause += ' AND a.author_name = ?';
      params.push(author);
    }
    if (status) {
      const s = status.toLowerCase().replace(/\s+/g, '_');
      if (s === 'modified') {
        whereClause += ' AND (LOWER(COALESCE(a.status, "published")) = "modified" OR (a.updated_at > a.created_at AND LOWER(COALESCE(a.status, "published")) != "trash"))';
      } else if (s === 'pending_review') {
        whereClause += ' AND (LOWER(COALESCE(a.status, "published")) = "pending_review" OR LOWER(COALESCE(a.status, "published")) = "pending review")';
      } else {
        whereClause += ' AND LOWER(COALESCE(a.status, "published")) = ?';
        params.push(s);
      }
    }
    if (slug) {
      whereClause += ' AND (a.slug = ? OR a.id = ?)';
      params.push(slug, slug);
    }
    if (placement) {
      const p = placement.toLowerCase().trim();
      if (p === 'none') {
        whereClause += ' AND (a.placement IS NULL OR LOWER(a.placement) = "none" OR a.placement = "")';
      } else {
        whereClause += ' AND LOWER(COALESCE(a.placement, "none")) = ?';
        params.push(p);
      }
    }
    if (search) {
      whereClause += ' AND (a.title LIKE ? OR a.excerpt LIKE ? OR a.author_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [countRows] = await pool.query(`SELECT COUNT(*) as total FROM articles a ${whereClause}`, params);
    const total = Number(countRows[0]?.total) || 0;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(Number(limit) || 20, 200);
    const offset = (pageNum - 1) * limitNum;

    let orderBy = 'ORDER BY COALESCE(a.updated_at, a.published_at, a.created_at) DESC, a.id DESC';
    if (placement && placement.toLowerCase().trim() !== 'none') {
      orderBy = 'ORDER BY COALESCE(a.placement_order, 999) ASC, COALESCE(a.updated_at, a.published_at, a.created_at) DESC, a.id DESC';
    }

    const selectSql = `
      SELECT 
        a.id,
        a.slug,
        a.title,
        a.category_name as category,
        a.author_name as authorName,
        a.editor,
        a.date,
        a.published_at as publishedAt,
        a.read_time as readTime,
        a.excerpt,
        a.content,
        a.image_url as imageUrl,
        a.image_aspect as imageAspect,
        a.views,
        a.placement,
        a.placement_order as placementOrder,
        COALESCE(a.status, 'published') as status,
        a.rejection_reason as rejectionReason,
        a.reviewer_notes as reviewerNotes,
        a.tags,
        a.card_summary as cardSummary,
        a.focus_keyword as focusKeyword,
        a.meta_description as metaDescription,
        a.sub_categories as subCategories,
        a.targeted_emails as targetedEmails,
        COALESCE(a.broadcast_newsletter, 1) as broadcastNewsletter,
        a.created_at as createdAt,
        a.updated_at as updatedAt,
        COALESCE(u.writer_name, u.name, au.name, a.author_name) as author_full_name,
        COALESCE(u.avatar, au.avatar) as author_avatar,
        COALESCE(u.role, au.role) as author_role,
        au.badge as author_badge,
        COALESCE(u.bio, au.bio) as author_bio,
        COALESCE(u.linkedin_url, au.linkedin_url) as author_linkedin
      FROM articles a
      LEFT JOIN authors au ON a.author_id = au.id
      LEFT JOIN users u ON u.id = (
        SELECT u2.id FROM users u2 
        WHERE (a.author_id IS NOT NULL AND a.author_id = u2.id) 
           OR (a.author_name IS NOT NULL AND a.author_name != '' AND (
              LOWER(TRIM(u2.name)) = LOWER(TRIM(a.author_name)) 
              OR LOWER(TRIM(COALESCE(u2.writer_name, ''))) = LOWER(TRIM(a.author_name))
              OR LOWER(TRIM(u2.name)) LIKE CONCAT('%', LOWER(TRIM(a.author_name)), '%')
              OR LOWER(TRIM(a.author_name)) LIKE CONCAT('%', LOWER(TRIM(u2.name)), '%')
           ))
        ORDER BY CASE WHEN u2.role = 'writer' THEN 0 WHEN u2.role = 'admin' THEN 1 ELSE 2 END, u2.id ASC 
        LIMIT 1
      )
      ${whereClause}
      ${orderBy}
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(selectSql, [...params, limitNum, offset]);

    const formatted = rows.map((r) => {
      const authorName = r.authorName || r.author_full_name || 'Staff Contributor';
      const cleanSlug = String(authorName).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const profile = KNOWN_AUTHOR_PROFILES[cleanSlug] || KNOWN_AUTHOR_PROFILES[cleanSlug.replace(/-+/g, '')] || (cleanSlug.includes('samra') ? KNOWN_AUTHOR_PROFILES['samra-thsaneem'] : null);
      const authorAvatar = (r.author_avatar && !r.author_avatar.includes('user-avatar-butterfly'))
        ? r.author_avatar
        : (profile?.avatar || '/images/author-sherin.png');
      const authorBio = r.author_bio || profile?.bio || `${authorName} is an active contributor at United States Today.`;
      const authorRole = r.author_role || profile?.role || 'Staff Contributor';
      const formattedDate = formatPublicationDate(r.publishedAt || r.date || r.createdAt);
      const rawLinkedin = r.author_linkedin || '';
      const resolvedLinkedin = (rawLinkedin && !rawLinkedin.includes('your-profile') && rawLinkedin !== 'https://www.linkedin.com/in/fathima-samra')
        ? rawLinkedin
        : (profile?.linkedin || (cleanSlug.includes('samra') ? 'https://www.linkedin.com/in/fathima-samra-8823b634a' : 'https://www.linkedin.com'));

      return {
        id: r.slug || String(r.id),
        dbId: r.id,
        slug: r.slug || String(r.id),
        title: r.title,
        category: r.category || 'Business News',
        editor: r.editor || 'AMANDA BREEN',
        date: formattedDate || r.date,
        publishedAt: r.publishedAt,
        readTime: r.readTime || '1 min read',
        excerpt: r.excerpt || '',
        content: r.content || '',
        imageUrl: r.imageUrl || '/images/topic-hero-leaders.jpg',
        imageAspect: r.imageAspect || 'wide',
        views: String(r.views || 0),
        placement: r.placement || 'none',
        placementOrder: r.placementOrder,
        status: r.status,
        rejectionReason: r.rejectionReason,
        reviewerNotes: r.reviewerNotes,
        tags: r.tags || '',
        cardSummary: r.cardSummary || r.excerpt || '',
        focusKeyword: r.focusKeyword || '',
        metaDescription: r.metaDescription || '',
        subCategories: r.subCategories || '',
        targetedEmails: (() => {
          if (!r.targetedEmails) return [];
          try {
            const parsed = JSON.parse(r.targetedEmails);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return String(r.targetedEmails).split(',').map((s) => s.trim()).filter(Boolean);
          }
        })(),
        broadcastToSubscribers: r.broadcastNewsletter === undefined ? true : Boolean(Number(r.broadcastNewsletter)),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        author: {
          name: authorName,
          avatar: authorAvatar,
          title: authorRole,
          bio: authorBio,
          linkedinUrl: resolvedLinkedin,
        },
      };
    });

    res.json({
      success: true,
      source: 'database',
      count: formatted.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      hasMore: offset + formatted.length < total,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Single article detail
app.get('/api/articles/:slug', async (req, res) => {
  try {
    const slug = req.params.slug;
    const [rows] = await pool.query(`
      SELECT a.*, au.name as author_full_name, au.avatar as author_avatar, au.role as author_role, au.bio as author_bio
      FROM articles a
      LEFT JOIN authors au ON a.author_id = au.id
      WHERE a.slug = ? OR a.id = ?
      LIMIT 1
    `, [slug, slug]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Article not found' });
    }

    // Increment views
    await pool.query('UPDATE articles SET views = views + 1 WHERE id = ?', [rows[0].id]);

    const r = rows[0];
    res.json({
      success: true,
      data: {
        id: r.slug || String(r.id),
        dbId: r.id,
        slug: r.slug,
        title: r.title,
        category: r.category_name,
        excerpt: r.excerpt,
        content: r.content,
        imageUrl: r.image_url,
        views: r.views + 1,
        status: r.status,
        placement: r.placement,
        placementOrder: r.placement_order,
        date: formatPublicationDate(r.published_at || r.created_at),
        author: {
          name: r.author_name || r.author_full_name || 'Staff Contributor',
          avatar: r.author_avatar || '/images/author-sherin.png',
          role: r.author_role,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create article
app.post('/api/articles', async (req, res) => {
  try {
    const body = req.body;
    const {
      title,
      category,
      authorName,
      excerpt,
      content,
      imageUrl,
      readTime,
      status = 'pending_review',
      placement = 'none',
      tags = '',
      cardSummary = '',
      focusKeyword = '',
      metaDescription = '',
      subCategories = '',
    } = body;

    if (!title?.trim()) {
      return res.status(400).json({ success: false, error: 'Title is required' });
    }

    const baseSlug = slugify(title);
    const uniqueSlug = `${baseSlug}-${Date.now().toString().slice(-6)}`;
    const now = new Date();
    const publishedAt = (status === 'published') ? now : null;

    const serializedTags = Array.isArray(tags) ? JSON.stringify(tags) : (tags || '');
    const serializedSubCats = Array.isArray(subCategories) ? JSON.stringify(subCategories) : (subCategories || '');

    let safeAuthorId = null;
    if (body.authorId) {
      const candId = Number(String(body.authorId).replace(/^db-/, '')) || null;
      if (candId) {
        const [aRows] = await pool.query('SELECT id FROM authors WHERE id = ? LIMIT 1', [candId]);
        if (aRows?.[0]?.id) safeAuthorId = Number(aRows[0].id);
      }
    }

    const [result] = await pool.query(
      `INSERT INTO articles (
        slug, title, category_name, author_id, author_name, excerpt, content, image_url,
        read_time, status, placement, tags, card_summary, focus_keyword,
        meta_description, sub_categories, created_at, updated_at, published_at, views
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        uniqueSlug,
        title.trim(),
        category || 'Business News',
        safeAuthorId,
        authorName || 'Staff Contributor',
        excerpt || '',
        content || '',
        imageUrl || '/images/topic-hero-leaders.jpg',
        readTime || '1 min read',
        status,
        placement,
        serializedTags,
        cardSummary,
        focusKeyword,
        metaDescription,
        serializedSubCats,
        now,
        now,
        publishedAt,
      ]
    );

    const newId = result.insertId;

    if (placement && placement !== 'none' && status === 'published') {
      await handlePlacementAssignment(newId, placement, status);
    }

    res.status(201).json({
      success: true,
      message: 'Article created successfully',
      id: uniqueSlug,
      dbId: newId,
      slug: uniqueSlug,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update article
app.put('/api/articles', async (req, res) => {
  try {
    const body = req.body;
    const { id, dbId, slug, status, placement, rejectionReason, reviewerNotes, title, excerpt, content, category, imageUrl, authorName, readTime, tags, cardSummary, card_summary, focusKeyword, focus_keyword, metaDescription, meta_description, subCategories, sub_categories } = body;

    let targetId = (!isNaN(Number(dbId)) && Number(dbId) > 0) ? Number(dbId) : null;
    if (!targetId && (!isNaN(Number(id)) && Number(id) > 0)) {
      targetId = Number(id);
    }
    if (!targetId && (slug || id || dbId)) {
      const searchIdent = slug || id || dbId;
      const [rows] = await pool.query('SELECT id FROM articles WHERE slug = ? OR id = ? LIMIT 1', [searchIdent, searchIdent]);
      if (rows?.[0]) targetId = rows[0].id;
    }

    if (!targetId) {
      return res.status(400).json({ success: false, error: 'Article ID or slug is required' });
    }

    const updates = [];
    const params = [];

    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (category !== undefined) { updates.push('category_name = ?'); params.push(category); }
    if (excerpt !== undefined) { updates.push('excerpt = ?'); params.push(excerpt); }
    if (content !== undefined) { updates.push('content = ?'); params.push(content); }
    if (imageUrl !== undefined) { updates.push('image_url = ?'); params.push(imageUrl); }

    const finalAuthor = authorName || body.author;
    if (finalAuthor !== undefined) { updates.push('author_name = ?'); params.push(finalAuthor); }
    const finalReadTime = readTime || body.read_time;
    if (finalReadTime !== undefined) { updates.push('read_time = ?'); params.push(finalReadTime); }
    const finalTags = tags !== undefined ? tags : body.tags;
    if (finalTags !== undefined) { updates.push('tags = ?'); params.push(Array.isArray(finalTags) ? JSON.stringify(finalTags) : finalTags); }
    const finalCardSummary = cardSummary !== undefined ? cardSummary : card_summary;
    if (finalCardSummary !== undefined) { updates.push('card_summary = ?'); params.push(finalCardSummary); }
    const finalFocusKeyword = focusKeyword !== undefined ? focusKeyword : focus_keyword;
    if (finalFocusKeyword !== undefined) { updates.push('focus_keyword = ?'); params.push(finalFocusKeyword); }
    const finalMetaDescription = metaDescription !== undefined ? metaDescription : meta_description;
    if (finalMetaDescription !== undefined) { updates.push('meta_description = ?'); params.push(finalMetaDescription); }
    const finalSubCats = subCategories !== undefined ? subCategories : sub_categories;
    if (finalSubCats !== undefined) { updates.push('sub_categories = ?'); params.push(Array.isArray(finalSubCats) ? JSON.stringify(finalSubCats) : finalSubCats); }

    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
      if (status === 'published') {
        updates.push('published_at = COALESCE(published_at, NOW())');
      } else {
        updates.push('published_at = NULL');
      }
    }
    if (placement !== undefined) { updates.push('placement = ?'); params.push(placement); }
    if (rejectionReason !== undefined) { updates.push('rejection_reason = ?'); params.push(rejectionReason); }
    if (reviewerNotes !== undefined) { updates.push('reviewer_notes = ?'); params.push(reviewerNotes); }

    updates.push('updated_at = NOW()');

    if (updates.length > 0) {
      params.push(targetId);
      await pool.query(`UPDATE articles SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (placement && placement !== 'none') {
      await handlePlacementAssignment(targetId, placement, status || 'published');
    }

    res.json({ success: true, message: 'Article updated successfully', id: targetId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete article
app.delete('/api/articles', async (req, res) => {
  try {
    const { id, slug, permanent } = req.query;
    const target = id || slug;
    if (!target) {
      return res.status(400).json({ success: false, error: 'Article ID or slug is required' });
    }

    if (permanent === 'true') {
      await pool.query('DELETE FROM articles WHERE slug = ? OR id = ?', [target, target]);
    } else {
      await pool.query('UPDATE articles SET status = "trash", updated_at = NOW() WHERE slug = ? OR id = ?', [target, target]);
    }

    res.json({ success: true, message: 'Article deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// 5. AUTHENTICATION & USER PROFILES
// ============================================================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const [users] = await pool.query(
      'SELECT id, name, email, password_hash, role, avatar FROM users WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const user = users[0];
    const passwordMatches = await bcrypt.compare(String(password), user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

app.get('/api/auth/me', async (req, res) => {
  res.json({ success: true, user: null });
});

app.get('/api/user/profile', async (req, res) => {
  try {
    const { email, slug, id } = req.query;
    let querySql = 'SELECT id, name, email, role, avatar, bio, writer_name, linkedin_url FROM users WHERE 1=1';
    const params = [];

    if (id) {
      querySql += ' AND id = ?';
      params.push(id);
    } else if (email) {
      querySql += ' AND LOWER(email) = ?';
      params.push(String(email).toLowerCase());
    } else if (slug) {
      const cleanSlug = String(slug).trim().toLowerCase();
      const slugNorm = '%' + cleanSlug.replace(/[-_\s]+/g, '%') + '%';
      const noPunct = '%' + cleanSlug.replace(/[^a-z0-9]/g, '') + '%';
      querySql += ' AND (LOWER(name) LIKE ? OR LOWER(COALESCE(writer_name, "")) LIKE ? OR REPLACE(LOWER(name), " ", "") LIKE ? OR REPLACE(LOWER(COALESCE(writer_name, "")), " ", "") LIKE ?)';
      params.push(slugNorm, slugNorm, noPunct, noPunct);
      querySql += ' ORDER BY CASE WHEN role = "writer" THEN 0 WHEN role = "admin" THEN 1 ELSE 2 END, id ASC';
    }

    const [users] = await pool.query(querySql + ' LIMIT 1', params);
    if (users.length === 0) {
      return res.json({ success: false, error: 'Profile not found' });
    }

    const u = users[0];
    const resolvedLinkedin = u.linkedin_url && !u.linkedin_url.includes('your-profile') && u.linkedin_url !== 'https://www.linkedin.com/in/fathima-samra'
      ? u.linkedin_url
      : (u.role === 'writer' ? 'https://www.linkedin.com/in/fathima-samra-8823b634a' : 'https://www.linkedin.com/in/mohamed-azmy-mohamed-akram-240456190');

    res.json({
      success: true,
      profile: {
        ...u,
        linkedinUrl: resolvedLinkedin,
        linkedin_url: resolvedLinkedin,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/user/profile', async (req, res) => {
  try {
    const email = (req.body.email || req.body.currentEmail || '').trim().toLowerCase();
    const name = req.body.name || req.body.fullName;
    const bio = req.body.bio;
    const avatar = req.body.avatar;
    const writer_name = req.body.writer_name || req.body.writerName || name;
    const linkedin_url = req.body.linkedin_url || req.body.linkedinUrl;
    const newEmail = req.body.newEmail ? String(req.body.newEmail).trim().toLowerCase() : null;

    if (!email) return res.status(400).json({ success: false, error: 'Email is required' });

    await pool.query(
      `UPDATE users SET 
        name = COALESCE(?, name), 
        bio = COALESCE(?, bio), 
        avatar = COALESCE(?, avatar), 
        writer_name = COALESCE(?, writer_name), 
        linkedin_url = COALESCE(?, linkedin_url),
        email = COALESCE(?, email)
      WHERE LOWER(email) = ?`,
      [name, bio, avatar, writer_name, linkedin_url, newEmail, email]
    );

    // Also sync user_settings
    try {
      const targetEmail = newEmail || email;
      const [existing] = await pool.query('SELECT id FROM user_settings WHERE LOWER(user_email) = ? LIMIT 1', [targetEmail]);
      if (existing.length > 0) {
        await pool.query(
          `UPDATE user_settings SET 
            bio = COALESCE(?, bio), 
            avatar = COALESCE(?, avatar), 
            writer_name = COALESCE(?, writer_name), 
            linkedin_url = COALESCE(?, linkedin_url) 
          WHERE LOWER(user_email) = ?`,
          [bio, avatar, writer_name, linkedin_url, targetEmail]
        );
      }
    } catch (_) {}

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/user/settings', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.json({ success: true, settings: {} });
    const [rows] = await pool.query('SELECT * FROM user_settings WHERE LOWER(user_email) = ? LIMIT 1', [String(email).toLowerCase()]);
    res.json({ success: true, settings: rows[0] || {} });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/user/saved-articles', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.json({ success: true, articles: [] });
    const [rows] = await pool.query('SELECT * FROM user_saved_articles WHERE LOWER(user_email) = ? ORDER BY id DESC', [String(email).toLowerCase()]);
    res.json({ success: true, articles: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/user/saved-articles', async (req, res) => {
  try {
    const { email, articleSlug, title, category, imageUrl, excerpt } = req.body;
    if (!email || !articleSlug) return res.status(400).json({ success: false, error: 'email and articleSlug are required' });
    await pool.query(
      'INSERT INTO user_saved_articles (user_email, article_slug, title, category, image_url, excerpt, saved_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
      [email.toLowerCase(), articleSlug, title || '', category || '', imageUrl || '', excerpt || '']
    );
    res.json({ success: true, message: 'Article saved successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/user/saved-articles', async (req, res) => {
  try {
    const { email, articleSlug } = req.query;
    if (!email || !articleSlug) return res.status(400).json({ success: false, error: 'email and articleSlug are required' });
    await pool.query('DELETE FROM user_saved_articles WHERE LOWER(user_email) = ? AND article_slug = ?', [String(email).toLowerCase(), articleSlug]);
    res.json({ success: true, message: 'Saved article removed' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// 6. IMAGE UPLOAD API
// ============================================================================
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const filename = req.file.filename;
    const publicUrl = `/uploads/${filename}`;

    // Also copy to frontend/public/uploads so Next.js static server serves it immediately
    try {
      const frontendDest = path.join(frontendUploadsDir, filename);
      fs.copyFileSync(req.file.path, frontendDest);
    } catch (copyErr) {
      console.warn('Sync to frontend/public/uploads:', copyErr.message);
    }

    res.json({
      success: true,
      url: publicUrl,
      message: 'Photo uploaded successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// 7. COMMENTS & NEWSLETTERS
// ============================================================================
app.get('/api/comments', async (req, res) => {
  try {
    const { articleSlug } = req.query;
    let sql = 'SELECT * FROM comments';
    const params = [];
    if (articleSlug) {
      sql += ' WHERE article_slug = ?';
      params.push(articleSlug);
    }
    sql += ' ORDER BY id DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/comments', async (req, res) => {
  try {
    const { articleSlug, author, avatar, text } = req.body;
    if (!articleSlug || !text?.trim()) {
      return res.status(400).json({ success: false, error: 'articleSlug and text are required' });
    }
    const [result] = await pool.query(
      'INSERT INTO comments (article_slug, author, avatar, text, likes) VALUES (?, ?, ?, ?, 0)',
      [articleSlug, author || 'Community Member', avatar || '/images/author-sherin.png', text.trim()]
    );
    res.status(201).json({
      success: true,
      message: 'Comment posted successfully',
      commentId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/newsletter', async (req, res) => {
  try {
    const { email, newsletters } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Valid email is required' });
    }
    const normalized = Array.isArray(newsletters)
      ? newsletters.map((n) => String(n).replace(/^newsletter-/i, '').replace(/-/g, ' ').trim().toUpperCase()).filter(Boolean)
      : [];
    const newslettersJson = normalized.length > 0 ? JSON.stringify(normalized) : null;
    await pool.query(
      'INSERT INTO subscribers (email, status, newsletters) VALUES (?, "active", ?) ON DUPLICATE KEY UPDATE status = "active", newsletters = COALESCE(VALUES(newsletters), newsletters), subscribed_at = CURRENT_TIMESTAMP',
      [email.trim().toLowerCase(), newslettersJson]
    );
    res.json({ success: true, message: 'Subscribed successfully to newsletter' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// START BACKEND SERVER (Self-healing on EADDRINUSE)
// ============================================================================
function freePortIfBusy(port) {
  try {
    if (process.platform === 'win32') {
      const output = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf8' });
      const lines = output.trim().split('\n');
      const pidsToKill = new Set();
      for (const line of lines) {
        if (line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = parts[parts.length - 1];
          if (pid && pid !== '0' && Number(pid) !== process.pid) {
            pidsToKill.add(pid);
          }
        }
      }
      for (const pid of pidsToKill) {
        try {
          execSync(`taskkill /F /PID ${pid}`);
          console.log(`[Auto-Recovery] Terminated orphan process ${pid} using port ${port}`);
        } catch (_) {}
      }
    }
  } catch (_) {
    // Port is not in use or netstat returned nothing
  }
}

function startServer() {
  freePortIfBusy(PORT);
  const server = app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Connected to XAMPP MySQL database 'entreprenuer_db' on 127.0.0.1:3306`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Auto-Recovery] Port ${PORT} busy. Freeing port and restarting...`);
      freePortIfBusy(PORT);
      setTimeout(() => {
        try { server.close(); } catch (_) {}
        app.listen(PORT, () => {
          console.log(`Backend server running on http://localhost:${PORT}`);
          console.log(`Connected to XAMPP MySQL database 'entreprenuer_db' on 127.0.0.1:3306`);
        });
      }, 600);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer();
