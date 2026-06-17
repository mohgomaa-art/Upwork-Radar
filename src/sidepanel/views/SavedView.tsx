import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../core/db';
import JobCard from '../components/JobCard';

interface SavedViewProps {
  onToast: (msg: string, kind: 'success' | 'error') => void;
  selectedJobs: Set<string>;
  toggleSelect: (id: string) => void;
}

export default function SavedView({ onToast, selectedJobs, toggleSelect }: SavedViewProps) {
  const savedJobs = useLiveQuery(() => db.jobs.where('state').equals('SAVED').toArray()) || [];
  const analyses  = useLiveQuery(() => db.analyses.toArray()) || [];

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold font-display text-text-primary">Saved Opportunities</h2>
        <p className="text-xs text-text-secondary font-mono mt-1">
          Reviewing {savedJobs.length} bookmarked opportunities
        </p>
      </div>

      <div className="space-y-3">
        {savedJobs.length === 0 ? (
          <div className="text-center text-text-secondary py-20 font-mono text-sm border border-dashed border-border-dim rounded-xl">
            NO SAVED OPPORTUNITIES YET.
          </div>
        ) : (
          savedJobs.map(job => {
            const analysis = analyses.find(a => a.jobId === job.id);
            return (
              <JobCard
                key={job.id}
                job={job}
                analysis={analysis}
                isSelected={selectedJobs.has(job.id)}
                onSelect={toggleSelect}
                onToast={onToast}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
