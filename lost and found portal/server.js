
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const multer = require('multer');
const path = require('path');
const cloudinary = require('cloudinary').v2;

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MONGODB_URI = process.env.MONGODB_URI;

// ================= CLOUDINARY CONFIGURATION =================

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// ================= DATABASE MODELS =================

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

const itemSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['lost', 'found'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  item_date: { type: String, required: true },
  image: { type: String, default: null },
  status: {
    type: String,
    enum: ['open', 'claimed', 'returned', 'closed'],
    default: 'open'
  }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

itemSchema.index({ created_at: -1 });

const claimSchema = new mongoose.Schema({
  item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  claimant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

claimSchema.index({ item_id: 1, claimant_id: 1 }, { unique: true });

const User = mongoose.model('User', userSchema);
const Item = mongoose.model('Item', itemSchema);
const Claim = mongoose.model('Claim', claimSchema);

// ================= HELPER FUNCTIONS =================

const safeUser = user => user ? ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role
}) : null;

function publicItem(item, reporterName) {
  if (!item) return null;

  const x = item.toObject ? item.toObject() : item;

  return {
    id: String(x._id),
    user_id: String(x.user_id?._id || x.user_id),
    type: x.type,
    name: x.name,
    category: x.category,
    description: x.description,
    location: x.location,
    item_date: x.item_date,
    image: x.image || null,
    status: x.status,
    created_at: x.created_at,
    reporter_name: reporterName || x.user_id?.name || ''
  };
}

function publicClaim(claim, itemName, claimantName, ownerId) {
  const x = claim.toObject ? claim.toObject() : claim;

  return {
    id: String(x._id),
    item_id: String(x.item_id?._id || x.item_id),
    claimant_id: String(x.claimant_id?._id || x.claimant_id),
    message: x.message,
    status: x.status,
    created_at: x.created_at,
    item_name: itemName || x.item_id?.name || '',
    claimant_name: claimantName || x.claimant_id?.name || '',
    owner_id: ownerId ? String(ownerId) : undefined
  };
}

// ================= MIDDLEWARE =================

app.disable('x-powered-by');

// Trust Render's HTTPS reverse proxy.
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      connectSrc: ["'self'"]
    }
  }
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Prevent browser caching of API responses.
app.use('/api', (req, res, next) => {
  res.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );
  next();
});

const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.');
}

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI is missing from your .env file.');
}

// ================= SESSION CONFIGURATION =================

app.use(session({
  name: 'sai.sid',

  secret: sessionSecret,

  store: MongoStore.create({
    mongoUrl: MONGODB_URI,
    collectionName: 'sessions',
    ttl: 7 * 24 * 60 * 60
  }),

  resave: false,
  saveUninitialized: false,

  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

// ================= IMAGE UPLOAD =================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      return cb(null, true);
    }

    cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed.'));
  }
});

function uploadImageToCloudinary(fileBuffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'campus-lost-and-found',
        resource_type: 'image'
      },
      (error, result) => {
        if (error) return reject(error);

        if (!result?.secure_url) {
          return reject(new Error('Cloudinary did not return an image URL.'));
        }

        resolve(result.secure_url);
      }
    );

    stream.end(fileBuffer);
  });
}

// ================= AUTHENTICATION =================

async function currentUser(req) {
  if (!req.session.user?.id) return null;
  if (!mongoose.isValidObjectId(req.session.user.id)) return null;

  return User.findById(req.session.user.id)
    .select('name email role');
}

async function auth(req, res, next) {
  try {
    const user = await currentUser(req);

    if (!user) {
      return res.status(401).json({
        error: 'Please sign in to continue.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function admin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Administrator access required.'
    });
  }

  next();
}

// ================= HEALTH CHECK =================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Sai Campus Lost and Found Portal',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// ================= REGISTER =================

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      name.length > 80 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      return res.status(400).json({
        error: 'Enter a name, valid email, and password with at least 8 characters.'
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password_hash: await bcrypt.hash(password, 10)
    });

    req.session.regenerate(err => {
      if (err) return next(err);

      req.session.user = { id: String(user._id) };

      req.session.save(saveErr => {
        if (saveErr) return next(saveErr);

        res.status(201).json({ user: safeUser(user) });
      });
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: 'An account with this email already exists.'
      });
    }

    next(error);
  }
});

