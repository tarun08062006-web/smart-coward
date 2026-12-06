require('dotenv').config();

const express = require('express');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { MongoClient } = require('mongodb');
const app = express();
const port = process.env.PORT || 3000;
const mongoose = require('mongoose');
const multer = require('multer');

const cors = require('cors');

const uri = process.env.MONGO_URI || process.env.mongo_URL || 'mongodb://localhost:27017';
const WEBSITE_URL = process.env.WEBSITE_URL || 'http://localhost:5173';
const ADD_SHOP_URL = process.env.ADD_SHOP_URL || `${WEBSITE_URL.replace(/\/$/, '')}/add-shop`;
const PYTHON_API_URL = process.env.PYTHON_API_URL || 'http://localhost:8000';
const MAX_UPLOAD_SIZE_MB = Number(process.env.MAX_UPLOAD_SIZE_MB || 200);
const MAX_UPLOAD_SIZE = MAX_UPLOAD_SIZE_MB * 1024 * 1024;
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DETECTION_INTERVAL_MS = Number(process.env.DETECTION_INTERVAL_MS || 15000);
const SHOP_DETECTION_COOLDOWN_MS = Number(process.env.SHOP_DETECTION_COOLDOWN_MS || 15000);
const MAX_SHOPS_PER_CYCLE = Number(process.env.MAX_SHOPS_PER_CYCLE || 40);
const VISION_PROVIDER_SOURCES = new Set(['opencv', 'roboflow', 'huggingface']);

const client = new MongoClient(uri);
let collection;
let detectionTimer = null;
let detectionInFlight = false;
const shopLastDetectionAt = new Map();

const SHOP_COORDINATES = {
    'Zudio': { latitude: 18.5204, longitude: 73.8567 },
    'Phoenix Mall': { latitude: 18.5250, longitude: 73.8567 },
    'Pheonix Mall': { latitude: 18.5250, longitude: 73.8567 },
    'Kaka Halwai': { latitude: 18.5369, longitude: 73.8567 },
    'Shaniwar Peth': { latitude: 18.5650, longitude: 73.8567 },
    'Starbucks': { latitude: 18.5850, longitude: 73.8567 }
};

const ALLOWED_VIDEO_MIME_TYPES = new Set([
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    'video/mpeg',
]);

function sanitizeFilename(filename) {
    const ext = path.extname(filename || '').toLowerCase();
    const base = path.basename(filename || 'video', ext)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 60) || 'video';
    return { base, ext };
}

function removeUploadedFile(file) {
    if (!file || !file.path) return;
    fs.unlink(file.path, () => {});
}

function parseCoordinateString(value) {
    if (!value || typeof value !== 'string') return null;
    const parts = value.split(',');
    if (parts.length !== 2) return null;

    const latitude = Number(parts[0].trim());
    const longitude = Number(parts[1].trim());
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

    return { latitude, longitude };
}

function resolveDetectionSource(videoFeed) {
    if (!videoFeed || typeof videoFeed !== 'string') return null;
    const trimmed = videoFeed.trim();
    if (!trimmed) return null;

    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    if (trimmed.startsWith('/uploads/')) {
        const filename = path.basename(trimmed);
        return path.join(UPLOADS_DIR, filename);
    }

    if (path.isAbsolute(trimmed)) return trimmed;

    return path.join(__dirname, trimmed.replace(/^\/+/, ''));
}

