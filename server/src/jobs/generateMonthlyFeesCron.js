import cron from 'node-cron';
import { generateMonthlyFeesForMonth } from '../controllers/feesController.js';

export function startMonthlyFeesCron() {
  // Runs at 00:05 AM IST on the 1st of every month
  cron.schedule(
    '5 0 1 * *',
    () => {
      void generateMonthlyFeesForMonth().then((res) => {
        console.log(`[Cron] Monthly fees ensured for ${res.month}: ${res.created} new row(s).`);
      });
    },
    { timezone: 'Asia/Kolkata' }
  );
}