// ================= LOGIN =================

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '')
      .trim()
      .toLowerCase();

    const user = await User.findOne({ email });

    if (
      !user ||
      typeof req.body?.password !== 'string' ||
      !(await bcrypt.compare(req.body.password, user.password_hash))
    ) {
      return res.status(401).json({
        error: 'Email or password is incorrect.'
      });
    }

    req.session.regenerate(err => {
      if (err) return next(err);

      req.session.user = { id: String(user._id) };

      req.session.save(saveErr => {
        if (saveErr) return next(saveErr);

        res.json({ user: safeUser(user) });
      });
    });

  } catch (error) {
    next(error);
  }
});

// ================= LOGOUT =================

app.post('/api/auth/logout', (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);

    res.clearCookie('sai.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });

    res.set('Cache-Control', 'no-store');

    res.json({ ok: true });
  });
});

// ================= CURRENT USER =================

app.get('/api/auth/me', async (req, res, next) => {
  try {
    res.json({ user: safeUser(await currentUser(req)) });
  } catch (error) {
    next(error);
  }
});

// ================= GET ALL ITEMS =================

app.get('/api/items', async (req, res, next) => {
  try {
    const {
      q = '',
      category = '',
      location = '',
      type = '',
      status = '',
      sort = 'newest'
    } = req.query;

    const filter = {};

    if (q) {
      const search = String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = ['name', 'description', 'location'].map(field => ({
        [field]: { $regex: search, $options: 'i' }
      }));
    }

    if (category) filter.category = category;

    if (location) {
      const safeLocation = String(location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.location = { $regex: safeLocation, $options: 'i' };
    }

    if (['lost', 'found'].includes(type)) filter.type = type;
    if (status) filter.status = status;

    const items = await Item.find(filter)
      .populate('user_id', 'name')
      .sort({ created_at: sort === 'oldest' ? 1 : -1 })
      .limit(100)
      .lean();

    res.json({
      items: items.map(item => publicItem(item, item.user_id?.name))
    });

  } catch (error) {
    next(error);
  }
});

// ================= GET SINGLE ITEM =================

app.get('/api/items/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = await Item.findById(req.params.id)
      .populate('user_id', 'name');

    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    res.json({ item: publicItem(item) });

  } catch (error) {
    next(error);
  }
});

// ================= CREATE ITEM =================

app.post('/api/items', auth, upload.single('image'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const errors = [];

    if (!['lost', 'found'].includes(b.type)) {
      errors.push('Type must be lost or found.');
    }

    for (const [key, label, max] of [
      ['name', 'Name', 100],
      ['category', 'Category', 50],
      ['description', 'Description', 1000],
      ['location', 'Location', 120]
    ]) {
      if (
        typeof b[key] !== 'string' ||
        !b[key].trim() ||
        b[key].length > max
      ) {
        errors.push(`${label} is required and must be at most ${max} characters.`);
      }
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(b.item_date || '') ||
      Number.isNaN(Date.parse(b.item_date))
    ) {
      errors.push('Provide a valid item date (YYYY-MM-DD).');
    }

    if (errors.length) {
      return res.status(400).json({ errors });
    }

    const item = await Item.create({
      user_id: req.user._id,
      type: b.type,
      name: b.name.trim(),
      category: b.category.trim(),
      description: b.description.trim(),
      location: b.location.trim(),
      item_date: b.item_date,
      image: req.file
        ? await uploadImageToCloudinary(req.file.buffer)
        : null
    });

    const populated = await Item.findById(item._id)
      .populate('user_id', 'name');

    res.status(201).json({ item: publicItem(populated) });

  } catch (error) {
    next(error);
  }
});

// ================= UPDATE ITEM =================

