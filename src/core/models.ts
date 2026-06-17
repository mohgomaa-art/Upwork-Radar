export type ApplicationMode = 'ENGINEERING' | 'CREATIVE' | 'HYBRID';

export interface Job {
  id: string;
  url: string;
  title: string;
  description: string;
  budgetType: 'HOURLY' | 'FIXED';
  budgetAmount?: string; // e.g. "$50.00" or "$20.00 - $40.00"
  proposals: string; // e.g. "Less than 5", "20 to 50"
  postedTime: string;
  skills: string[];
  client: Client;
  state: 'NEW' | 'SAVED' | 'APPLIED' | 'IGNORED';
  scannedAt: number;
}

export interface Client {
  paymentVerified: boolean;
  totalSpent?: string; // e.g. "$10K+"
  hireRate?: string; // e.g. "75%"
  country?: string;
  rating?: string;
}

export interface Analysis {
  jobId: string;
  interestScore: number;
  skillScore: number;
  intentScore: number;
  strategicValueScore: number;
  totalScore: number;
  isDreamOpportunity: boolean;
  isHiddenGem: boolean;
  winProbability: 'VERY HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY LOW';
  recommendation: '🏆 BEST TODAY' | 'APPLY NOW' | 'STRONG MATCH' | 'REVIEW' | 'LOW PRIORITY' | 'IGNORE';
  explanation: string;
  primaryDomain?: string;
  scoreBreakdown?: {
    positive: Array<{ name: string; score: number }>;
    negative: Array<{ name: string; score: number }>;
  };
  opportunityIntelligence?: {
    whyThisJob: string;
    whyYou: string;
    winningAngle: string;
    portfolioMatch: string;
    proposalDifficulty: 'Low' | 'Medium' | 'High';
    expectedCompetition: 'Low' | 'Medium' | 'High';
    expectedConversion: 'Low' | 'Medium' | 'High';
  };
  opportunityTypes?: string[];
  careerFit?: number;
  portfolioMatchScore?: number;
  clientQuality?: number;
  winProbabilityScore?: number;
  recurringPotential?: number;
}

export interface UserProfile {
  id: number;
  mode: ApplicationMode;
  skills: string[];
  domains: string[];
  targetClients: string[];
  minBudget: number;
  avoidKeywords: string[];
  domainWeights?: {
    engineering: number;
    ai: number;
    art: number;
    medical: number;
    business: number;
  };
  // When false (default), client financial/identity fields (totalSpent,
  // hireRate, country, rating) are stripped from the "Copy AI Package"
  // clipboard export so they aren't pasted into a third-party AI service.
  includeClientPIIInExports?: boolean;
}
