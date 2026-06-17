// Content Script injected into https://www.upwork.com/*
// Upwork Radar Intelligence Extractor V2
import { log } from '../core/debug';
log("Upwork Radar Content Script Loaded - V2 Data Collector");

// ── Helpers ───────────────────────────────────────────────────────────────────

const sentJobSignatures = new Set<string>();

function getJobSignature(job: any): string {
  return `${job.id}|${job.title}|${job.description.length}|${job.budgetType}|${job.budgetAmount}|${job.proposals}|${job.client?.paymentVerified}|${job.client?.totalSpent}`;
}

function sendJobsToBackground(jobs: any[], trigger: string) {
  const newOrUpdatedJobs = jobs.filter(job => {
    const sig = getJobSignature(job);
    if (sentJobSignatures.has(sig)) {
      return false;
    }
    sentJobSignatures.add(sig);
    return true;
  });

  if (newOrUpdatedJobs.length === 0) {
    log(`[RADAR] Scanned ${jobs.length} jobs, but all were identical to cache. Trigger: ${trigger}`);
    return;
  }

  log(`[RADAR] Sending ${newOrUpdatedJobs.length} of ${jobs.length} jobs to background (trigger: ${trigger})`);
  try {
    chrome.runtime.sendMessage(
      { type: "AUTO_SCANNED_JOBS", payload: newOrUpdatedJobs },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error("[RADAR] Runtime error:", chrome.runtime.lastError.message);
        } else {
          log("[RADAR] Background response:", response);
        }
      }
    );
  } catch (e) {
    console.error("[RADAR] sendMessage exception:", e);
  }
}

// ── Job extractor ─────────────────────────────────────────────────────────────

export function extractJobs() {
  const SELECTORS = {
    jobContainer: '[data-test="job-tile-list"] > section, [data-test="job-tile-list"] > div, section.up-card-section',
    title: 'h2.job-tile-title a, h3.job-tile-title a, a.up-n-link',
    description: '[data-test="job-description-text"], .job-description',
    budgetLabel: '[data-test="job-type-label"]',
    proposals: '[data-test="proposals-tier"]',
    postedOn: '[data-test="posted-on"]',
    paymentVerified: '[data-test="payment-verification-status"] svg',
    clientSpend: '[data-test="client-spendings"], [data-test="client-spend"], [data-test="client-history"] strong',
    clientCountry: '[data-test="client-country"]',
    skills: '[data-test="job-skills"] a, .up-skill-wrapper a',
    rating: '.up-rating-background .up-sr-only'
  };

  const jobElements = document.querySelectorAll(SELECTORS.jobContainer);
  log(`Radar Collector: Found ${jobElements.length} job containers using primary selectors.`);

  const jobs: any[] = [];
  let failures = 0;

  jobElements.forEach((el, index) => {
    try {
      const titleEl = el.querySelector(SELECTORS.title);
      if (!titleEl) return;

      const title = titleEl.textContent?.trim() || "";
      let url = titleEl.getAttribute('href') || "";
      if (url.startsWith('/')) url = 'https://www.upwork.com' + url;

      const match = url.match(/~(.*?)\?/);
      const id = match ? `~${match[1]}` : `job_${Date.now()}_${index}`;

      const descEl = el.querySelector(SELECTORS.description);
      const description = descEl?.textContent?.trim() || "";

      let budgetType = 'FIXED';
      let budgetAmount = '';
      const budgetEl = el.querySelector(SELECTORS.budgetLabel);
      if (budgetEl) {
        const text = budgetEl.textContent?.trim() || "";
        if (text.toLowerCase().includes('hourly')) budgetType = 'HOURLY';
        const amountMatch = text.match(/\$[\d,.]+(?:\s*-\s*\$[\d,.]+)?/);
        if (amountMatch) budgetAmount = amountMatch[0];
      }
      if (!budgetAmount) {
        const strongs = el.querySelectorAll('strong');
        for (const s of strongs) {
          const t = s.textContent?.trim() || "";
          if (t.startsWith('$')) { budgetAmount = t; break; }
        }
      }

      let proposals = 'Unknown';
      const propEl = el.querySelector(SELECTORS.proposals);
      if (propEl) proposals = propEl.textContent?.trim() || "Unknown";

      let paymentVerified = false;
      let totalSpent = '';
      let hireRate = '';
      let country = '';
      let rating = '';

      const paymentVerifiedEl = el.querySelector(SELECTORS.paymentVerified);
      if (paymentVerifiedEl) paymentVerified = true;

      const clientInfoEls = el.querySelectorAll(SELECTORS.clientSpend);
      clientInfoEls.forEach(cEl => {
        const txt = cEl.textContent?.trim() || "";
        if (txt.includes('spent') || txt.includes('$')) {
          totalSpent = txt.replace('spent', '').trim();
        }
      });

      const locationEl = el.querySelector(SELECTORS.clientCountry);
      if (locationEl) country = locationEl.textContent?.trim() || "";

      const ratingEl = el.querySelector(SELECTORS.rating);
      if (ratingEl) rating = ratingEl.textContent?.trim() || "";

      const skills: string[] = [];
      const skillEls = el.querySelectorAll(SELECTORS.skills);
      skillEls.forEach(s => {
        const skillTxt = s.textContent?.trim();
        if (skillTxt) skills.push(skillTxt);
      });

      let postedTime = '';
      const timeEl = el.querySelector(SELECTORS.postedOn);
      if (timeEl) postedTime = timeEl.textContent?.trim() || "";

      const jobObj = {
        id, url, title, description, budgetType, budgetAmount,
        proposals, postedTime, skills,
        client: { paymentVerified, totalSpent, hireRate, country, rating },
        state: 'NEW',
        scannedAt: Date.now()
      };

      if (index === 0) {
        log("Radar Collector: First Extracted Job Object:", jobObj);
      }
      jobs.push(jobObj);
    } catch (e) {
      failures++;
      console.error("Radar Collector Error parsing job element:", e);
    }
  });

  log(`Radar Collector: Extraction complete. Success: ${jobs.length}. Failures: ${failures}.`);
  return jobs;
}

