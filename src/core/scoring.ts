import type { Job, Analysis, UserProfile } from './models';

// Word-boundary exact match utility to prevent substring collision issues (e.g. matching 'rag' in 'dragon' or 'coverage')
export function matchesKeyword(text: string, kw: string): boolean {
  const escaped = kw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const regexStr = escaped.match(/^[a-zA-Z0-9_]+$/) 
    ? `\\b${escaped}\\b` 
    : escaped;
  const regex = new RegExp(regexStr, 'i');
  return regex.test(text);
}

// Structured DNA Configurations
const DNA_CONFIG = {
  artistic: {
    fantasy: ['fantasy', 'myth', 'dragon', 'dungeon', 'magical', 'elf', 'knight', 'arcane', 'lore'],
    anime: ['anime', 'manga', 'otaku', 'webtoon', 'chibi', 'lineart', 'line art', 'cel shading'],
    comic: ['comic', 'comic book', 'storyboard', 'cartoon', 'panel', 'graphic novel', 'vfx'],
    manga: ['manga', 'mangaka', 'screentones', 'panels'],
    vexel: ['vexel', 'vexel art', 'digital portrait', 'tracing art'],
    characterDesign: ['character design', 'concept art', 'character sheet', 'mascot'],
    environment: ['environment art', 'landscape', 'background art', 'scene design', 'environment design'],
    coverArt: ['cover art', 'book cover', 'album art', 'poster design'],
    illustration: ['illustration', 'illustrator', 'drawing', 'painting', 'digital artist', 'digital illustration', 'visual development', 'art direction']
  },
  ai: {
    agents: ['ai agent', 'crewai', 'autogen', 'agentic', 'agents', 'langchain', 'langgraph', 'chatbot'],
    rag: ['rag', 'vector database', 'pinecone', 'chroma', 'qdrant', 'milvus', 'embeddings', 'semantic search', 'indexing', 'llama-index'],
    imageGen: ['midjourney', 'stable diffusion', 'flux', 'lora', 'image generation', 'prompt engineering', 'try-on', 'image segmentation', 'cv', 'computer vision', 'identity preservation', 'try-on models']
  },
  engineering: {
    python: ['python', 'django', 'fastapi', 'flask', 'pandas', 'numpy', 'pyqt'],
    automation: ['automation', 'scraper', 'web scraping', 'selenium', 'playwright', 'puppeteer', 'cron', 'beautifulsoup', 'scripting', 'workflow automation'],
    apis: ['fastapi', 'api', 'endpoints', 'backend', 'swagger'],
    desktop: ['desktop app', 'desktop application', 'pyqt', 'electron']
  },
  medical: {
    education: ['medical education', 'usmle', 'plab', 'medical school', 'medical student', 'clinical education', 'osce', 'medical content', 'medical writer', 'medical illustrator', 'medical training', 'medical quiz', 'medical question bank', 'healthcare education'],
    clinical: ['healthcare', 'clinic', 'clinical', 'patient', 'nursing', 'hospital'],
    edtech: ['edtech', 'learning management system', 'lms', 'canvas', 'moodle', 'anki', 'flashcards', 'question bank', 'quiz generator', 'exam prep', 'learning platform', 'education platform']
  }
};

export class ScoringEngine {
  profile: UserProfile;

  constructor(profile: UserProfile) {
    this.profile = profile;
  }

