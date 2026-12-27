import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startServer(): Promise<void> {
  const { app, store, firestoreSync, services } = createApp();
  await services.auth.ensureEnvAdmin();

  try {
    const syncStatus = await firestoreSync.connectAndHydrate(store);
    if (syncStatus.firestoreConnected) {
      console.log('Persistensi Cloud Firestore server-side aktif untuk Tahap 2.');
    } else if (syncStatus.reason === 'iam_permission_denied') {
      console.warn(
        'INFO: Izin IAM Firestore belum aktif untuk sinkronisasi Tahap 2. Berjalan sementara dengan adaptor memori.'
      );
    }
  } catch (err) {
    console.warn(
      'INFO: Sinkronisasi awal Firestore dilewati karena kesalahan sementara. Berjalan dengan adaptor memori.',
      err instanceof Error ? err.message : err
    );
  }

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Build output not found.');
      }
    });
  }

  if (services.auth.isBootstrapRequired()) {
    console.warn(
      'PERINGATAN: Akun System Administrator awal belum dikonfigurasi. Setel ARFF_ADMIN_PASSWORD di environment server sebelum publikasi.'
    );
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARFF-GOMS CGK server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Menerima sinyal ${signal}, menutup server secara bertahap...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start ARFF-GOMS CGK server:', err);
  process.exit(1);
});
