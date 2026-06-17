import { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'loading';

export interface Toast {
  id: number;
  msg: string;
  kind: ToastKind;
  duration?: number;
}

interface ToastContainerProps {
  toasts: Toast[];
}

export function ToastItem({ toast }: { toast: Toast }) {
  const [progress, setProgress] = useState(100);
  const duration = toast.duration || 2500;

  useEffect(() => {
    if (toast.kind === 'loading') return;
    const intervalTime = 30;
    const step = (intervalTime / duration) * 100;
    const interval = setInterval(() => {
      setProgress(p => {
        if (p <= 0) {
          clearInterval(interval);
          return 0;
        }
        return p - step;
      });
    }, intervalTime);

    return () => clearInterval(interval);
  }, [toast, duration]);

  return (
    <div className="w-[240px] bg-bg-surface border border-border-dim rounded-lg shadow-2xl overflow-hidden pointer-events-auto flex flex-col animate-slide-up">
      <div className="flex items-center gap-3 px-4 py-3 text-sm">
        {toast.kind === 'success' && <CheckCircle size={16} className="text-tier-2 shrink-0" />}
        {toast.kind === 'error' && <AlertCircle size={16} className="text-tier-6 shrink-0" />}
        {toast.kind === 'loading' && <Loader size={16} className="animate-spin text-tier-3 shrink-0" />}
        <span className="font-medium text-text-primary truncate">{toast.msg}</span>
      </div>
      {toast.kind !== 'loading' && (
        <div className="w-full bg-border-dim h-[2px]">
          <div 
            className="h-full bg-tier-3 transition-all duration-100 ease-linear" 
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function ToastContainer({ toasts }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-6 z-[100] flex flex-col gap-3 pointer-events-none">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