  public analyze(job: Job): Analysis {
    // 1. Setup User Weights
    const weights = this.profile.domainWeights || {
      engineering: 10,
      ai: 20,
      art: 70,
      medical: 0,
      business: 0
    };

    const textToAnalyze = (job.title + " " + job.description).toLowerCase();

    // 2. Count matches within DNA categories
    let matchedArtSubcategories = 0;
    let matchedAiSubcategories = 0;
    let matchedEngSubcategories = 0;
    let matchedMedSubcategories = 0;

    const matchedArtNames: string[] = [];
    const matchedAiNames: string[] = [];
    const matchedEngNames: string[] = [];
    const matchedMedNames: string[] = [];

    // Check Artistic DNA
    for (const [subName, keywords] of Object.entries(DNA_CONFIG.artistic)) {
      const matches = keywords.some(kw => matchesKeyword(textToAnalyze, kw));
      if (matches) {
        matchedArtSubcategories++;
        matchedArtNames.push(subName);
      }
    }

    // Check AI DNA
    for (const [subName, keywords] of Object.entries(DNA_CONFIG.ai)) {
      const matches = keywords.some(kw => matchesKeyword(textToAnalyze, kw));
      if (matches) {
        matchedAiSubcategories++;
        matchedAiNames.push(subName);
      }
    }

    // Check Engineering DNA
    for (const [subName, keywords] of Object.entries(DNA_CONFIG.engineering)) {
      const matches = keywords.some(kw => matchesKeyword(textToAnalyze, kw));
      if (matches) {
        matchedEngSubcategories++;
        matchedEngNames.push(subName);
      }
    }

    // Check Medical DNA
    for (const [subName, keywords] of Object.entries(DNA_CONFIG.medical)) {
      const matches = keywords.some(kw => matchesKeyword(textToAnalyze, kw));
      if (matches) {
        matchedMedSubcategories++;
        matchedMedNames.push(subName);
      }
    }

    // Calculate normalized sub-scores (0 - 100)
    const artisticScore = Math.min(100, Math.round((matchedArtSubcategories / 3) * 100));
    const aiScore = Math.min(100, Math.round((matchedAiSubcategories / 2) * 100));
    const engineeringScore = Math.min(100, Math.round((matchedEngSubcategories / 2) * 100));
    const medicalScore = Math.min(100, Math.round((matchedMedSubcategories / 2) * 100));

    // Determine primary domain based on highest normalized score
    let primaryDomain = 'engineering';
    let maxSubScore = -1;
    const scoresMap = { artistic: artisticScore, ai: aiScore, engineering: engineeringScore, medical: medicalScore };
    for (const [domain, subScore] of Object.entries(scoresMap)) {
      if (subScore > maxSubScore) {
        maxSubScore = subScore;
        primaryDomain = domain;
      }
    }

    // 3. Career Fit Score (Max 100)
    const artWeight = weights.art ?? 70;
    const aiWeight = weights.ai ?? 20;
    const engWeight = weights.engineering ?? 10;
    const medWeight = weights.medical ?? 0;

    let careerFit = (artisticScore * (artWeight / 100)) + 
                    (aiScore * (aiWeight / 100)) + 
                    (engineeringScore * (engWeight / 100)) + 
                    (medicalScore * (medWeight / 100));
    careerFit = Math.max(0, Math.min(100, Math.round(careerFit)));

    // 4. Portfolio Match Score (Max 100)
    let portfolioMatchScore = 0;
    if (primaryDomain === 'artistic' && matchedArtSubcategories > 0) {
      portfolioMatchScore = Math.min(100, matchedArtSubcategories * 34);
    } else if (primaryDomain === 'ai' && matchedAiSubcategories > 0) {
      portfolioMatchScore = Math.min(100, matchedAiSubcategories * 50);
    } else if (primaryDomain === 'engineering' && matchedEngSubcategories > 0) {
      portfolioMatchScore = Math.min(100, matchedEngSubcategories * 40);
    } else if (primaryDomain === 'medical' && matchedMedSubcategories > 0) {
      portfolioMatchScore = Math.min(100, matchedMedSubcategories * 50);
    }

    // 5. Client Quality (Max 100)
    let clientQuality = 0;
    if (job.client.paymentVerified) clientQuality += 40;

    const spendLower = job.client.totalSpent?.toLowerCase() || "";
    if (spendLower.includes('k') || spendLower.includes('m')) {
      const match = spendLower.replace(/,/g, '').match(/\d+/);
      const amount = match ? parseInt(match[0], 10) : 0;
      const isM = spendLower.includes('m');
      if (isM || amount >= 50) clientQuality += 40;
      else if (amount >= 10) clientQuality += 30;
      else if (amount >= 1) clientQuality += 20;
    } else if (spendLower && spendLower !== "0") {
      clientQuality += 10;
    }

    const hireRateStr = job.client.hireRate?.replace('%', '') || "0";
    const hireRate = parseInt(hireRateStr, 10);
    if (hireRate >= 60) clientQuality += 20;
    else if (hireRate >= 30) clientQuality += 10;

    // 6. Win Probability Score (Max 100)
    let winProbabilityScore = 50; // base mid-point
    const props = job.proposals.toLowerCase();
    if (props.includes('less than 5')) {
      winProbabilityScore = 100;
    } else if (props.includes('5 to 10')) {
      winProbabilityScore = 80;
    } else if (props.includes('10 to 15')) {
      winProbabilityScore = 60;
    } else if (props.includes('15 to 20') || props.includes('20 to')) {
      winProbabilityScore = 40;
    } else if (props.includes('20 to 50') || props.includes('50+')) {
      winProbabilityScore = 20;
    }

    if (!job.client.paymentVerified) winProbabilityScore -= 20;
    if (hireRate > 0 && hireRate < 40) winProbabilityScore -= 15;
    winProbabilityScore = Math.max(0, Math.min(100, winProbabilityScore));

    // 7. Recurring Potential (Max 100)
    let recurringPotential = 0;
    if (textToAnalyze.includes('long term') || textToAnalyze.includes('ongoing') || textToAnalyze.includes('retainer') || textToAnalyze.includes('monthly') || textToAnalyze.includes('contract')) {
      recurringPotential += 50;
    }
    if (spendLower.includes('100k') || spendLower.includes('m') || spendLower.includes('50k')) {
      recurringPotential += 30;
    }
    const budgetAmount = job.budgetAmount || "";
    if (budgetAmount.includes('1000') || budgetAmount.includes('50.00')) {
      recurringPotential += 20;
    }

    // 8. High Priority Keywords Bonus (+5 per keyword, max 25)
    let priorityKeywordBonus = 0;
    const matchedPriorityKeywords: string[] = [];
    const HIGH_PRIORITY_KEYWORDS = [
      'openai', 'ai agent', 'rag', 'fastapi', 'midjourney', 'lora', 
      'medical education', 'anki', 'question bank', 'education platform', 
      'learning platform', 'character design', 'fantasy art', 'illustration'
    ];
    for (const kw of HIGH_PRIORITY_KEYWORDS) {
      if (matchesKeyword(textToAnalyze, kw)) {
        priorityKeywordBonus += 5;
        matchedPriorityKeywords.push(kw);
      }
    }
    priorityKeywordBonus = Math.min(25, priorityKeywordBonus);

    // 9. Avoid Keywords Penalty (-50 per keyword)
    let avoidPenalty = 0;
    const matchedAvoids: string[] = [];
    for (const kw of this.profile.avoidKeywords) {
      if (matchesKeyword(textToAnalyze, kw)) {
        avoidPenalty += 50;
        matchedAvoids.push(kw);
      }
    }

    // 10. Final Aggregate Score (Weighted sum of sub-scores)
    let totalScore = (careerFit * 0.35) + 
                     (portfolioMatchScore * 0.25) + 
                     (clientQuality * 0.20) + 
                     (winProbabilityScore * 0.10) + 
                     (recurringPotential * 0.10);
    
    totalScore += priorityKeywordBonus;
    totalScore -= avoidPenalty;
    totalScore = Math.max(0, Math.min(100, Math.round(totalScore)));

    // 11. Custom Opportunity Type Badges
    const opportunityTypes: string[] = [];
    if (job.client.paymentVerified && (spendLower.includes('50k') || spendLower.includes('100k') || spendLower.includes('m')) && parseFloat(job.client.rating || "0") >= 4.8) {
      opportunityTypes.push('DREAM CLIENT');
    }
    if (job.client.paymentVerified && (spendLower.includes('100k') || spendLower.includes('m')) && (textToAnalyze.includes('long term') || textToAnalyze.includes('ongoing'))) {
      opportunityTypes.push('LONG TERM CLIENT');
    }
    if (primaryDomain === 'artistic' && artisticScore >= 75) {
      opportunityTypes.push('PORTFOLIO BOOSTER');
    }
    const isFixedCash = job.budgetType === 'FIXED' && (budgetAmount.includes('500') || budgetAmount.includes('1000') || budgetAmount.includes('2000'));
    if ((isFixedCash || budgetAmount.includes('40.00') || budgetAmount.includes('50.00')) && props.includes('less than 5') && winProbabilityScore >= 75) {
      opportunityTypes.push('QUICK CASH');
    }
    if (!job.client.paymentVerified || (hireRate > 0 && hireRate < 35) || props.includes('50+')) {
      opportunityTypes.push('HIGH RISK');
    }
    if (props.includes('less than 5') || props.includes('5 to 10')) {
      opportunityTypes.push('LOW COMPETITION');
    }

    // 12. Score Explanation breakdowns
    const positive: Array<{ name: string; score: number }> = [];
    const negative: Array<{ name: string; score: number }> = [];

    if (careerFit > 0) {
      const artCount = matchedArtNames.length;
      const aiCount = matchedAiNames.length;
      const engCount = matchedEngNames.length;
      const dnaDetails = [
        artCount > 0 ? `Art: ${matchedArtNames.slice(0,2).join('/')}` : '',
        aiCount > 0 ? `AI: ${matchedAiNames.slice(0,2).join('/')}` : '',
        engCount > 0 ? `Eng: ${matchedEngNames.slice(0,2).join('/')}` : ''
      ].filter(Boolean).join(', ');
      positive.push({ name: `Career Fit (${dnaDetails})`, score: Math.round(careerFit * 0.35) });
    }
    if (portfolioMatchScore > 0) {
      positive.push({ name: `Portfolio Match (${primaryDomain.toUpperCase()})`, score: Math.round(portfolioMatchScore * 0.25) });
    }
    if (clientQuality > 0) {
      positive.push({ name: `Client Quality (Spend/Verification)`, score: Math.round(clientQuality * 0.20) });
    }
    if (winProbabilityScore > 0) {
      positive.push({ name: `Win Prob (Props: ${job.proposals})`, score: Math.round(winProbabilityScore * 0.10) });
    }
    if (recurringPotential > 0) {
      positive.push({ name: 'Recurring potential', score: Math.round(recurringPotential * 0.10) });
    }
    if (priorityKeywordBonus > 0) {
      positive.push({ name: `Priority Keywords (${matchedPriorityKeywords.slice(0, 2).join(', ')})`, score: priorityKeywordBonus });
    }

    if (avoidPenalty > 0) {
      negative.push({ name: `Avoid Keywords Match (${matchedAvoids.join(', ')})`, score: -avoidPenalty });
    }
    if (!job.client.paymentVerified) {
      negative.push({ name: 'Unverified Client Payment', score: -15 });
    }
    if (careerFit < 20) {
      negative.push({ name: 'Weak Career Domain Alignment', score: -10 });
    }

    // 13. AI / Intelligence recomendations text
    let whyThisJob = "Domain alignment with low initial competition.";
    if (primaryDomain === 'artistic' && artisticScore >= 66) {
      whyThisJob = `High-value creative job aligned with your specific artistic DNA (${matchedArtNames.join(', ')}).`;
    } else if (recurringPotential >= 70) {
      whyThisJob = "High budget ongoing relationship with a verified high-value client.";
    }

    let whyYou = "You possess matched domain skills and relevant samples.";
    if (primaryDomain === 'artistic') {
      whyYou = `Matches your core artistic profile: ${matchedArtNames.join(', ')}. Perfect fit for illustrations portfolio.`;
    } else if (matchedAiNames.length > 0) {
      whyYou = `Direct fit for AI workflows. Matches skills: ${matchedAiNames.join(', ')}.`;
    }

    let winningAngle = "Focus on immediate value. Propose a short trial or share highly specific case studies.";
    if (primaryDomain === 'artistic') {
      winningAngle = "Client wants high-quality visual outputs. Most applicants will focus on prompt generation. Stand out by discussing curation, manual retouching, visual narrative, and style consistency.";
    } else if (matchedAiNames.includes('agents') || matchedAiNames.includes('rag')) {
      winningAngle = "Client needs robust AI architectures. Discuss error handling, multi-agent frameworks, data chunking strategies, and token cost optimization.";
    } else if (primaryDomain === 'engineering') {
      winningAngle = "Focus on code reliability. Emphasize clean API structures, Docker compatibility, scraper error handling, and maintenance guarantees.";
    }

    const proposalDifficulty = winProbabilityScore >= 75 ? 'Low' : (winProbabilityScore >= 45 ? 'Medium' : 'High');
    const expectedCompetition = props.includes('50+') || props.includes('20 to 50') ? 'High' : (props.includes('less than 5') ? 'Low' : 'Medium');
    const expectedConversion = totalScore >= 75 ? 'High' : (totalScore >= 55 ? 'Medium' : 'Low');

    return {
      jobId: job.id,
      interestScore: artisticScore,
      skillScore: engineeringScore,
      intentScore: clientQuality,
      strategicValueScore: recurringPotential,
      totalScore,
      isDreamOpportunity: totalScore >= 80 && clientQuality >= 80 && careerFit >= 70,
      isHiddenGem: totalScore >= 60 && job.description.length < 250 && clientQuality >= 50 && winProbabilityScore >= 75,
      winProbability: winProbabilityScore >= 80 ? 'VERY HIGH' : (winProbabilityScore >= 65 ? 'HIGH' : (winProbabilityScore >= 50 ? 'MEDIUM' : (winProbabilityScore >= 35 ? 'LOW' : 'VERY LOW'))),
      recommendation: totalScore >= 80 ? '🏆 BEST TODAY' : (totalScore >= 65 ? 'APPLY NOW' : (totalScore >= 50 ? 'STRONG MATCH' : (totalScore >= 35 ? 'REVIEW' : 'LOW PRIORITY'))),
      primaryDomain,
      careerFit,
      portfolioMatchScore,
      clientQuality,
      winProbabilityScore,
      recurringPotential,
      opportunityTypes,
      scoreBreakdown: { positive, negative },
      opportunityIntelligence: {
        whyThisJob,
        whyYou,
        winningAngle,
        portfolioMatch: primaryDomain === 'artistic' ? 'Excellent artistic assets match' : 'Moderate assets relevance',
        proposalDifficulty,
        expectedCompetition,
        expectedConversion
      },
      explanation: `Career Fit: ${careerFit}%, Portfolio Match: ${portfolioMatchScore}%, Client Quality: ${clientQuality}%.`
    };
  }
}
