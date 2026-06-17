import type { UserProfile } from './models';

// ── Default profile (generic placeholder) ────────────────────────────────────
// This is the ONLY place the default profile is defined. Anyone who builds or
// forks this extension gets these generic, non-personal values on first run.
// Customize your own profile from the Settings tab in the side panel — it's
// persisted to local IndexedDB and is never overwritten by app code again.
export const DEFAULT_PROFILE: UserProfile = {
  id: 1,
  mode: 'HYBRID',
  skills: ['your-skill-1', 'your-skill-2', 'your-skill-3'],
  domains: ['engineering', 'ai', 'art', 'medical', 'business'],
  targetClients: [],
  minBudget: 0,
  avoidKeywords: [],
  domainWeights: {
    engineering: 20,
    ai: 20,
    art: 20,
    medical: 20,
    business: 20,
  },
  includeClientPIIInExports: false,
};
