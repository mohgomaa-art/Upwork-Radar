import { useState, useCallback, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../core/db';
import { copySelectionJSON, copyAIPackage } from '../core/clipboard';
import ScoreBar from './components/ScoreBar';
import type { ToastKind } from './components/Toast';
import JobCard from './components/JobCard';
import { Brain, Copy, XCircle, Trash2, Zap, DollarSign, Gem, ChevronRight, ChevronDown, ExternalLink } from 'lucide-react';

interface InboxProps {
  triggerToast: (msg: string, kind?: ToastKind, ms?: number) => number;
  dismissToast: (id: number) => void;
  selectedJobs: Set<string>;
  toggleSelect: (id: string) => void;
  setSelectedJobs: React.Dispatch<React.SetStateAction<Set<string>>>;
}

export default function Inbox({
  triggerToast,
  dismissToast,
  selectedJobs,
  toggleSelect,
  setSelectedJobs
}: InboxProps) {
  const [isIgnoredExpanded, setIsIgnoredExpanded] = useState(false);

  const jobs     = useLiveQuery(() => db.jobs.orderBy('scannedAt').reverse().limit(250).toArray()) || [];
  const analyses = useLiveQuery(() => db.analyses.toArray()) || [];
  const profile  = useLiveQuery(() => db.profiles.get(1));

  const withToast = useCallback(async (
    loadingMsg: string,
    fn: () => Promise<any>,
    successMsg: string
  ) => {
    const lid = triggerToast(loadingMsg, 'loading', 15_000);
    try {
      await fn();
      dismissToast(lid);
      triggerToast(successMsg, 'success');
    } catch (e: any) {
      dismissToast(lid);
      triggerToast(`Error: ${e?.message || String(e)}`, 'error', 5000);
    }
  }, [triggerToast, dismissToast]);

  // ── Scored lists calculation ──────────────────────────────────────────────
  const activeScored = useMemo(() => {
    return jobs
      .filter(j => j.state !== 'IGNORED')
      .map(job => {
        const analysis = analyses.find(a => a.jobId === job.id);
        return {
          job,
          analysis,
          score: analysis?.totalScore || 0
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [jobs, analyses]);

  const ignoredJobs = useMemo(() => {
    return jobs.filter(j => j.state === 'IGNORED');
  }, [jobs]);

  const savedJobsCount = useMemo(() => {
    return jobs.filter(j => j.state === 'SAVED').length;
  }, [jobs]);

  // ── Spotlight Selection ───────────────────────────────────────────────────
  const spotlights = useMemo(() => {
    if (activeScored.length === 0) return { best: null, gem: null, fast: null, budget: null };

    // 1. Best: Highest score overall
    const best = activeScored[0];

    // Exclude best from being re-selected
    const remaining = activeScored.slice(1);

    // 2. Hidden Gem
    const gem = remaining.find(s => s.analysis?.isHiddenGem) || 
                remaining.find(s => s.analysis && s.analysis.totalScore >= 65 && s.analysis.winProbability === 'HIGH');

    // 3. Fastest Win (High win probability + low competition)
    const fast = remaining.filter(s => s.job.id !== gem?.job.id)
                          .find(s => s.analysis?.winProbability === 'VERY HIGH' || s.analysis?.winProbability === 'HIGH');

    // 4. Biggest Budget
    const parsedBudgets = remaining
      .filter(s => s.job.id !== gem?.job.id && s.job.id !== fast?.job.id)
      .map(s => {
        const budgetStr = s.job.budgetAmount || "";
        const match = budgetStr.replace(/,/g, '').match(/\d+/g);
        const amount = match ? Math.max(...match.map(Number)) : 0;
        return { ...s, amount };
      })
      .sort((a, b) => b.amount - a.amount);
    
    const budget = parsedBudgets[0] || null;

    return { best, gem, fast, budget };
  }, [activeScored]);

  // Exclude spotlights from the general queue list
  const spotlightIds = useMemo(() => {
    return new Set(
      [
        spotlights.best?.job.id,
        spotlights.gem?.job.id,
        spotlights.fast?.job.id,
        spotlights.budget?.job.id
      ].filter(Boolean) as string[]
    );
  }, [spotlights]);

  const queueOpportunities = useMemo(() => {
    return activeScored.filter(s => !spotlightIds.has(s.job.id));
  }, [activeScored, spotlightIds]);

  // ── Selection helpers ─────────────────────────────────────────────────────

  const selectAll = () => {
    const allIds = activeScored.map(s => s.job.id);
    setSelectedJobs(new Set(allIds));
    triggerToast(`Selected all ${allIds.length} active opportunities`, 'success', 1500);
  };

  const selectTop10 = () => {
    const top10 = activeScored.slice(0, 10).map(s => s.job.id);
    setSelectedJobs(new Set(top10));
    triggerToast(`Selected top ${top10.length} scoring jobs`, 'success', 1500);
  };

  const selectRecommended = () => {
    const recommended = activeScored
      .filter(s => s.analysis?.isDreamOpportunity || s.analysis?.isHiddenGem || s.score >= 60)
      .map(s => s.job.id);
    setSelectedJobs(new Set(recommended));
    triggerToast(recommended.length > 0 ? `Selected ${recommended.length} recommended` : 'No recommended opportunities', recommended.length > 0 ? 'success' : 'error', 1500);
  };

  const selectHiddenGems = () => {
    const gems = activeScored
      .filter(s => s.analysis?.isHiddenGem || s.analysis?.opportunityTypes?.includes('PORTFOLIO BOOSTER'))
      .map(s => s.job.id);
    setSelectedJobs(new Set(gems));
    triggerToast(gems.length > 0 ? `Selected ${gems.length} hidden gems` : 'No hidden gems found', gems.length > 0 ? 'success' : 'error', 1500);
  };

  const selectHighWinRate = () => {
    const wins = activeScored
      .filter(s => s.analysis?.winProbability === 'VERY HIGH' || s.analysis?.winProbability === 'HIGH' || (s.analysis?.winProbabilityScore && s.analysis.winProbabilityScore >= 60))
      .map(s => s.job.id);
    setSelectedJobs(new Set(wins));
    triggerToast(wins.length > 0 ? `Selected ${wins.length} high win rate opportunities` : 'No high win opportunities', wins.length > 0 ? 'success' : 'error', 1500);
  };

  const rejectAllLowScores = async () => {
    const lowScoredIds = activeScored.filter(s => s.score < 45).map(s => s.job.id);
    if (lowScoredIds.length === 0) {
      triggerToast('No low-score opportunities (<45) found to reject.', 'error', 2000);
      return;
    }
    await withToast(
      'Purging low-score cards…',
      () => db.jobs.where('id').anyOf(lowScoredIds).modify({ state: 'IGNORED' }),
      `Rejected ${lowScoredIds.length} low-scoring jobs`
    );
  };

  const clearSelection = () => setSelectedJobs(new Set());

  // ── Bulk Actions ──────────────────────────────────────────────────────────
  const handleBulkReject = async () => {
    const ids = Array.from(selectedJobs);
    await withToast(
      'Rejecting selection…',
      () => db.jobs.where('id').anyOf(ids).modify({ state: 'IGNORED' }),
      `Moved ${ids.length} jobs to ignored`
    );
    setSelectedJobs(new Set());
  };

  const handleBulkAI = () => {
    if (!profile) { triggerToast('Profile not loaded', 'error'); return; }
    const selected = jobs.filter(j => selectedJobs.has(j.id));
    if (selected.length === 0) { triggerToast('No jobs selected', 'error'); return; }
    withToast(
      'Building proposal package…',
      () => copyAIPackage(selected, analyses, profile),
      `AI Package copied (${selected.length} jobs)`
    );
  };

  const handleBulkJSON = () => {
    const selected = jobs.filter(j => selectedJobs.has(j.id));
    if (selected.length === 0) { triggerToast('No jobs selected', 'error'); return; }
    withToast(
      'Formatting JSON…',
      () => copySelectionJSON(selected, analyses),
      `Copied JSON dataset (${selected.length} items)`
    );
  };

  // Profile Weight Metrics Display
  const currentWeights = profile?.domainWeights || { engineering: 40, ai: 30, art: 30, medical: 0, business: 0 };

  return (
    <div className="space-y-6 relative">

      {/* ── STICKY TOP SLIDE-DOWN BULK ACTIONS BAR ────────────────────────────── */}
      <div 
        className={`fixed top-0 left-16 right-0 bg-bg-void border-b border-border-dim py-3 px-6 z-50 flex items-center justify-between transition-all duration-300 transform ${
          selectedJobs.size > 0 ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-tier-1">✦ {selectedJobs.size} SELECTED</span>
          <button onClick={clearSelection} className="text-[10px] font-mono text-text-secondary hover:text-text-primary px-1.5 py-0.5 bg-bg-surface border border-border-dim rounded transition cursor-pointer">
            Clear ×
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleBulkAI}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-tier-1/10 hover:bg-tier-1/20 border border-tier-1/30 text-tier-1 rounded text-xs font-bold transition cursor-pointer"
          >
            <Brain size={12} /> Copy AI Package
          </button>
          <button 
            onClick={handleBulkJSON}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-surface hover:bg-bg-raised border border-border-dim text-text-primary rounded text-xs font-mono transition cursor-pointer"
          >
            <Copy size={12} /> JSON
          </button>
          <button 
            onClick={handleBulkReject}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-tier-6/10 hover:bg-tier-6/20 border border-tier-6/30 text-tier-6 rounded text-xs font-bold transition cursor-pointer"
          >
            <XCircle size={12} /> Reject
          </button>
        </div>
      </div>

      {/* ── HEADER & PROFILE STATS ────────────────────────────────────────────── */}
      <header className="mb-6 space-y-3">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-black font-display text-text-primary tracking-tight">Opportunity Inbox</h1>
            {/* Profile transparency */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[10px] font-mono text-text-secondary">
              <span>ACTIVE WEIGHTS:</span>
              {currentWeights.engineering > 0 && <span className="text-text-primary">ENG {currentWeights.engineering}%</span>}
              {currentWeights.ai > 0 && <span className="text-tier-3">AI {currentWeights.ai}%</span>}
              {currentWeights.art > 0 && <span className="text-tier-1">ART {currentWeights.art}%</span>}
              {currentWeights.medical > 0 && <span className="text-tier-2">MED {currentWeights.medical}%</span>}
              {currentWeights.business > 0 && <span className="text-purple-400">BIZ {currentWeights.business}%</span>}
            </div>
          </div>

          {/* Stats counters */}
          <div className="flex items-center gap-2 text-[10px] font-mono shrink-0 bg-bg-surface border border-border-dim rounded-lg px-3 py-1.5">
            <span className="text-tier-3 font-semibold">◉ {activeScored.length} NEW</span>
            <span className="text-text-dim">|</span>
            <span className="text-tier-2 font-semibold">★ {savedJobsCount} SAVED</span>
            <span className="text-text-dim">|</span>
            <span className="text-text-secondary">{ignoredJobs.length} IGNORED</span>
          </div>
        </div>

        {/* Bulk Filter triggers */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-bg-surface border border-border-dim rounded-xl p-3 shadow-sm">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={selectAll} className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim hover:border-border-lit rounded text-xs font-mono text-text-primary transition cursor-pointer">
              ☑ SELECT ALL
            </button>
            <button onClick={selectRecommended} className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim hover:border-border-lit rounded text-xs font-mono text-tier-1 transition cursor-pointer">
              🏆 RECOMMENDED
            </button>
            <button onClick={selectTop10} className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim hover:border-border-lit rounded text-xs font-mono text-text-primary transition cursor-pointer">
              ◈ TOP 10
            </button>
            <button onClick={selectHiddenGems} className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim hover:border-border-lit rounded text-xs font-mono text-tier-2 transition cursor-pointer">
              💎 GEMS
            </button>
            <button onClick={selectHighWinRate} className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim hover:border-border-lit rounded text-xs font-mono text-tier-3 transition cursor-pointer">
              🔥 HIGH WIN
            </button>
          </div>

          <button 
            onClick={rejectAllLowScores}
            className="flex items-center gap-1.5 px-3 py-1 bg-tier-6/10 hover:bg-tier-6/20 border border-tier-6/20 hover:border-tier-6/40 text-tier-6 rounded text-xs font-mono transition cursor-pointer"
          >
            <Trash2 size={12} /> Reject Low Scores (&lt;45)
          </button>
        </div>
      </header>

      {/* ── COMMAND CENTER SPOTLIGHT GRID ──────────────────────────────────────── */}
      {activeScored.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="text-xs uppercase font-mono tracking-wider text-text-secondary block border-b border-border-dim pb-1.5">
            Command Center Highlights
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. Best Opportunity (Hero) */}
            {spotlights.best && (
              <div className="md:col-span-3 bg-bg-surface border border-tier-1/30 hover:border-tier-1 rounded-xl p-5 shadow-xl relative overflow-hidden transition-all duration-300">
                {/* Background glow strip */}
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-tier-1" />
                
                <div className="flex justify-between items-start gap-4 mb-3">
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 bg-tier-1/10 border border-tier-1/30 text-tier-1 text-[9px] font-mono font-bold tracking-wider rounded">
                      🏆 BEST OPPORTUNITY
                    </span>
                    <h3 className="font-display font-black text-sm text-text-primary mt-1">
                      {spotlights.best.job.title}
                    </h3>
                  </div>
                  
                  {/* Large Score info */}
                  <div className="text-right font-mono">
                    <span className="text-2xl font-black text-tier-1 block leading-none">
                      {spotlights.best.score}
                    </span>
                    <span className="text-[9px] text-text-secondary uppercase">MATCH SCORE</span>
                  </div>
                </div>

                <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed mb-4">
                  {spotlights.best.job.description}
                </p>

                {/* Score bar */}
                <div className="mb-4">
                  <ScoreBar score={spotlights.best.score} />
                </div>

                {/* Info row */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-dim pt-3 text-xs font-mono">
                  <div className="flex items-center gap-3">
                    <span className="text-tier-2 font-bold">{spotlights.best.job.budgetAmount || spotlights.best.job.budgetType}</span>
                    <span className="text-text-secondary">Spent: {spotlights.best.job.client.totalSpent || '$0'}</span>
                    <span className="text-text-secondary">{spotlights.best.job.proposals} proposals</span>
                  </div>
                  
                  {/* Action triggers */}
                  <div className="flex items-center gap-2">
                    <a 
                      href={spotlights.best.job.url} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-text-primary transition cursor-pointer"
                    >
                      <ExternalLink size={10} /> Open Job
                    </a>
                    <button 
                      onClick={() => {
                        if (!profile) return;
                        copyAIPackage([spotlights.best!.job], [spotlights.best!.analysis!], profile);
                        triggerToast('AI Package copied ✓', 'success');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 bg-tier-1/10 hover:bg-tier-1/20 border border-tier-1/30 text-tier-1 rounded font-bold transition cursor-pointer"
                    >
                      <Brain size={10} /> Copy AI
                    </button>
                    <button 
                      onClick={async () => {
                        const isSaved = spotlights.best!.job.state === 'SAVED';
                        const next = isSaved ? 'NEW' : 'SAVED';
                        await db.jobs.update(spotlights.best!.job.id, { state: next });
                        triggerToast(next === 'SAVED' ? 'Job saved ✓' : 'Job unsaved', 'success');
                      }}
                      className="px-2.5 py-1 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-text-secondary hover:text-text-primary transition cursor-pointer"
                    >
                      {spotlights.best.job.state === 'SAVED' ? '★ Saved' : '★ Save'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Hidden Gem */}
            {spotlights.gem && (
              <div className="bg-bg-surface border border-tier-2/20 hover:border-tier-2/40 rounded-xl p-4 shadow-sm flex flex-col justify-between transition-all duration-300">
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[9px] font-mono">
                    <span className="text-tier-2 font-bold flex items-center gap-1">
                      <Gem size={10} /> 💎 HIDDEN GEM
                    </span>
                    <span className="font-mono text-tier-2 font-bold">{spotlights.gem.score} pts</span>
                  </div>
                  <h4 className="font-display font-bold text-xs text-text-primary line-clamp-1">
                    {spotlights.gem.job.title}
                  </h4>
                  <p className="text-[11px] text-text-secondary line-clamp-2 leading-relaxed">
                    {spotlights.gem.job.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border-dim pt-2.5 mt-3 text-[10px] font-mono">
                  <span className="text-tier-2 font-bold">{spotlights.gem.job.budgetAmount || spotlights.gem.job.budgetType}</span>
                  <a href={spotlights.gem.job.url} target="_blank" rel="noreferrer" className="text-tier-3 hover:underline flex items-center gap-0.5">
                    Open <ChevronRight size={10} />
                  </a>
                </div>
              </div>
            )}

            {/* 3. Fastest Win */}
            {spotlights.fast && (
              <div className="bg-bg-surface border border-tier-3/20 hover:border-tier-3/40 rounded-xl p-4 shadow-sm flex flex-col justify-between transition-all duration-300">
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[9px] font-mono">
                    <span className="text-tier-3 font-bold flex items-center gap-1">
                      <Zap size={10} /> 🔥 FASTEST WIN
                    </span>
                    <span className="font-mono text-tier-3 font-bold">{spotlights.fast.score} pts</span>
                  </div>
                  <h4 className="font-display font-bold text-xs text-text-primary line-clamp-1">
                    {spotlights.fast.job.title}
                  </h4>
                  <p className="text-[11px] text-text-secondary line-clamp-2 leading-relaxed">
                    {spotlights.fast.job.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border-dim pt-2.5 mt-3 text-[10px] font-mono">
                  <span className="text-text-secondary">{spotlights.fast.job.proposals} props</span>
                  <a href={spotlights.fast.job.url} target="_blank" rel="noreferrer" className="text-tier-3 hover:underline flex items-center gap-0.5">
                    Open <ChevronRight size={10} />
                  </a>
                </div>
              </div>
            )}

            {/* 4. Biggest Budget */}
            {spotlights.budget && (
              <div className="bg-bg-surface border border-purple-500/20 hover:border-purple-500/40 rounded-xl p-4 shadow-sm flex flex-col justify-between transition-all duration-300">
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[9px] font-mono">
                    <span className="text-purple-400 font-bold flex items-center gap-1">
                      <DollarSign size={10} /> 💰 BIGGEST BUDGET
                    </span>
                    <span className="font-mono text-purple-400 font-bold">{spotlights.budget.score} pts</span>
                  </div>
                  <h4 className="font-display font-bold text-xs text-text-primary line-clamp-1">
                    {spotlights.budget.job.title}
                  </h4>
                  <p className="text-[11px] text-text-secondary line-clamp-2 leading-relaxed">
                    {spotlights.budget.job.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border-dim pt-2.5 mt-3 text-[10px] font-mono">
                  <span className="text-tier-2 font-bold">{spotlights.budget.job.budgetAmount || spotlights.budget.job.budgetType}</span>
                  <a href={spotlights.budget.job.url} target="_blank" rel="noreferrer" className="text-tier-3 hover:underline flex items-center gap-0.5">
                    Open <ChevronRight size={10} />
                  </a>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── OPPORTUNITY QUEUE ─────────────────────────────────────────────────── */}
      <section className="space-y-3 pb-16">
        <h2 className="text-xs uppercase font-mono tracking-wider text-text-secondary block border-b border-border-dim pb-1.5">
          Opportunity Queue ({queueOpportunities.length} jobs)
        </h2>

        {activeScored.length === 0 && (
          <div className="text-center text-text-secondary py-20 font-mono text-xs border border-dashed border-border-dim rounded-xl">
            <p className="text-sm font-bold">No opportunities scraped yet.</p>
            <p className="mt-1">Open Upwork in a tab and search or browse jobs to scan them automatically.</p>
          </div>
        )}

        <div className="space-y-2">
          {queueOpportunities.map(s => (
            <JobCard
              key={s.job.id}
              job={s.job}
              analysis={s.analysis}
              isSelected={selectedJobs.has(s.job.id)}
              onSelect={toggleSelect}
              onToast={triggerToast}
            />
          ))}
        </div>

        {/* ── IGNORED COLLAPSIBLE SECTION ───────────────────────────────────────── */}
        {ignoredJobs.length > 0 && (
          <div className="border border-border-dim rounded-xl bg-bg-surface/20 mt-6">
            <button 
              onClick={() => setIsIgnoredExpanded(!isIgnoredExpanded)}
              className="w-full flex justify-between items-center px-4 py-2.5 font-mono text-xs text-text-secondary hover:text-text-primary transition cursor-pointer select-none"
            >
              <span className="flex items-center gap-1">
                🚫 IGNORED OPPORTUNITIES ({ignoredJobs.length})
              </span>
              <span>{isIgnoredExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
            </button>
            
            {isIgnoredExpanded && (
              <div className="p-4 border-t border-border-dim space-y-2 max-h-[300px] overflow-auto">
                {ignoredJobs.map(job => {
                  const anal = analyses.find(a => a.jobId === job.id);
                  return (
                    <div key={job.id} className="flex justify-between items-center gap-3 py-1.5 border-b border-border-dim/40 text-[11px]">
                      <span className="font-mono text-[9px] text-tier-6 font-bold w-10 shrink-0">
                        {anal?.totalScore || 0} pts
                      </span>
                      <h5 className="font-display font-medium text-text-secondary truncate flex-1">
                        {job.title}
                      </h5>
                      <span className="text-[10px] font-mono text-tier-2">{job.budgetAmount || job.budgetType}</span>
                      
                      {/* Restore trigger */}
                      <button 
                        onClick={async () => {
                          await db.jobs.update(job.id, { state: 'NEW' });
                          triggerToast('Job restored ✓', 'success');
                        }}
                        className="text-[10px] font-mono text-tier-3 hover:underline shrink-0 cursor-pointer"
                      >
                        Restore
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
