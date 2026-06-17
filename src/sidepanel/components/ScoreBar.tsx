
interface ScoreBarProps {
  score: number;
  className?: string;
}

export function getTierColor(score: number): string {
  if (score >= 80) return 'bg-tier-1 text-tier-1';
  if (score >= 75) return 'bg-tier-2 text-tier-2';
  if (score >= 60) return 'bg-tier-3 text-tier-3';
  if (score >= 45) return 'bg-tier-4 text-tier-4';
  if (score >= 30) return 'bg-tier-5 text-tier-5';
  return 'bg-tier-6 text-tier-6';
}

export function getTierTextColor(score: number): string {
  if (score >= 80) return 'text-tier-1';
  if (score >= 75) return 'text-tier-2';
  if (score >= 60) return 'text-tier-3';
  if (score >= 45) return 'text-tier-4';
  if (score >= 30) return 'text-tier-5';
  return 'text-tier-6';
}

export function getTierBorderColor(score: number): string {
  if (score >= 80) return 'border-tier-1/30';
  if (score >= 75) return 'border-tier-2/30';
  if (score >= 60) return 'border-tier-3/30';
  if (score >= 45) return 'border-tier-4/30';
  if (score >= 30) return 'border-tier-5/30';
  return 'border-tier-6/30';
}

export function getSparkline(score: number): string {
  const filled = Math.round(score / 10);
  const empty = 10 - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}

export function getWinSparkline(winProbability: string): string {
  switch (winProbability) {
    case 'VERY HIGH': return '▓▓▓▓▓';
    case 'HIGH':      return '▓▓▓▓░';
    case 'MEDIUM':    return '▓▓▓░░';
    case 'LOW':       return '▓▓░░░';
    default:          return '▓░░░░';
  }
}

export default function ScoreBar({ score, className = '' }: ScoreBarProps) {
  const colors = getTierColor(score).split(' ');
  const bgClass = colors[0]; // bg-tier-*

  return (
    <div className={`w-full bg-bg-panel h-1.5 rounded-full overflow-hidden ${className}`}>
      <div 
        className={`h-full ${bgClass} transition-all duration-500`}
        style={{ width: `${score}%` }}
      />
    </div>
  );
}