async function estimateCrowdForShop(shopId, shopName, coordinates, source) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
        const response = await fetch(`${PYTHON_API_URL.replace(/\/$/, '')}/api/v1/estimate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                latitude: coordinates.latitude,
                longitude: coordinates.longitude,
                source,
                camera_id: String(shopId),
                label: shopName || String(shopId),
            }),
            signal: controller.signal,
        });

        if (!response.ok) {
            return null;
        }

        const payload = await response.json();
        if (!payload || typeof payload.count !== 'number' || payload.error) {
            return null;
        }

        return payload;
    } catch (_err) {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

function isVisionEstimate(estimate) {
    if (!estimate || estimate.error) return false;
    const source = String(estimate.source || '').toLowerCase();
    return VISION_PROVIDER_SOURCES.has(source);
}

async function runShopDetectionCycle() {
    if (detectionInFlight || !collection) return;
    detectionInFlight = true;

    try {
        const shops = await Shop.find({
            coordinates: { $exists: true, $ne: '' },
            videoFeed: { $exists: true, $ne: '' },
        }).limit(MAX_SHOPS_PER_CYCLE).lean();

        const now = Date.now();

        for (const shop of shops) {
            const shopId = String(shop._id);
            const lastDetectionAt = shopLastDetectionAt.get(shopId) || 0;
            if (now - lastDetectionAt < SHOP_DETECTION_COOLDOWN_MS) {
                continue;
            }

            const coordinates = parseCoordinateString(shop.coordinates);
            if (!coordinates) {
                continue;
            }

            const source = resolveDetectionSource(shop.videoFeed);
            if (!source) {
                continue;
            }

            const estimate = await estimateCrowdForShop(shopId, shop.shopName, coordinates, source);
            if (!estimate) {
                continue;
            }

            if (!isVisionEstimate(estimate)) {
                // Reject heuristic fallbacks so a shop appears only after true visual detection.
                shopLastDetectionAt.set(shopId, now);
                continue;
            }

            await collection.insertOne({
                coordinates,
                count: Math.max(0, Math.round(estimate.count)),
                timestamp: new Date(),
                source: estimate.source || 'python-api',
                confidence: typeof estimate.confidence === 'number' ? estimate.confidence : null,
                shopId,
                shopName: shop.shopName || null,
            });

            shopLastDetectionAt.set(shopId, now);
        }

        const activeShopIds = new Set(shops.map(s => String(s._id)));
        Array.from(shopLastDetectionAt.keys()).forEach((shopId) => {
            if (!activeShopIds.has(shopId)) {
                shopLastDetectionAt.delete(shopId);
            }
        });
    } catch (err) {
        console.error('Shop detection cycle failed:', err.message || err);
    } finally {
        detectionInFlight = false;
    }
}

function startShopDetectionWorker() {
    if (detectionTimer) return;

    runShopDetectionCycle();
    detectionTimer = setInterval(runShopDetectionCycle, DETECTION_INTERVAL_MS);
}

if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const upload = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
        filename: (_req, file, cb) => {
            const { base, ext } = sanitizeFilename(file.originalname);
            const safeExt = ext || '.mp4';
            cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${safeExt}`);
        },
    }),
    limits: { fileSize: MAX_UPLOAD_SIZE },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
            cb(new Error('Only video files are allowed.'));
            return;
        }
        cb(null, true);
    },
});

function optionalVideoUpload(req, res, next) {
    upload.single('videoFile')(req, res, (err) => {
        if (!err) {
            next();
            return;
        }

        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: `Uploaded video exceeds ${MAX_UPLOAD_SIZE_MB}MB limit.` });
            return;
        }

        res.status(400).json({ error: err.message || 'Invalid video upload.' });
    });
}

function ensureCollectionReady(res) {
    if (!collection) {
        res.status(503).json({ error: 'Database not ready. Please check MongoDB connection.' });
        return false;
    }
    return true;
}

async function connectToDatabase() {
    try {
        await client.connect();
        console.log('MongoDB connected successfully');
        const db = client.db('home');
        collection = db.collection('blogs');
    } catch (err) {
        console.error('Failed to connect to MongoDB:', err.message);
        console.warn('Server will start without MongoDB — some features may be unavailable.');
    }
}
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOADS_DIR));

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// ── React Landing Page (built website) ────────────────────────────────
const WEBSITE_DIST = path.join(__dirname, '..', 'website', 'dist');
const websiteIndexHtml = path.join(WEBSITE_DIST, 'index.html');