app.patch('/api/items/:id', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (
      String(item.user_id) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        error: 'You can only edit your own listing.'
      });
    }

    const allowed = [
      'name', 'category', 'description',
      'location', 'item_date', 'status'
    ];

    const patch = {};

    for (const key of allowed) {
      if (req.body?.[key] !== undefined) {
        patch[key] = req.body[key];
      }
    }

    if (
      patch.status &&
      !['open', 'claimed', 'returned', 'closed'].includes(patch.status)
    ) {
      return res.status(400).json({ error: 'Invalid item status.' });
    }

    if (
      patch.name !== undefined &&
      (!String(patch.name).trim() || String(patch.name).length > 100)
    ) {
      return res.status(400).json({
        error: 'Name is required and must be at most 100 characters.'
      });
    }

    Object.assign(item, patch);
    await item.save();

    const populated = await Item.findById(item._id)
      .populate('user_id', 'name');

    res.json({ item: publicItem(populated) });

  } catch (error) {
    next(error);
  }
});

// ================= DELETE ITEM =================

app.delete('/api/items/:id', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (
      String(item.user_id) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        error: 'You can only delete your own listing.'
      });
    }

    await Claim.deleteMany({ item_id: item._id });
    await item.deleteOne();

    res.json({ ok: true });

  } catch (error) {
    next(error);
  }
});

// ================= SUBMIT CLAIM =================

app.post('/api/items/:id/claims', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const userId = req.user._id;

    if (String(item.user_id) === String(userId)) {
      return res.status(400).json({
        error: 'You cannot claim your own listing.'
      });
    }

    if (item.status !== 'open') {
      return res.status(409).json({
        error: 'This item is no longer open for claims.'
      });
    }

    const message = String(req.body?.message || '').trim();

    if (message.length < 10 || message.length > 1000) {
      return res.status(400).json({
        error: 'Claim message must be between 10 and 1000 characters.'
      });
    }

    const claim = await Claim.create({
      item_id: item._id,
      claimant_id: userId,
      message
    });

    res.status(201).json({
      claim: publicClaim(claim, item.name, req.user.name, item.user_id)
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: 'You have already submitted a claim for this item.'
      });
    }

    next(error);
  }
});

// ================= REVIEW CLAIM =================

app.patch('/api/claims/:id', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Claim not found.' });
    }

    const claim = await Claim.findById(req.params.id)
      .populate('item_id');

    if (!claim || !claim.item_id) {
      return res.status(404).json({ error: 'Claim not found.' });
    }

    const ownerId = String(claim.item_id.user_id);
    const userId = String(req.user._id);

    if (ownerId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Only the listing owner or an administrator can review this claim.'
      });
    }

    const status = req.body?.status;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        error: 'Status must be approved or rejected.'
      });
    }

    claim.status = status;
    await claim.save();

    if (status === 'approved') {
      claim.item_id.status = 'claimed';
      await claim.item_id.save();
    }

    res.json({
      claim: publicClaim(claim, claim.item_id.name, '', ownerId)
    });

  } catch (error) {
    next(error);
  }
});

// ================= USER DASHBOARD =================

app.get('/api/dashboard', auth, async (req, res, next) => {
  try {
    const userId = req.user._id;

    const ownItems = await Item.find({ user_id: userId })
      .populate('user_id', 'name')
      .sort({ created_at: -1 })
      .lean();

    const ownedIds = ownItems.map(item => item._id);

    const userClaims = await Claim.find({ claimant_id: userId })
      .populate({ path: 'item_id', select: 'name type user_id' })
      .sort({ created_at: -1 })
      .lean();

    const receivedClaims = await Claim.find({
      item_id: { $in: ownedIds }
    })
      .populate('item_id', 'name type user_id')
      .populate('claimant_id', 'name')
      .sort({ created_at: -1 })
      .lean();

    const claims = [
      ...userClaims.map(c =>
        publicClaim(c, c.item_id?.name, '', c.item_id?.user_id)
      ),
      ...receivedClaims.map(c =>
        publicClaim(c, c.item_id?.name, c.claimant_id?.name, c.item_id?.user_id)
      )
    ];

    res.json({
      items: ownItems.map(item => publicItem(item)),
      claims
    });

  } catch (error) {
    next(error);
  }
});

// ================= ADMIN DASHBOARD =================

