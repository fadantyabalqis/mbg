import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const FIREBASE_CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');

interface FirebaseConfigSubset {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}

function loadFirebaseConfig(): FirebaseConfigSubset | null {
  try {
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigSubset>;
    if (
      typeof parsed.projectId === 'string' &&
      typeof parsed.firestoreDatabaseId === 'string' &&
      typeof parsed.apiKey === 'string'
    ) {
      return {
        projectId: parsed.projectId,
        firestoreDatabaseId: parsed.firestoreDatabaseId,
        apiKey: parsed.apiKey,
      };
    }
    return null;
  } catch {
    return null;
  }
}

const firebaseCfg = loadFirebaseConfig();

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Simple in-memory rate limiter for public upload endpoint (15 uploads / 5 min per IP)
const uploadRateMap = new Map<string, number[]>();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (uploadRateMap.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    uploadRateMap.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  uploadRateMap.set(ip, timestamps);
  return false;
}

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const ALLOWED_FS_METHODS = new Set(['GET', 'POST', 'PATCH', 'DELETE']);

function isAllowedFirestoreSubPath(subPath: string): boolean {
  if (!subPath || subPath.length > 512) return false;
  if (subPath.includes('..') || subPath.includes('\\') || !/^[a-zA-Z0-9_/:.-]+$/.test(subPath)) {
    return false;
  }
  return (
    subPath === 'documents:runQuery' ||
    subPath === 'documents:commit' ||
    subPath === 'documents:batchGet' ||
    subPath.startsWith('documents/')
  );
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Same-origin Firestore v1 REST proxy forwarding Firebase Auth ID token so firestore.rules stay enforced
  app.use('/api/fs', async (req: Request, res: Response) => {
    if (!firebaseCfg) {
      res.status(500).json({ error: { message: 'Konfigurasi Firebase tidak ditemukan di server.' } });
      return;
    }
    if (!ALLOWED_FS_METHODS.has(req.method)) {
      res.status(405).json({ error: { message: 'Metode HTTP tidak diizinkan.' } });
      return;
    }

    const subPath = req.url.split('?')[0].replace(/^\/+/, '');
    if (!isAllowedFirestoreSubPath(subPath)) {
      res.status(400).json({ error: { message: 'Path Firestore tidak valid.' } });
      return;
    }

    const upstreamUrl = `https://firestore.googleapis.com/v1/projects/${firebaseCfg.projectId}/databases/${firebaseCfg.firestoreDatabaseId}/${subPath}?key=${encodeURIComponent(firebaseCfg.apiKey)}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && /^Bearer [A-Za-z0-9._-]+$/.test(authHeader)) {
      headers.Authorization = authHeader;
    }

    try {
      const hasBody = req.method === 'POST' || req.method === 'PATCH';
      const upstream = await fetch(upstreamUrl, {
        method: req.method,
        headers,
        body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
        signal: AbortSignal.timeout(15000),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan Firestore.';
      res.status(502).json({ error: { message } });
    }
  });

  app.post('/api/upload', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ error: 'Terlalu banyak unggahan foto. Tunggu beberapa menit sebelum mencoba lagi.' });
      return;
    }

    const body = req.body as { dataUrl?: unknown };
    if (!body || typeof body.dataUrl !== 'string') {
      res.status(400).json({ error: 'Format data gambar tidak valid.' });
      return;
    }

    const match = body.dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Hanya file gambar JPEG, PNG, atau WebP yang diperbolehkan.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 550 * 1024) {
      res.status(413).json({ error: 'Ukuran foto melebihi batas 500 KB setelah kompresi.' });
      return;
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Isi file tidak cocok dengan format gambar yang diizinkan.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, filename);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Path penyimpanan tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({
      url: `/uploads/${filename}`,
      sizeBytes: buffer.byteLength,
      uploadedAt: new Date().toISOString(),
    });
  });

  app.use('/uploads', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    next();
  }, express.static(UPLOAD_DIR));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiMBG server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SiMBG server:', err);
  process.exit(1);
});
