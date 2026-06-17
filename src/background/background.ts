// Upwork Radar - Background Service Worker
// ==========================================
import { db } from '../core/db';
import { ScoringEngine } from '../core/scoring';
import { DEFAULT_PROFILE } from '../core/defaultProfile';
import { log } from '../core/debug';
import type { Job } from '../core/models';

log("[RADAR BG] Service Worker Started");

// ── Sidebar opens on action click ────────────────────────────────────────────
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

// ── Install: seed default profile if none exists (one-time, never overwritten) ─
chrome.runtime.onInstalled.addListener(() => {
  log("[RADAR BG] Installed");
  db.profiles.count().then(c => {
    if (c === 0) {
      log("[RADAR BG] Seeding default profile");
      db.profiles.add(DEFAULT_PROFILE);
    } else {
      log("[RADAR BG] Profile already present (count:", c + ")");
    }
  });
});

// ── Core job processing ───────────────────────────────────────────────────────
async function processIncomingJobs(jobs: Job[]) {
  log("[RADAR BG] Processing jobs:", jobs?.length);

  // ── DB health check ─────────────────────────────────────────────────────────
  try {
    const jobCount = await db.jobs.count();
    const analysisCount = await db.analyses.count();
    log("[RADAR BG] DB opened. Jobs:", jobCount, "Analyses:", analysisCount);
  } catch (dbErr) {
    console.error("[RADAR BG] DB open failed:", dbErr);
    throw dbErr;
  }

  // ── Load/seed profile (never overwrite an existing user profile) ───────────
  let profile = await db.profiles.get(1);
  if (!profile) {
    log("[RADAR BG] No profile found – seeding default");
    await db.profiles.add(DEFAULT_PROFILE);
    profile = DEFAULT_PROFILE;
  }

  const engine = new ScoringEngine(profile);

  // ── Deduplicate ─────────────────────────────────────────────────────────────
  const jobsToInsert: Job[] = [];
  const analysesToInsert: ReturnType<typeof engine.analyze>[] = [];

  for (const job of jobs) {
    const exists = await db.jobs.get(job.id);
    if (!exists) {
      jobsToInsert.push(job);
      analysesToInsert.push(engine.analyze(job));
    }
  }

  if (jobsToInsert.length === 0) {
    log("[RADAR BG] No new jobs to insert (all duplicates).");
    return;
  }

  // ── DB write ─────────────────────────────────────────────────────────────────
  log("[RADAR BG] Writing jobs:", jobsToInsert.length);
  try {
    await db.jobs.bulkAdd(jobsToInsert);
    await db.analyses.bulkAdd(analysesToInsert);
    const newJobCount = await db.jobs.count();
    const newAnalysisCount = await db.analyses.count();
    log(`[RADAR BG] Saved and scored: ${jobsToInsert.length} new jobs. DB now has ${newJobCount} jobs / ${newAnalysisCount} analyses.`);
  } catch (writeErr) {
    console.error("[RADAR BG] DB write failed:", writeErr);
    throw writeErr;
  }
}

// ── Message listener (must be synchronous so `return true` keeps port open) ──
chrome.runtime.onMessage.addListener((
  message: any,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response?: any) => void
) => {
  // Only accept messages from this extension's own content script / side panel.
  // Without this check, any other installed extension could send JOBS_SCANNED
  // messages and inject arbitrary job records into the local database.
  if (sender.id !== chrome.runtime.id) {
    console.warn('[RADAR BG] Rejected message from foreign sender:', sender.id);
    return false;
  }

  const type: string = message?.type;
  const payloadSize: number = message?.payload?.length ?? 0;

  if (type === 'JOBS_SCANNED' || type === 'AUTO_SCANNED_JOBS') {
    log("[RADAR BG] Message received:", type, "| Payload size:", payloadSize);

    processIncomingJobs(message.payload)
      .then(() => {
        log("[RADAR BG] sendResponse: saved");
        sendResponse({ status: 'saved' });
      })
      .catch(e => {
        console.error("[RADAR BG] Processing failed:", e);
        sendResponse({ status: 'error', error: String(e) });
      });

    return true; // keep the message channel open for async response
  }
});

log("[RADAR BG] Listener Registered");