// Serve website static assets (JS, CSS, images) at root level
app.use('/assets', express.static(path.join(WEBSITE_DIST, 'assets')));
app.use('/favicon.svg', express.static(path.join(WEBSITE_DIST, 'favicon.svg')));
app.use('/icons.svg', express.static(path.join(WEBSITE_DIST, 'icons.svg')));

// ── Proxy /python-api/* → Python FastAPI on port 8000 ─────────────────
app.use('/python-api', (req, res) => {
    const targetPath = req.url || '/';
    const options = {
        hostname: '127.0.0.1',
        port: 8000,
        path: targetPath,
        method: req.method,
        headers: { ...req.headers, host: '127.0.0.1:8000' },
    };
    const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
    });
    proxyReq.on('error', () => {
        res.status(502).json({ error: 'Python API not reachable (port 8000).' });
    });
    req.pipe(proxyReq, { end: true });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        service: 'crowd-dashboard',
        version: process.env.npm_package_version || '2.0.0',
    });
});

// ── Admin login page ──────────────────────────────────────────────────
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin', 'admin.html'));
});
app.use(express.static('admin'));

// ── Dashboard public assets (App.js, etc.) ────────────────────────────
app.use(express.static('public'));

// ── Crowd monitoring dashboard ────────────────────────────────────────
app.get('/crowd', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Landing page (React SPA) — catch / and /add-shop ──────────────────
app.get('/', (req, res) => {
    if (fs.existsSync(websiteIndexHtml)) {
        res.sendFile(websiteIndexHtml);
    } else {
        res.redirect('/crowd');
    }
});
app.get('/add-shop', (req, res) => {
    if (fs.existsSync(websiteIndexHtml)) {
        res.sendFile(websiteIndexHtml);
    } else {
        res.redirect('/crowd');
    }
});
app.get('/data', async (req, res) => {
    console.log('Received request to fetch data');
    if (!ensureCollectionReady(res)) return;
    try {
        console.log('Fetching data from MongoDB...');
        const data = await collection.find({}).sort({ timestamp: -1 }).limit(50).toArray();
        console.log('Data fetched successfully. Number of documents:', data.length);

        let maxCrowd = 0;
        let totalCrowd = 0;
        let preferredShop = { lat: '', lng: '', count: Infinity };
        
        data.forEach(item => {
            if (item.count > maxCrowd) {
                maxCrowd = item.count;
            }
            totalCrowd += item.count;
            if (item.count < preferredShop.count) {
                preferredShop = { lat: item.coordinates.latitude, lng: item.coordinates.longitude, count: item.count };
            }
        });
        
        const averageCrowd = totalCrowd / data.length || 0;

        res.json({
            data,
            maxCrowd,
            averageCrowd: averageCrowd.toFixed(2),
            preferredShop
        });
    } catch (err) {
        console.error('Error fetching data from MongoDB:', err);
        res.status(500).json({ error: 'Error fetching data from MongoDB' });
    }
});

app.get('/history', async (req, res) => {
    const { shop, time, coordinates } = req.query;

    if (!time) {
        return res.status(400).json({ error: 'Time parameter is required.' });
    }

    if (!ensureCollectionReady(res)) return;

    const timeMinutes = Number(time);
    if (!Number.isFinite(timeMinutes) || timeMinutes <= 0) {
        return res.status(400).json({ error: 'Time must be a positive number in minutes.' });
    }

    const currentTime = new Date();
    const pastTime = new Date(currentTime.getTime() - timeMinutes * 60 * 1000);

    let targetCoordinates = null;
    if (coordinates && typeof coordinates === 'string') {
        targetCoordinates = parseCoordinateString(coordinates);
        if (!targetCoordinates) {
            return res.status(400).json({ error: 'coordinates must be in "latitude,longitude" format.' });
        }
    }

    if (!targetCoordinates && shop && typeof shop === 'string') {
        targetCoordinates = SHOP_COORDINATES[shop] || null;
    }

    if (!targetCoordinates && shop && typeof shop === 'string') {
        const dbShop = await Shop.findOne({ shopName: shop }).lean();
        if (dbShop && dbShop.coordinates) {
            targetCoordinates = parseCoordinateString(dbShop.coordinates);
        }
    }

    if (!targetCoordinates) {
        return res.status(404).json({ error: 'Shop or coordinates not found.' });
    }

    try {
        const history = await collection.find({
            'coordinates.latitude': targetCoordinates.latitude,
            'coordinates.longitude': targetCoordinates.longitude,
            timestamp: { $gte: pastTime, $lte: currentTime }
        }).sort({ timestamp: -1 }).toArray();

        if (history.length === 0) {
            return res.json({ message: 'No data available for the selected time range.' });
        }
        res.json(history);
    } catch (error) {
        console.error('Error fetching history:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/update_data', async (req, res) => {
    const { coordinates, count } = req.body;

    if (!ensureCollectionReady(res)) return;

    try {
        console.log('Inserting new data into MongoDB:', { coordinates, count });
        const result = await collection.insertOne({
            coordinates,
            count,
            timestamp: new Date()
        });
        console.log("Data inserted into MongoDB:", result);

        const data = await collection.find({}).sort({ timestamp: -1 }).limit(50).toArray();
        let maxCrowd = 0;
        let totalCrowd = 0;
        let preferredShop = { lat: '', lng: '', count: Infinity };

        data.forEach(item => {
            if (item.count > maxCrowd) {
                maxCrowd = item.count;
            }
            totalCrowd += item.count;
            if (item.count < preferredShop.count) {
                preferredShop = { lat: item.coordinates.latitude, lng: item.coordinates.longitude, count: item.count };
            }
        });

        const averageCrowd = totalCrowd / data.length || 0;

        res.json({
            status: "success",
            maxCrowd,
            averageCrowd: averageCrowd.toFixed(2),
            preferredShop
        });
    } catch (err) {
        console.error("Error updating MongoDB:", err);
        res.status(500).json({ error: "Error updating MongoDB" });
    }
});

mongoose.connect(process.env.MONGO_URI || process.env.mongo_URL || 'mongodb://localhost:27017').then(() => {
    console.log('Connected to MongoDB');
}).catch(err => {
    console.error('MongoDB connection failed:', err);
});

const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true }
});

const User = mongoose.model('User', userSchema);

const shopSchema = new mongoose.Schema({
    shopName: String,
    coordinates: String,
    videoFeed: String
});
const Shop = mongoose.model('Shop', shopSchema);

app.use(express.static(path.join(__dirname, 'admin')));

// app.get('/', (req, res) => {
//     res.sendFile(path.join(__dirname, 'admin', 'admin.html'));
// });

app.get('/addShop', (req, res) => {
    res.redirect(ADD_SHOP_URL);
});

app.post('/signup', async (req, res) => {
    const { email, password } = req.body;

    try {
        const newUser = new User({ email, password });
        await newUser.save();
        res.redirect('/crowd'); 
    } catch (error) {
        console.error('Error registering user:', error);
        res.status(500).send('Error registering user');
    }
});

app.post('/signin', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).send('User not found');

        if (password === user.password) {
            res.redirect('/crowd'); 
        } else {
            res.status(401).send('Invalid password');
        }
    } catch (error) {
        console.error('Error logging in:', error);
        res.status(500).send('Error logging in');
    }
});

