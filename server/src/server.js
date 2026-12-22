import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { seedDefaultTeacher } from './utils/seedTeacher.js';
import { startCleanupCron } from './jobs/cleanupSignupPhotos.js';
import { startMonthlyFeesCron } from './jobs/generateMonthlyFeesCron.js';
import { backfillBillingStartMonth } from './jobs/backfillBillingStartMonth.js';
import { createApp } from './app.js';

async function bootstrap() {
  await connectDB();
  await seedDefaultTeacher();
  await backfillBillingStartMonth();
  startCleanupCron();
  startMonthlyFeesCron();

  const app = createApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[Server] Sahitya Bhavan API running at http://0.0.0.0:${env.port} (${env.nodeEnv})`);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
