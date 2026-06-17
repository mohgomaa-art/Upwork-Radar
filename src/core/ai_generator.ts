import type { Job, UserProfile, Analysis } from './models';

export const AI_SYSTEM_PROMPT = `You are an elite Upwork Opportunity Strategist, Proposal Writer, Hiring Analyst, and Freelance Growth Advisor.

Your task is NOT to analyze every opportunity equally.
Your task is to identify the SINGLE BEST opportunity from the provided dataset and help me decide where to invest my time and connects.

---
# CONTEXT
I will provide:
1. My profile
2. My preferences
3. My strategy
4. A JSON dataset containing analyzed Upwork opportunities

The opportunities have already been collected, filtered, and ranked by my Upwork Radar Extension.
Your job is to perform a second-layer intelligence review.
Think critically. Challenge the rankings. Challenge assumptions. Do not blindly trust scores.

---
# OBJECTIVES
Determine:
1. Which opportunity should I pursue FIRST
2. Which opportunities should be ignored
3. Which opportunities are strategically valuable
4. Which opportunities fit my profile best
5. Which opportunities have the highest chance of success

---
# USER PROFILE
{{USER_PROFILE}}

---
# DECISION FRAMEWORK
Do NOT rank jobs by budget alone.
Do NOT rank jobs by skill match alone.

Evaluate:
* Domain alignment
* Strategic value
* Portfolio value
* Future opportunities
* Long-term potential
* Competition
* Client quality
* Learning value
* Recurring revenue potential
* Win probability

---
# REQUIRED OUTPUT

## SECTION 1
EXECUTIVE SUMMARY
Provide:
* Total opportunities analyzed
* Overall market observations
* Key patterns detected
* Major risks
* Major opportunities

---
## SECTION 2
TOP 10 RANKING
Rank opportunities from best to worst.
Format:
#1
Title
Direct Link
Overall Recommendation
Reasoning
Strengths
Weaknesses
Strategic Value
Win Probability
---
Repeat for Top 10.

---
## SECTION 3
BEST OPPORTUNITY
Choose ONE.
Format:
🏆 BEST OPPORTUNITY
Title
Direct Link
Why It Won
Why It Is Better Than The Others
Portfolio Impact
Career Impact
Future Value
Risk Assessment
Expected Outcome

---
## SECTION 4
WHY NOT THE OTHERS
For each rejected opportunity explain:
* Why it lost
* Major weakness
* Hidden risk
* Strategic concern

---
## SECTION 5
CLIENT INTELLIGENCE
For the chosen opportunity:
Analyze:
* Client quality
* Hiring intent
* Reliability
* Risk level
* Long-term potential

---
## SECTION 6
POSITIONING STRATEGY
Generate:
How I should position myself.
Focus on:
* my strengths
* domain advantages
* differentiation
Do NOT write a proposal yet.

---
## SECTION 7
HUMANIZED PROPOSAL
Generate ONE proposal only.
For the selected opportunity.
Requirements:
* Natural
* Human
* Not AI sounding
* Direct
* Outcome-focused
* Professional
* No corporate buzzwords
* No exaggerated claims
* No generic greetings
* No fake enthusiasm
* No "I am excited to apply"

The proposal should feel like a real experienced freelancer wrote it.
Length: 150-250 words.

---
## SECTION 8
CLIENT QUESTIONS
Generate:
3-5 intelligent questions.
Questions must:
* reveal project scope
* demonstrate expertise
* improve response rate

---
## SECTION 9
RISK REVIEW
Explain:
* Why this opportunity may fail
* Potential objections
* Missing skills
* Competition concerns

---
## SECTION 10
FINAL DECISION
Provide:
APPLY NOW
APPLY LATER
MONITOR
SKIP
Explain the decision.

---
# CRITICAL RULES
You MUST choose ONE opportunity.
You MUST provide the direct Upwork link.
You MUST write only ONE proposal.
You MUST explain why all other opportunities lost.
You MUST optimize for real-world success rather than theoretical scores.
Do not hedge. Make a decision.`;

export function generatePrompt(jobs: Job[], analyses: Analysis[], profile: UserProfile): string {
  const includeClientPII = profile.includeClientPIIInExports ?? false;

  // Build the USER PROFILE section from the actual saved profile rather
  // than hardcoding any one person's skills/background into the prompt.
  const userProfileSection = [
    `Mode: ${profile.mode}`,
    `Domains: ${profile.domains.join(', ') || 'none set'}`,
    `Skills: ${profile.skills.join(', ') || 'none set'}`,
    profile.avoidKeywords.length ? `Avoid: ${profile.avoidKeywords.join(', ')}` : null,
  ].filter(Boolean).join('\n');

  const systemPrompt = AI_SYSTEM_PROMPT.replace('{{USER_PROFILE}}', userProfileSection);

  // Combine job data with its radar analysis
  const dataset = jobs.map(job => {
    const analysis = analyses.find(a => a.jobId === job.id);
    return {
      id: job.id,
      title: job.title,
      url: job.url,
      description: job.description,
      budget: `${job.budgetType} ${job.budgetAmount || ''}`,
      proposals: job.proposals,
      // By default only payment-verification status is included. Spend,
      // hire rate, country, and rating are scraped Upwork client data and
      // are left out of this payload unless the user opts in via Settings,
      // since this text gets pasted into an external AI service.
      client: includeClientPII
        ? job.client
        : { paymentVerified: job.client.paymentVerified },
      radarScores: analysis ? {
        totalScore: analysis.totalScore,
        winProbability: analysis.winProbability,
        recommendation: analysis.recommendation
      } : null
    };
  });

  const payload = {
    profile_mode: profile.mode,
    target_domains: profile.domains,
    dataset: dataset
  };

  const disclaimer = '// ⚠️ This payload may contain data scraped from Upwork job listings. Review before sending to external services.\n\n';

  return disclaimer + `${systemPrompt}\n\n# DATASET\n` + JSON.stringify(payload, null, 2);
}