app.get('/api/admin/stats', auth, admin, async (_req, res, next) => {
  try {
    const [users, listings, open, claims, pendingClaims] =
      await Promise.all([
        User.countDocuments(),
        Item.countDocuments(),
        Item.countDocuments({ status: 'open' }),
        Claim.countDocuments(),
        Claim.countDocuments({ status: 'pending' })
      ]);

    res.json({
      stats: { users, listings, open, claims, pendingClaims }
    });

  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/claims', auth, admin, async (_req, res, next) => {
  try {
    const rows = await Claim.find()
      .populate('item_id', 'name user_id')
      .populate('claimant_id', 'name')
      .sort({ created_at: -1 })
      .lean();

    res.json({
      claims: rows.map(c =>
        publicClaim(c, c.item_id?.name, c.claimant_id?.name, c.item_id?.user_id)
      )
    });

  } catch (error) {
    next(error);
  }
});

// ================= ERROR HANDLER =================

app.use((err, _req, res, _next) => {
  console.error(err);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: err.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be 4 MB or smaller.'
        : 'Invalid image upload.'
    });
  }

  if (err.message?.startsWith('Only JPG')) {
    return res.status(400).json({ error: err.message });
  }

  if (err.http_code || err.name === 'CloudinaryError') {
    return res.status(502).json({
      error: 'Image upload failed. Please check Cloudinary configuration and try again.'
    });
  }

  res.status(500).json({
    error: 'Unexpected server error. Check the server terminal for details.'
  });
});

// ================= FRONTEND ROUTE =================

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ================= START SERVER =================

async function start() {
  const cloudinaryConfigured =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET;

  if (!cloudinaryConfigured) {
    throw new Error(
      'Cloudinary credentials are missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.'
    );
  }

  await mongoose.connect(MONGODB_URI);

  console.log(
    'MongoDB connected successfully. Database:',
    mongoose.connection.name
  );

  await User.init();
  await Claim.init();

  // Create demo data only when the database has no users.
  if (await User.countDocuments() === 0) {
    const demoUser = await User.create({
      name: 'Aarav Mehta',
      email: 'aarav@sai.edu',
      password_hash: await bcrypt.hash('DemoPass123!', 10),
      role: 'user'
    });

    await User.create({
      name: 'Portal Administrator',
      email: process.env.ADMIN_EMAIL || 'admin@saiuniversity.edu.in',
      password_hash: await bcrypt.hash(
        process.env.ADMIN_PASSWORD || 'ChangeMe123!',
        10
      ),
      role: 'admin'
    });

    const rows = [
      ['found', 'Black leather wallet', 'Accessories', 'Slim wallet with student ID initials A.M.', 'Central Library', '2026-11-28'],
      ['lost', 'Blue water bottle', 'Bottles', 'Steel bottle with a mountain sticker.', 'Cafeteria', '2026-11-27'],
      ['found', 'Wireless earbuds case', 'Electronics', 'White charging case, earbuds inside.', 'Science Block, Lab 204', '2026-11-26'],
      ['lost', 'Engineering notebook', 'Stationery', 'Grid notebook with circuits on the cover.', 'Computing Block', '2026-11-25'],
      ['found', 'Silver keyring', 'Keys', 'Three keys on a small silver ring.', 'Sports Complex', '2026-11-24'],
      ['lost', 'Student ID card', 'Documents', 'Name partly visible: Nisha Rao.', 'Main Auditorium', '2026-11-23'],
      ['found', 'Grey hoodie', 'Clothing', 'Size M, left in the lecture hall.', 'Academic Block A', '2026-11-22'],
      ['lost', 'Black umbrella', 'Accessories', 'Compact umbrella with a wooden handle.', 'Bus Bay', '2026-11-21'],
      ['found', 'USB flash drive', 'Electronics', 'Blue 32 GB drive, found near a desktop.', 'Library Computer Lab', '2026-11-20'],
      ['lost', 'Sports watch', 'Accessories', 'Black digital watch with a red strap.', 'Basketball Court', '2026-11-19']
    ];

    await Item.insertMany(
      rows.map(r => ({
        user_id: demoUser._id,
        type: r[0],
        name: r[1],
        category: r[2],
        description: r[3],
        location: r[4],
        item_date: r[5]
      }))
    );

    console.log('Demo accounts and sample listings created.');
  }

  app.listen(PORT, () => {
    console.log(`Sai Campus Lost and Found Portal running at http://localhost:${PORT}`);
  });
}

start().catch(error => {
  console.error('Application startup failed:', error.message);
  process.exit(1);
});
