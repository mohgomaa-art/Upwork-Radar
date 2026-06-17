import type { Job, Analysis, UserProfile } from './models';
import { log } from './debug';
import { generatePrompt } from './ai_generator';

// ── Robust clipboard writer ───────────────────────────────────────────────────
// navigator.clipboard.writeText() can silently fail in an MV3 side panel
// context if the panel doesn't have focus, or if clipboardWrite permission
// isn't granted. The textarea execCommand fallback catches that case.
export async function writeToClipboard(text: string): Promise<void> {
  // Primary: modern Clipboard API (requires clipboardWrite permission)
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (e) {
      console.warn('[RADAR Clipboard] navigator.clipboard failed, using fallback:', e);
    }
  }

  // Fallback: hidden textarea + execCommand
  const el = document.createElement('textarea');
  el.value = text;
  el.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
  document.body.appendChild(el);
  el.focus();
  el.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(el);
  if (!ok) throw new Error('execCommand copy failed');
}

// ── Public copy functions ─────────────────────────────────────────────────────

export async function copyJobJSON(job: Job, analysis?: Analysis): Promise<void> {
  const payload = { ...job, analysis: analysis || null };
  await writeToClipboard(JSON.stringify(payload, null, 2));
  log('[RADAR Clipboard] Copied JSON for job:', job.id);
}

export async function copySelectionJSON(jobs: Job[], analyses: Analysis[]): Promise<void> {
  const payload = jobs.map(job => ({
    ...job,
    analysis: analyses.find(a => a.jobId === job.id) || null
  }));
  await writeToClipboard(JSON.stringify(payload, null, 2));
  log('[RADAR Clipboard] Copied JSON for', jobs.length, 'jobs');
}

export async function copyAIPackage(
  jobs: Job[],
  analyses: Analysis[],
  profile: UserProfile
): Promise<void> {
  const prompt = generatePrompt(jobs, analyses, profile);
  await writeToClipboard(prompt);
  log('[RADAR Clipboard] Copied AI Package for', jobs.length, 'jobs');
}