app.post('/addShop', optionalVideoUpload, async (req, res) => {
    let shopSaved = false;
    try {
        const shopName = (req.body.shopName || '').trim();
        const coordinates = (req.body.coordinates || '').trim();
        const videoFeedInput = (req.body.videoFeed || '').trim();
        const uploadedVideo = req.file;

        if (!shopName || !coordinates) {
            removeUploadedFile(uploadedVideo);
            return res.status(400).json({ error: 'shopName and coordinates are required.' });
        }

        if (videoFeedInput && uploadedVideo) {
            removeUploadedFile(uploadedVideo);
            return res.status(400).json({ error: 'Provide either videoFeed URL or upload a video file, not both.' });
        }

        if (!videoFeedInput && !uploadedVideo) {
            return res.status(400).json({ error: 'Provide a videoFeed URL or upload a video file.' });
        }

        if (videoFeedInput) {
            try {
                const parsed = new URL(videoFeedInput);
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                    removeUploadedFile(uploadedVideo);
                    return res.status(400).json({ error: 'videoFeed must be a valid http/https URL.' });
                }
            } catch (_err) {
                removeUploadedFile(uploadedVideo);
                return res.status(400).json({ error: 'videoFeed must be a valid URL.' });
            }
        }

        const coordPattern = /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/;
        if (!coordPattern.test(coordinates)) {
            removeUploadedFile(uploadedVideo);
            return res.status(400).json({ error: 'coordinates must be in "latitude,longitude" format.' });
        }

        const [lat, lng] = coordinates.split(',').map(v => Number(v.trim()));
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            removeUploadedFile(uploadedVideo);
            return res.status(400).json({ error: 'coordinates are out of valid latitude/longitude range.' });
        }

        const videoFeed = uploadedVideo ? `/uploads/${uploadedVideo.filename}` : videoFeedInput;

        const newShop = new Shop({
            shopName,
            coordinates: `${lat.toFixed(4)},${lng.toFixed(4)}`,
            videoFeed
        });
        await newShop.save();
        shopSaved = true;
        runShopDetectionCycle().catch((err) => {
            console.error('Immediate detection cycle failed:', err.message || err);
        });
        res.status(201).json({
            message: 'Shop details saved successfully!',
            shop: newShop
        });
    } catch (error) {
        if (!shopSaved) {
            removeUploadedFile(req.file);
        }
        console.error('Error saving shop details:', error);
        res.status(500).json({ error: 'Error saving shop details' });
    }
});
app.get('/shops', async (req, res) => {
    try {
        const shops = await Shop.find(); 
        res.status(200).json(shops); 
    } catch (error) {
        console.error('Error fetching shop details:', error);
        res.status(500).send('Error fetching shop details');
    }
});
app.get('/api/top-shops', async (req, res) => {
    if (!ensureCollectionReady(res)) return;
    const requestedLimit = Number(req.query.limit);
    const limit = Number.isFinite(requestedLimit)
        ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
        : Number(process.env.TOP_SHOPS_LIMIT || 20);

    try {
        const topShops = await collection.aggregate([
            { $match: { 'coordinates.latitude': { $type: 'number' }, 'coordinates.longitude': { $type: 'number' }, count: { $type: 'number' } } },
            { $group: { _id: { latitude: '$coordinates.latitude', longitude: '$coordinates.longitude' }, totalCrowd: { $sum: '$count' } } },
            { $sort: { totalCrowd: -1 } },
            { $limit: limit }
        ]).toArray();
        res.json(topShops);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/historical-data', async (req, res) => {
    const { latitude, longitude } = req.query;
    if (!ensureCollectionReady(res)) return;

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
        return res.status(400).json({ error: 'latitude and longitude must be valid numbers.' });
    }

    try {
        const historicalData = await collection.find({
            'coordinates.latitude': latNum,
            'coordinates.longitude': lngNum
        }).sort({ timestamp: 1 }).limit(50).toArray();
        res.json(historicalData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/heatmap', async (req, res) => {
    if (!ensureCollectionReady(res)) return;
    try {
        const heatmapData = await collection.find(
            { 'coordinates.latitude': { $type: 'number' }, 'coordinates.longitude': { $type: 'number' } },
            { projection: { _id: 0, coordinates: 1, count: 1 } }
        ).toArray();
        res.json(heatmapData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
connectToDatabase().finally(() => {
    app.listen(port, () => {
        console.log(`Server is running on http://localhost:${port}`);
        startShopDetectionWorker();
    });
});

