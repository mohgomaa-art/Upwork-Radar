import { useState } from 'react';
import type { Job, Analysis } from '../../core/models';
import { db } from '../../core/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { copyJobJSON, copyAIPackage } from '../../core/clipboard';
import { getTierTextColor, getSparkline } from './ScoreBar';
import { ExternalLink, Brain, Copy, Bookmark, BookmarkCheck, XCircle, ChevronDown, ChevronUp, Check, AlertCircle } from 'lucide-react';

interface JobCardProps {
  job: Job;
  analysis?: Analysis;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToast: (msg: string, kind: 'success' | 'error') => void;
}

const badgeColors: Record<string, string> = {
  '🏆 BEST TODAY': 'text-tier-1 border-tier-1',
  'APPLY NOW':     'text-tier-2 border-tier-2',
  'STRONG MATCH':  'text-tier-3 border-tier-3',
  'REVIEW':        'text-tier-4 border-tier-4',
  'LOW PRIORITY':  'text-tier-5 border-tier-5',
  'IGNORE':        'text-tier-6 border-tier-6',
};

export default function JobCard({ job, analysis, isSelected, onSelect, onToast }: JobCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const profile = useLiveQuery(() => db.profiles.get(1));

  const handleCopyJSON = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await copyJobJSON(job, analysis);
      onToast('JSON copied ✓', 'success');
    } catch (err: any) {
      onToast(`Copy failed: ${err?.message || err}`, 'error');
    }
  };

  const handleCopyAI = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!profile) {
      onToast('Profile loading, try again...', 'error');
      return;
    }
    try {
      await copyAIPackage([job], analysis ? [analysis] : [], profile);
      onToast('AI Package copied ✓', 'success');
    } catch (err: any) {
      onToast(`Copy failed: ${err?.message || err}`, 'error');
    }
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextState = job.state === 'SAVED' ? 'NEW' : 'SAVED';
    try {
      await db.jobs.update(job.id, { state: nextState });
      onToast(nextState === 'SAVED' ? 'Job saved ✓' : 'Job unsaved', 'success');
    } catch (err) {
      onToast('State update failed', 'error');
    }
  };

  const handleIgnore = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await db.jobs.update(job.id, { state: 'IGNORED' });
      onToast('Job ignored', 'success');
    } catch (err) {
      onToast('State update failed', 'error');
    }
  };

  const score = analysis?.totalScore || 0;
  const isSaved = job.state === 'SAVED';

  return (
    <div 
      className={`group border rounded-xl overflow-hidden transition-all duration-300 ${
        isSelected 
          ? 'border-border-select bg-bg-raised shadow-md shadow-border-select/10' 
          : 'border-border-dim bg-bg-surface hover:border-border-lit hover:bg-bg-raised/40'
      }`}
    >
      {/* 1. TOP SCORE STRIP / COLLAPSED HEADER */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer select-none"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Checkbox */}
          <input 
            type="checkbox"
            checked={isSelected}
            onChange={() => onSelect(job.id)}
            onClick={e => e.stopPropagation()}
            className="w-4 h-4 rounded border-border-dim bg-bg-panel text-border-select focus:ring-border-select focus:ring-offset-bg-surface cursor-pointer"
          />

          {/* Score Circle / Sparkline */}
          <span className={`font-mono text-xs font-bold ${getTierTextColor(score)}`}>
            {score.toString().padStart(2, '0')}
          </span>

          <span className="text-text-dim text-[10px] font-mono hidden md:inline shrink-0">
            {getSparkline(score)}
          </span>

          {/* Badge & Title */}
          {analysis && (
            <div className="flex items-center gap-1.5 shrink-0 select-none">
              <span className={`pl-2 border-l border-border-dim font-mono text-[10px] font-bold ${badgeColors[analysis.recommendation] || 'text-text-secondary'}`}>
                {analysis.recommendation}
              </span>
              {analysis.opportunityTypes?.slice(0, 2).map(type => {
                const colors: Record<string, string> = {
                  'DREAM CLIENT': 'bg-tier-1/10 text-tier-1 border-tier-1/30',
                  'LONG TERM CLIENT': 'bg-purple-500/10 text-purple-400 border-purple-500/20',
                  'PORTFOLIO BOOSTER': 'bg-tier-2/10 text-tier-2 border-tier-2/30',
                  'QUICK CASH': 'bg-tier-3/10 text-tier-3 border-tier-3/30',
                  'HIGH RISK': 'bg-tier-6/10 text-tier-6 border-tier-6/30',
                  'LOW COMPETITION': 'bg-bg-panel text-text-secondary border-border-dim'
                };
                return (
                  <span 
                    key={type} 
                    className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-semibold border ${colors[type] || 'bg-bg-panel text-text-secondary border-border-dim'}`}
                  >
                    {type}
                  </span>
                );
              })}
            </div>
          )}

          <h3 className="font-display font-bold text-xs truncate text-text-primary flex-1">
            {job.title}
          </h3>
        </div>

        {/* Right metrics */}
        <div className="flex items-center gap-4 text-xs font-mono shrink-0">
          <span className="text-tier-2 font-bold whitespace-nowrap">
            {job.budgetAmount || job.budgetType}
          </span>
          <span className="text-text-secondary hidden sm:inline">
            Spent: {job.client.totalSpent || '$0'}
          </span>
          <span className="text-text-secondary hidden md:inline">
            {job.proposals} proposals
          </span>
          <span className="text-text-dim">
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </div>
      </div>

      {/* 2. EXPANDED DRAWER */}
      {isExpanded && (
        <div className="px-4 pb-4 border-t border-border-dim bg-bg-surface/50 text-xs space-y-4 animate-slide-up">
          {/* Full description */}
          <div className="space-y-1">
            <h4 className="font-mono text-[10px] text-text-secondary uppercase tracking-wider">Description</h4>
            <p className="text-text-primary font-body leading-relaxed whitespace-pre-wrap">
              {job.description}
            </p>
          </div>

          {/* Job Skills / Meta Info */}
          {job.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {job.skills.map(skill => (
                <span 
                  key={skill}
                  className="px-2 py-0.5 bg-bg-panel border border-border-dim text-[10px] text-text-secondary rounded font-mono"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 border-t border-border-dim pt-3">
            {/* 3. SCORE EXPLANATION BREAKDOWN */}
            {analysis?.scoreBreakdown && (
              <div className="space-y-2 border-r border-border-dim pr-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <h4 className="font-mono text-[10px] text-text-secondary uppercase tracking-wider">Score Explanation</h4>
                  
                  <div className="space-y-1.5">
                    {/* Positive factors */}
                    {analysis.scoreBreakdown.positive.map(factor => (
                      <div key={factor.name} className="flex justify-between items-center text-[11px] font-mono">
                        <span className="text-text-secondary flex items-center gap-1">
                          <Check size={10} className="text-tier-2" /> {factor.name}
                        </span>
                        <span className="text-tier-2 font-bold">+{factor.score}</span>
                      </div>
                    ))}
                    
                    {/* Negative factors */}
                    {analysis.scoreBreakdown.negative.map(factor => (
                      <div key={factor.name} className="flex justify-between items-center text-[11px] font-mono">
                        <span className="text-text-secondary flex items-center gap-1">
                          <AlertCircle size={10} className="text-tier-6" /> {factor.name}
                        </span>
                        <span className="text-tier-6 font-bold">{factor.score}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border-dim/40 pt-2.5 mt-3 text-[10px] font-mono text-text-secondary">
                  <div>Career Fit: <span className="text-text-primary font-bold">{analysis.careerFit || 0}%</span></div>
                  <div>Portfolio: <span className="text-text-primary font-bold">{analysis.portfolioMatchScore || 0}%</span></div>
                  <div>Client: <span className="text-text-primary font-bold">{analysis.clientQuality || 0}%</span></div>
                  <div>Win Prob: <span className="text-text-primary font-bold">{analysis.winProbabilityScore || 0}%</span></div>
                </div>
              </div>
            )}

            {/* 4. OPPORTUNITY INTELLIGENCE */}
            {analysis?.opportunityIntelligence && (
              <div className="space-y-2.5">
                <h4 className="font-mono text-[10px] text-text-secondary uppercase tracking-wider">Opportunity Intelligence</h4>
                
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-bg-panel border border-border-dim rounded p-1.5 text-center">
                    <span className="block text-[8px] font-mono text-text-secondary uppercase">Difficulty</span>
                    <span className="text-[10px] font-bold text-text-primary">{analysis.opportunityIntelligence.proposalDifficulty}</span>
                  </div>
                  <div className="bg-bg-panel border border-border-dim rounded p-1.5 text-center">
                    <span className="block text-[8px] font-mono text-text-secondary uppercase">Competition</span>
                    <span className="text-[10px] font-bold text-text-primary">{analysis.opportunityIntelligence.expectedCompetition}</span>
                  </div>
                  <div className="bg-bg-panel border border-border-dim rounded p-1.5 text-center">
                    <span className="block text-[8px] font-mono text-text-secondary uppercase">Conversion</span>
                    <span className="text-[10px] font-bold text-text-primary">{analysis.opportunityIntelligence.expectedConversion}</span>
                  </div>
                </div>

                <div className="space-y-1 text-text-primary font-body text-[11px]">
                  <div>
                    <span className="font-mono text-[9px] text-text-secondary uppercase block">Why this job</span>
                    {analysis.opportunityIntelligence.whyThisJob}
                  </div>
                  <div>
                    <span className="font-mono text-[9px] text-text-secondary uppercase block">Why you</span>
                    {analysis.opportunityIntelligence.whyYou}
                  </div>
                  <div className="p-2 border border-border-dim bg-bg-panel/40 rounded mt-1 text-tier-3">
                    <span className="font-mono text-[9px] text-text-secondary uppercase block font-semibold">Winning Angle</span>
                    {analysis.opportunityIntelligence.winningAngle}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Client Details Footer */}
          <div className="flex flex-wrap items-center gap-3 border-t border-border-dim pt-3 text-[10px] font-mono text-text-secondary">
            <span className={job.client.paymentVerified ? 'text-tier-3' : 'text-tier-6'}>
              {job.client.paymentVerified ? '✓ Verified' : '⚠ Unverified'}
            </span>
            <span>•</span>
            <span>Spent: {job.client.totalSpent || '$0'}</span>
            <span>•</span>
            <span>Hire Rate: {job.client.hireRate || '0%'}</span>
            <span>•</span>
            <span>Rating: {job.client.rating || 'N/A'}</span>
            <span>•</span>
            <span>Country: {job.client.country || 'N/A'}</span>
            <span>•</span>
            <span>Scanned: {new Date(job.scannedAt).toLocaleTimeString()}</span>
          </div>

          {/* 5. JOB-LEVEL ACTION BUTTONS */}
          <div className="flex flex-wrap gap-2 justify-end border-t border-border-dim pt-3">
            <a 
              href={job.url}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-text-primary transition font-mono font-medium"
            >
              <ExternalLink size={12} /> Open Job
            </a>
            <button 
              onClick={handleCopyAI}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-tier-1 hover:text-tier-1/90 transition font-mono font-medium cursor-pointer"
            >
              <Brain size={12} /> Copy AI Package
            </button>
            <button 
              onClick={handleCopyJSON}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-text-secondary hover:text-text-primary transition font-mono font-medium cursor-pointer"
            >
              <Copy size={12} /> Copy JSON
            </button>
            <button 
              onClick={handleSave}
              className={`flex items-center gap-1.5 px-3 py-1.5 border rounded transition font-mono font-medium cursor-pointer ${
                isSaved 
                  ? 'bg-tier-2/10 border-tier-2 text-tier-2 hover:bg-tier-2/20' 
                  : 'bg-bg-panel border-border-dim hover:bg-bg-raised text-text-secondary hover:text-text-primary'
              }`}
            >
              {isSaved ? <BookmarkCheck size={12} /> : <Bookmark size={12} />}
              {isSaved ? 'Saved' : 'Save'}
            </button>
            <button 
              onClick={handleIgnore}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-panel hover:bg-bg-raised border border-border-dim rounded text-tier-6 hover:text-tier-6/90 transition font-mono font-medium cursor-pointer"
            >
              <XCircle size={12} /> Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
