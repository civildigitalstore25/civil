import app from './app.js';
import { config } from './config/index.js';
import { ensureDbReady } from './config/db.js';
import { startAutoBlog } from './services/blogAuto.js';
import { startReviewRequests } from './services/reviewRequests.js';

const RETRY_MS = 2000;

// Behind nginx on the VPS: listen on loopback only (HOST overrides).
const listen = () =>
  new Promise<void>((resolve, reject) => {
    // Express 5 also calls this when listening fails, for example while the old server still holds the port.
    app.listen(config.port, config.host, (error?: Error) => (error ? reject(error) : resolve()));
  });

/**
 * Keeps trying instead of exiting: after a few quick exits the process manager stops restarting
 * the server, and the store then stays down until someone notices.
 */
const untilDone = async (step: string, run: () => Promise<void>): Promise<void> => {
  for (;;) {
    try {
      await run();
      return;
    } catch (error) {
      console.error(`${step} failed, trying again in ${RETRY_MS / 1000} seconds:`, error instanceof Error ? error.message : error);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
};

const startServer = async () => {
  await untilDone('Connecting to the database', ensureDbReady);
  await untilDone('Starting the server', listen);
  console.log(`Server running on ${config.host}:${config.port}`);
  startReviewRequests();
  startAutoBlog();
};

// On Vercel, the platform invokes the exported app — do not call listen().
if (!process.env.VERCEL) {
  void startServer();
}

export default app;
