import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  getDatabaseSnapshot,
  mutateDatabase,
  VALID_CATEGORIES,
  VALID_ORDER_STATUSES,
} from './server/db.ts';
import type { CategoryId, Language, Order, OrderItem, OrderStatus, Product } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const WHATSAPP_NUMBER = '252613585506';
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function signAdminToken(): string {
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return false;
  }
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) {
    return false;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function getEnvPasscode(): string | null {
  const raw = process.env.ADMIN_PASSCODE?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasscode(passcode: string): boolean {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return constantTimeCompareStrings(passcode, envPasscode);
  }
  const db = getDatabaseSnapshot();
  if (!db.adminAuth.passwordHash || !db.adminAuth.salt) {
    return false;
  }
  const derived = crypto.scryptSync(passcode, db.adminAuth.salt, 64);
  const stored = Buffer.from(db.adminAuth.passwordHash, 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!verifyAdminToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 500) {
    return false;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLen);
}

function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && VALID_CATEGORIES.includes(value as CategoryId);
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && VALID_ORDER_STATUSES.includes(value as OrderStatus);
}

function buildWhatsAppOrderUrl(order: {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes: string;
  language: Language;
  items: OrderItem[];
  subtotal: number;
}): string {
  const isSo = order.language === 'so';
  const header = isSo
    ? `*DALAB CUSUB — YUUSUF DECOR*`
    : `*NEW ORDER — YUUSUF DECOR*`;
  const lines: string[] = [
    header,
    `${isSo ? 'Lambarka Dalabka' : 'Order ID'}: *${order.orderCode}*`,
    '',
    isSo ? '*Alaabta La Dalbaday:*' : '*Order Items:*',
  ];

  for (const item of order.items) {
    const title = isSo ? item.nameSo : item.nameEn;
    const lineTotal = (item.price * item.quantity).toFixed(2);
    lines.push(`• ${item.quantity}x ${title} ($${item.price.toFixed(2)}) = $${lineTotal}`);
  }

  lines.push('');
  lines.push(`*${isSo ? 'Wadarta Guud' : 'Total'}: $${order.subtotal.toFixed(2)} USD*`);
  lines.push('');
  lines.push(isSo ? '*Macluumaadka Macmiilka:*' : '*Customer Details:*');
  lines.push(`${isSo ? 'Magaca' : 'Name'}: ${order.customerName}`);
  lines.push(`${isSo ? 'Taleefanka' : 'Phone'}: ${order.customerPhone}`);
  lines.push(`${isSo ? 'Magaalada' : 'City'}: ${order.city}`);
  lines.push(`${isSo ? 'Cinwaanka' : 'Address'}: ${order.address}`);
  if (order.notes) {
    lines.push(`${isSo ? 'Fariin' : 'Notes'}: ${order.notes}`);
  }

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envManaged = Boolean(getEnvPasscode());
    const db = getDatabaseSnapshot();
    const configured = envManaged || Boolean(db.adminAuth.passwordHash);
    const authenticated = verifyAdminToken(req.headers.authorization);
    res.json({ configured, envManaged, authenticated });
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    if (getEnvPasscode()) {
      res.status(403).json({ error: 'Admin passcode is managed via server environment.' });
      return;
    }

    const passcode = sanitizeString(req.body?.passcode, 128);
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
      return;
    }

    try {
      await mutateDatabase((db) => {
        if (db.adminAuth.passwordHash) {
          throw new Error('ALREADY_CLAIMED');
        }
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = crypto.scryptSync(passcode, salt, 64).toString('hex');
        db.adminAuth = {
          passwordHash,
          salt,
          claimedAt: new Date().toISOString(),
        };
      });
      res.status(201).json({ token: signAdminToken() });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
        res.status(403).json({ error: 'Admin passcode has already been claimed.' });
        return;
      }
      res.status(500).json({ error: 'Failed to configure admin passcode.' });
    }
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const passcode = sanitizeString(req.body?.passcode, 128);
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const db = getDatabaseSnapshot();
    if (!getEnvPasscode() && !db.adminAuth.passwordHash) {
      res.status(409).json({ error: 'Admin passcode not set up yet.' });
      return;
    }
    if (!verifyPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid passcode.' });
      return;
    }
    res.json({ token: signAdminToken() });
  });

  app.post('/api/admin/change-password', requireAdmin, async (req: Request, res: Response) => {
    if (getEnvPasscode()) {
      res.status(403).json({ error: 'Password is managed via server environment secret.' });
      return;
    }
    const currentPasscode = sanitizeString(req.body?.currentPasscode, 128);
    const newPasscode = sanitizeString(req.body?.newPasscode, 128);
    if (!currentPasscode || !verifyPasscode(currentPasscode)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPasscode.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    await mutateDatabase((db) => {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(newPasscode, salt, 64).toString('hex');
      db.adminAuth = {
        passwordHash,
        salt,
        claimedAt: new Date().toISOString(),
      };
    });

    res.json({ updated: true, token: signAdminToken() });
  });

  app.get('/api/products', (req: Request, res: Response) => {
    const db = getDatabaseSnapshot();
    const category = sanitizeString(req.query.category, 60);
    const search = sanitizeString(req.query.q, 120).toLowerCase();

    let results = [...db.products];
    if (category && category !== 'all' && isCategoryId(category)) {
      results = results.filter((p) => p.category === category);
    }
    if (search) {
      results = results.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(search) ||
          p.nameSo.toLowerCase().includes(search) ||
          p.descriptionEn.toLowerCase().includes(search) ||
          p.descriptionSo.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search),
      );
    }

    res.json({ products: results });
  });

  app.post('/api/upload', requireAdmin, (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Invalid image format. Use JPEG, PNG, or WebP.' });
      return;
    }

    const mime = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 5MB.' });
      return;
    }

    const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
    const filename = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);

    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  });

  app.post('/api/products', requireAdmin, async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const category = body.category;
    const nameEn = sanitizeString(body.nameEn, 120);
    const nameSo = sanitizeString(body.nameSo, 120);
    const descriptionEn = sanitizeString(body.descriptionEn, 1000);
    const descriptionSo = sanitizeString(body.descriptionSo, 1000);
    const sku = sanitizeString(body.sku, 40) || `YD-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const dimensions = sanitizeString(body.dimensions, 80);
    const imageUrl = sanitizeString(body.imageUrl, 500);
    const price = Number(body.price);
    const compareAtRaw =
      body.compareAtPrice === null || body.compareAtPrice === '' || body.compareAtPrice === undefined
        ? null
        : Number(body.compareAtPrice);
    const inStock = Boolean(body.inStock ?? true);
    const featured = Boolean(body.featured ?? false);

    if (!isCategoryId(category)) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    if (!nameEn || !nameSo) {
      res.status(400).json({ error: 'Product name is required in both English and Somali.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
      res.status(400).json({ error: 'Price must be a valid USD amount greater than 0.' });
      return;
    }
    if (compareAtRaw !== null && (!Number.isFinite(compareAtRaw) || compareAtRaw <= 0)) {
      res.status(400).json({ error: 'Compare-at price must be greater than 0.' });
      return;
    }
    if (!isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'A valid product photo URL or upload is required.' });
      return;
    }

    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      sku,
      category,
      nameEn,
      nameSo,
      descriptionEn,
      descriptionSo,
      price: Math.round(price * 100) / 100,
      compareAtPrice: compareAtRaw !== null ? Math.round(compareAtRaw * 100) / 100 : null,
      imageUrl,
      inStock,
      featured,
      dimensions,
      createdAt: now,
      updatedAt: now,
    };

    await mutateDatabase((db) => {
      db.products.unshift(product);
    });

    res.status(201).json({ product });
  });

  app.put('/api/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeString(req.params.id, 64);
    const body = req.body ?? {};
    const category = body.category;
    const nameEn = sanitizeString(body.nameEn, 120);
    const nameSo = sanitizeString(body.nameSo, 120);
    const descriptionEn = sanitizeString(body.descriptionEn, 1000);
    const descriptionSo = sanitizeString(body.descriptionSo, 1000);
    const sku = sanitizeString(body.sku, 40);
    const dimensions = sanitizeString(body.dimensions, 80);
    const imageUrl = sanitizeString(body.imageUrl, 500);
    const price = Number(body.price);
    const compareAtRaw =
      body.compareAtPrice === null || body.compareAtPrice === '' || body.compareAtPrice === undefined
        ? null
        : Number(body.compareAtPrice);

    if (!isCategoryId(category)) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    if (!nameEn || !nameSo) {
      res.status(400).json({ error: 'Product name is required in both English and Somali.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
      res.status(400).json({ error: 'Price must be a valid USD amount greater than 0.' });
      return;
    }
    if (compareAtRaw !== null && (!Number.isFinite(compareAtRaw) || compareAtRaw <= 0)) {
      res.status(400).json({ error: 'Compare-at price must be greater than 0.' });
      return;
    }
    if (!isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'A valid product photo URL or upload is required.' });
      return;
    }

    const updated = await mutateDatabase((db) => {
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        return null;
      }
      const existing = db.products[idx];
      const next: Product = {
        ...existing,
        sku: sku || existing.sku,
        category,
        nameEn,
        nameSo,
        descriptionEn,
        descriptionSo,
        price: Math.round(price * 100) / 100,
        compareAtPrice: compareAtRaw !== null ? Math.round(compareAtRaw * 100) / 100 : null,
        imageUrl,
        inStock: body.inStock !== undefined ? Boolean(body.inStock) : existing.inStock,
        featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
        dimensions,
        updatedAt: new Date().toISOString(),
      };
      db.products[idx] = next;
      return next;
    });

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    res.json({ product: updated });
  });

  app.patch('/api/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeString(req.params.id, 64);
    const body = req.body ?? {};

    if (body.category !== undefined && !isCategoryId(body.category)) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }

    let nextPrice: number | undefined;
    if (body.price !== undefined) {
      const parsed = Number(body.price);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) {
        res.status(400).json({ error: 'Price must be a valid USD amount greater than 0.' });
        return;
      }
      nextPrice = Math.round(parsed * 100) / 100;
    }

    const updated = await mutateDatabase((db) => {
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        return null;
      }
      const existing = db.products[idx];
      const next: Product = {
        ...existing,
        category: body.category !== undefined ? (body.category as CategoryId) : existing.category,
        price: nextPrice !== undefined ? nextPrice : existing.price,
        inStock: body.inStock !== undefined ? Boolean(body.inStock) : existing.inStock,
        featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
        updatedAt: new Date().toISOString(),
      };
      db.products[idx] = next;
      return next;
    });

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    res.json({ product: updated });
  });

  app.delete('/api/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeString(req.params.id, 64);
    const removed = await mutateDatabase((db) => {
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        return false;
      }
      db.products.splice(idx, 1);
      return true;
    });

    if (!removed) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const customerName = sanitizeString(body.customerName, 120);
    const customerPhone = sanitizeString(body.customerPhone, 40);
    const city = sanitizeString(body.city, 80);
    const address = sanitizeString(body.address, 250);
    const notes = sanitizeString(body.notes, 400);
    const language: Language = body.language === 'so' ? 'so' : 'en';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerPhone || !city || !address) {
      res.status(400).json({ error: 'Name, phone number, city, and address are required.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Order must contain between 1 and 50 items.' });
      return;
    }

    try {
      const created = await mutateDatabase((db) => {
        const orderItems: OrderItem[] = [];
        let subtotal = 0;

        for (const raw of rawItems) {
          const productId = sanitizeString(raw?.productId, 64);
          const qty = Number(raw?.quantity);
          if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 99) {
            throw new Error('INVALID_ITEM');
          }
          const product = db.products.find((p) => p.id === productId);
          if (!product) {
            throw new Error('PRODUCT_NOT_FOUND');
          }
          orderItems.push({
            productId: product.id,
            sku: product.sku,
            nameEn: product.nameEn,
            nameSo: product.nameSo,
            price: product.price,
            quantity: qty,
            imageUrl: product.imageUrl,
          });
          subtotal += product.price * qty;
        }

        const roundedSubtotal = Math.round(subtotal * 100) / 100;
        const orderCode = `YD-${db.nextOrderSeq}`;
        db.nextOrderSeq += 1;

        const whatsappUrl = buildWhatsAppOrderUrl({
          orderCode,
          customerName,
          customerPhone,
          city,
          address,
          notes,
          language,
          items: orderItems,
          subtotal: roundedSubtotal,
        });

        const now = new Date().toISOString();
        const order: Order = {
          id: `ord-${crypto.randomUUID().slice(0, 8)}`,
          orderCode,
          customerName,
          customerPhone,
          city,
          address,
          notes,
          language,
          items: orderItems,
          subtotal: roundedSubtotal,
          status: 'pending',
          whatsappUrl,
          createdAt: now,
          updatedAt: now,
        };

        db.orders.unshift(order);
        return order;
      });

      res.status(201).json({ order: created });
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_ITEM') {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }
      if (err instanceof Error && err.message === 'PRODUCT_NOT_FOUND') {
        res.status(400).json({ error: 'One or more products in your cart are no longer available.' });
        return;
      }
      res.status(500).json({ error: 'Could not process order.' });
    }
  });

  app.get('/api/orders', requireAdmin, (_req: Request, res: Response) => {
    const db = getDatabaseSnapshot();
    res.json({ orders: db.orders });
  });

  app.patch('/api/orders/:id', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeString(req.params.id, 64);
    const status = req.body?.status;
    if (!isOrderStatus(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const updated = await mutateDatabase((db) => {
      const idx = db.orders.findIndex((o) => o.id === id);
      if (idx === -1) {
        return null;
      }
      db.orders[idx] = {
        ...db.orders[idx],
        status,
        updatedAt: new Date().toISOString(),
      };
      return db.orders[idx];
    });

    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: updated });
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_DIR));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YUUSUF DECOR server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
