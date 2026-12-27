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
  const { app, store, firestoreSync } = createApp();

  try {
    const syncStatus = await firestoreSync.connectAndHydrate(store);
    if (syncStatus.firestoreConnected) {
      console.log(
        `Persistensi server-side aktif (${syncStatus.persistenceState}, hidrasi: ${syncStatus.hydrationStatus}).`
      );
    } else if (syncStatus.persistenceState === 'PERSISTENCE_UNAVAILABLE') {
      console.error(
        'PERINGATAN: Persistensi server-side tidak tersedia (PERSISTENCE_UNAVAILABLE). Permintaan data dilindungi secara fail-closed.'
      );
    } else {
      console.warn(
        `INFO: Berjalan dalam mode non-produksi eksplisit (${syncStatus.persistenceState}).`
      );
    }
  } catch {
    console.warn(
      'INFO: Sinkronisasi awal persistensi dilewati karena kesalahan sementara.'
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

  // ARFF CORE uses Google SSO + RBAC exclusively; no static admin password env var is required.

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