// ── Initial scan (jobs already in DOM when script injects) ────────────────────
function initialScan() {
  const jobs = extractJobs();
  if (jobs.length > 0) {
    sendJobsToBackground(jobs, 'initial-load');
  } else {
    log("[RADAR] No jobs found on initial scan – waiting for mutations.");
  }
}

// ── Infinite-scroll observer ──────────────────────────────────────────────────
let scanDebounce: ReturnType<typeof setTimeout> | null = null;
let observer: MutationObserver | null = null;

if (typeof window !== 'undefined' && typeof MutationObserver !== 'undefined') {
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        if (scanDebounce) clearTimeout(scanDebounce);
        scanDebounce = setTimeout(() => {
          log("[RADAR] Auto-scanning new infinite scroll jobs...");
          const newJobs = extractJobs();
          sendJobsToBackground(newJobs, 'mutation-observer');
        }, 1000);
        break;
      }
    }
  });
}

function startObserver() {
  if (!observer) return;
  const containerSelectors = [
    '.up-card-list',
    '[data-test="job-tile-list"]',
    '[data-test="feed"]',
    'main',
    '#main'
  ];
  const container = document.querySelector(containerSelectors.join(', '));
  if (container) {
    observer.observe(container, { childList: true, subtree: true });
    log("Radar: Infinite Scroll Observer Started");
  } else {
    setTimeout(startObserver, 2000);
  }
}

if (typeof window !== 'undefined') {
  startObserver();
  // Small delay to let the page finish its initial React hydration
  setTimeout(initialScan, 1500);
}

// ── SCAN_NOW handler (triggered from side panel) ──────────────────────────────
chrome.runtime.onMessage.addListener((
  request: any,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response?: any) => void
) => {
  if (request.action === "SCAN_NOW") {
    log("[RADAR] SCAN_NOW received");
    const jobs = extractJobs();
    log(`[RADAR] Extracted ${jobs.length} detailed jobs.`);
    sendResponse({ jobs });
  }
  return true;
});
