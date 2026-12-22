import cron from 'node-cron';
import { Student } from '../models/Student.js';
import { isCloudinaryConfigured, storageService } from '../services/storageService.js';

/**
 * Deletes uploaded signup photos in students/profile older than 24h
 * that are not linked to any Student document.
 */
export async function runSignupPhotoCleanup() {
  if (!isCloudinaryConfigured) return;

  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const resources = await storageService.listOrphanedProfileAssetsOlderThan(cutoff);
    if (resources.length === 0) return;

    const linkedIds = new Set(
      (await Student.find({ 'photo.publicId': { $ne: '' } }).select('photo.publicId').lean())
        .map((s) => s.photo?.publicId)
        .filter(Boolean)
    );

    let deleted = 0;
    for (const asset of resources) {
      if (!linkedIds.has(asset.public_id)) {
        await storageService.delete(asset.public_id, asset.resource_type || 'image');
        deleted += 1;
      }
    }

    if (deleted > 0) {
      console.log(`[Cleanup] Removed ${deleted} orphaned signup photo(s) from Cloudinary.`);
    }
  } catch (err) {
    console.warn('[Cleanup] Signup photo cleanup error:', err.message);
  }
}

export function startCleanupCron() {
  // Runs daily at 03:00 AM IST
  cron.schedule(
    '0 3 * * *',
    () => {
      void runSignupPhotoCleanup();
    },
    { timezone: 'Asia/Kolkata' }
  );
}
