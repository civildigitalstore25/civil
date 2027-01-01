import app from './app.js';
import { config } from './config/index.js';
import { ensureDbReady } from './config/db.js';
import { startAutoBlog } from './services/blogAuto.js';
import { startReviewRequests } from './services/reviewRequests.js';

const startServer = async () => {
  try {
    await ensureDbReady();
    startReviewRequests();
    startAutoBlog();

    // Behind nginx on the VPS: listen on loopback only (HOST overrides).
    app.listen(config.port, config.host, () => {
      console.log(`Server running on ${config.host}:${config.port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// On Vercel, the platform invokes the exported app — do not call listen().
if (!process.env.VERCEL) {
  void startServer();
}

export default app;
