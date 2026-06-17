import React, { useState, useEffect } from 'react';
import { db } from '../../core/db';
import type { UserProfile } from '../../core/models';
import { DEFAULT_PROFILE } from '../../core/defaultProfile';
import { log } from '../../core/debug';
import { Save } from 'lucide-react';

interface SettingsViewProps {
  onToast: (msg: string, kind: 'success' | 'error') => void;
}

export default function SettingsView({ onToast }: SettingsViewProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  
  const [engineeringWeight, setEngineeringWeight] = useState(40);
  const [aiWeight, setAiWeight] = useState(30);
  const [artWeight, setArtWeight] = useState(30);
  const [medicalWeight, setMedicalWeight] = useState(0);
  const [businessWeight, setBusinessWeight] = useState(0);

  const [skillsStr, setSkillsStr] = useState('');
  const [avoidsStr, setAvoidsStr] = useState('');
  const [minBudget, setMinBudget] = useState(20);
  const [includeClientPII, setIncludeClientPII] = useState(false);

  useEffect(() => {
    db.profiles.get(1).then(p => {
      if (p) {
        setProfile(p);
        const w = p.domainWeights || DEFAULT_PROFILE.domainWeights!;
        setEngineeringWeight(w.engineering);
        setAiWeight(w.ai);
        setArtWeight(w.art);
        setMedicalWeight(w.medical);
        setBusinessWeight(w.business);
        setSkillsStr(p.skills.join(', '));
        setAvoidsStr(p.avoidKeywords.join(', '));
        setMinBudget(p.minBudget);
        setIncludeClientPII(p.includeClientPIIInExports ?? false);
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const updatedProfile: UserProfile = {
      ...profile,
      skills: skillsStr.split(',').map(s => s.trim()).filter(Boolean),
      avoidKeywords: avoidsStr.split(',').map(s => s.trim()).filter(Boolean),
      minBudget: Number(minBudget),
      includeClientPIIInExports: includeClientPII,
      domainWeights: {
        engineering: Number(engineeringWeight),
        ai: Number(aiWeight),
        art: Number(artWeight),
        medical: Number(medicalWeight),
        business: Number(businessWeight)
      }
    };

    try {
      await db.profiles.put(updatedProfile);
      onToast('Profile updated successfully ✓', 'success');
      // Trigger a scan score recalculation on existing jobs
      const allJobs = await db.jobs.toArray();
      const { ScoringEngine } = await import('../../core/scoring');
      const engine = new ScoringEngine(updatedProfile);
      const updatedAnalyses = allJobs.map(job => engine.analyze(job));
      await db.analyses.bulkPut(updatedAnalyses);
      log('[RADAR Settings] Re-scored all', allJobs.length, 'jobs with new weights.');
    } catch (err: any) {
      onToast(`Error saving settings: ${err?.message || err}`, 'error');
    }
  };

  if (!profile) {
    return (
      <div className="flex justify-center items-center py-20 text-text-secondary font-mono text-sm">
        LOADING PROFILE...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold font-display text-text-primary">Profile settings</h2>
        <p className="text-xs text-text-secondary font-mono mt-1">Configure multi-domain weights and filters</p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 bg-bg-surface border border-border-dim rounded-xl p-5 shadow-lg">
        {/* DOMAIN WEIGHTS */}
        <div className="space-y-3">
          <label className="text-xs uppercase font-mono tracking-wider text-text-secondary block border-b border-border-dim pb-1.5">
            Hybrid Domain Weights
          </label>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <span className="text-xs font-mono text-text-secondary flex justify-between">
                <span>ENGINEERING</span> <span>{engineeringWeight}%</span>
              </span>
              <input 
                type="range" min="0" max="100" step="5"
                value={engineeringWeight}
                onChange={e => setEngineeringWeight(Number(e.target.value))}
                className="w-full h-1 bg-bg-panel rounded-lg appearance-none cursor-pointer accent-tier-3"
              />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-mono text-text-secondary flex justify-between">
                <span>AI</span> <span>{aiWeight}%</span>
              </span>
              <input 
                type="range" min="0" max="100" step="5"
                value={aiWeight}
                onChange={e => setAiWeight(Number(e.target.value))}
                className="w-full h-1 bg-bg-panel rounded-lg appearance-none cursor-pointer accent-tier-3"
              />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-mono text-text-secondary flex justify-between">
                <span>ART</span> <span>{artWeight}%</span>
              </span>
              <input 
                type="range" min="0" max="100" step="5"
                value={artWeight}
                onChange={e => setArtWeight(Number(e.target.value))}
                className="w-full h-1 bg-bg-panel rounded-lg appearance-none cursor-pointer accent-tier-3"
              />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-mono text-text-secondary flex justify-between">
                <span>MEDICAL</span> <span>{medicalWeight}%</span>
              </span>
              <input 
                type="range" min="0" max="100" step="5"
                value={medicalWeight}
                onChange={e => setMedicalWeight(Number(e.target.value))}
                className="w-full h-1 bg-bg-panel rounded-lg appearance-none cursor-pointer accent-tier-3"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <span className="text-xs font-mono text-text-secondary flex justify-between">
                <span>BUSINESS</span> <span>{businessWeight}%</span>
              </span>
              <input 
                type="range" min="0" max="100" step="5"
                value={businessWeight}
                onChange={e => setBusinessWeight(Number(e.target.value))}
                className="w-full h-1 bg-bg-panel rounded-lg appearance-none cursor-pointer accent-tier-3"
              />
            </div>
          </div>
        </div>

        {/* SKILLS */}
        <div className="space-y-1.5">
          <label className="text-xs uppercase font-mono tracking-wider text-text-secondary block">
            Core Target Skills
          </label>
          <input 
            type="text"
            value={skillsStr}
            onChange={e => setSkillsStr(e.target.value)}
            className="w-full px-3 py-2 bg-bg-panel border border-border-dim rounded-lg text-sm text-text-primary focus:outline-none focus:border-border-select transition font-mono"
            placeholder="e.g. python, ai, automation, react"
          />
          <p className="text-[10px] text-text-secondary font-mono">Comma-separated skills used for strategic portfolio matching</p>
        </div>

        {/* AVOIDS */}
        <div className="space-y-1.5">
          <label className="text-xs uppercase font-mono tracking-wider text-text-secondary block">
            Avoid Keywords (Penalties)
          </label>
          <input 
            type="text"
            value={avoidsStr}
            onChange={e => setAvoidsStr(e.target.value)}
            className="w-full px-3 py-2 bg-bg-panel border border-border-dim rounded-lg text-sm text-text-primary focus:outline-none focus:border-border-select transition font-mono"
            placeholder="e.g. nft, crypto, gambling"
          />
          <p className="text-[10px] text-text-secondary font-mono">Jobs with these keywords receive a -50 score penalty</p>
        </div>

        {/* MIN BUDGET */}
        <div className="space-y-1.5">
          <label className="text-xs uppercase font-mono tracking-wider text-text-secondary block">
            Minimum Hourly Budget ($)
          </label>
          <input 
            type="number"
            value={minBudget}
            onChange={e => setMinBudget(Number(e.target.value))}
            className="w-40 px-3 py-2 bg-bg-panel border border-border-dim rounded-lg text-sm text-text-primary focus:outline-none focus:border-border-select transition font-mono"
            min="0"
          />
        </div>

        {/* AI EXPORT PRIVACY */}
        <div className="space-y-1.5 border-t border-border-dim pt-4">
          <label className="text-xs uppercase font-mono tracking-wider text-text-secondary block">
            AI Export Privacy
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeClientPII}
              onChange={e => setIncludeClientPII(e.target.checked)}
              className="mt-0.5 accent-tier-3"
            />
            <span className="text-xs text-text-secondary font-mono leading-snug">
              Include client financial details (spend, hire rate, country, rating) when copying the
              "AI Package" to clipboard. Off by default — only payment-verification status is included,
              since this payload is meant to be pasted into a third-party AI tool.
            </span>
          </label>
        </div>

        <button 
          type="submit"
          className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-tier-3 hover:bg-tier-3/80 text-white rounded-lg text-sm font-bold transition shadow-md shadow-tier-3/20 cursor-pointer"
        >
          <Save size={16} /> Save profile
        </button>
      </form>
    </div>
  );
}
