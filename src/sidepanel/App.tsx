import { useState, useCallback } from 'react';
import { Inbox as InboxIcon, Bookmark, Settings, Search } from 'lucide-react';
import Inbox from './Inbox';
import SavedView from './views/SavedView';
import SettingsView from './views/SettingsView';
import ToastContainer from './components/Toast';
import type { Toast, ToastKind } from './components/Toast';

let _globalToastId = 0;

export default function App() {
  const [currentView, setCurrentView] = useState<'inbox' | 'saved' | 'settings'>('inbox');
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isScanning, setIsScanning] = useState(false);

  // ── Global Toast System ───────────────────────────────────────────────────
  const triggerToast = useCallback((msg: string, kind: ToastKind = 'success', ms = 2500) => {
    const id = ++_globalToastId;
    setToasts(prev => [...prev, { id, msg, kind, duration: ms }]);
    if (kind !== 'loading') {
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), ms + 100);
    }
    return id;
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelectedJobs(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // ── Manual Scraper Trigger ────────────────────────────────────────────────
  const triggerManualScan = async () => {
    if (isScanning) return;
    setIsScanning(true);
    const lid = triggerToast("Initiating page analysis...", "loading", 10_000);
    
    try {
      const tabs = await chrome.tabs.query({ url: "*://*.upwork.com/*" });
      if (tabs.length > 0) {
        chrome.tabs.sendMessage(tabs[0].id!, { action: "SCAN_NOW" }, (response) => {
          dismissToast(lid);
          setIsScanning(false);
          
          if (chrome.runtime.lastError) {
             console.error("[RADAR UI] Scraper message failed:", chrome.runtime.lastError.message);
             triggerToast("Failed: Refresh the Upwork page and retry", "error", 4000);
             return;
          }
          
          if (response && response.jobs && response.jobs.length > 0) {
             triggerToast(`Scraped ${response.jobs.length} jobs. scoring...`, "loading", 3000);
             chrome.runtime.sendMessage({ type: "JOBS_SCANNED", payload: response.jobs }, () => {
                setToasts(prev => prev.filter(t => t.msg.includes("scoring") === false));
                if (chrome.runtime.lastError) {
                  console.error("[RADAR UI] Score request failed:", chrome.runtime.lastError);
                  triggerToast("Background sync error", "error");
                } else {
                  triggerToast(`Synced ${response.jobs.length} new opportunities! ✓`, "success");
                }
             });
          } else {
             triggerToast("No job cards found on active Upwork tab.", "error", 3500);
          }
        });
      } else {
        dismissToast(lid);
        setIsScanning(false);
        triggerToast("No active Upwork tab found. Please open Upwork.", "error", 4000);
      }
    } catch (e) {
      console.error(e);
      dismissToast(lid);
      setIsScanning(false);
      triggerToast("Error starting scan", "error");
    }
  };

  return (
    <div className="flex h-screen bg-bg-void text-text-primary overflow-hidden font-body">
      {/* Toast Manager */}
      <ToastContainer toasts={toasts} />

      {/* ── SIDEBAR NAVIGATION Shell ────────────────────────────────────────── */}
      <div className="w-16 flex flex-col items-center py-4 bg-bg-panel border-r border-border-dim z-10 shrink-0">
        {/* Glowing Radar pulse SVG logo container */}
        <div className="w-10 h-10 bg-tier-3 rounded-xl flex items-center justify-center mb-8 shadow-lg shadow-tier-3/20 radar-glow shrink-0 cursor-pointer" onClick={() => setCurrentView('inbox')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-white">
            <circle cx="12" cy="12" r="1" />
            <path d="M16 12a4 4 0 0 0-4-4" />
            <path d="M8 12a4 4 0 0 1 4 4" />
            <path d="M20 12a8 8 0 0 0-8-8" />
            <path d="M4 12a8 8 0 0 1 8 8" />
          </svg>
        </div>
        
        {/* Navigation list */}
        <nav className="flex flex-col gap-4 w-full">
          {/* Inbox tab */}
          <button 
            onClick={() => setCurrentView('inbox')}
            className={`py-3 transition-all duration-200 flex justify-center w-full relative ${
              currentView === 'inbox' 
                ? 'text-tier-3 bg-bg-raised/60 border-l-2 border-tier-3' 
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-raised/20'
            }`}
            title="Inbox"
          >
            <InboxIcon size={20} />
          </button>
          
          {/* Bookmarks tab */}
          <button 
            onClick={() => setCurrentView('saved')}
            className={`py-3 transition-all duration-200 flex justify-center w-full relative ${
              currentView === 'saved' 
                ? 'text-tier-3 bg-bg-raised/60 border-l-2 border-tier-3' 
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-raised/20'
            }`}
            title="Saved Bookmarks"
          >
            <Bookmark size={20} />
          </button>
        </nav>
        
        {/* Bottom actions */}
        <div className="mt-auto flex flex-col gap-4 w-full items-center">
          {/* Manual scanner with spin animation */}
          <button 
            onClick={triggerManualScan} 
            className={`p-3 text-white bg-tier-3 hover:bg-tier-3/80 rounded-xl transition-all duration-200 shadow-md shadow-tier-3/20 cursor-pointer ${
              isScanning ? 'animate-spin-slow bg-tier-2 shadow-tier-2/20' : ''
            }`} 
            title="Force Scan Current Upwork Page"
          >
            <Search size={18} />
          </button>
          
          {/* Settings tab */}
          <button 
            onClick={() => setCurrentView('settings')}
            className={`py-3 transition-all duration-200 flex justify-center w-full relative ${
              currentView === 'settings' 
                ? 'text-tier-3 bg-bg-raised/60 border-l-2 border-tier-3' 
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-raised/20'
            }`}
            title="Profile Settings"
          >
            <Settings size={20} />
          </button>
        </div>
      </div>

      {/* ── MAIN CONTENT viewport ────────────────────────────────────────────── */}
      <div className="flex-1 overflow-hidden relative">
        <div className="absolute inset-0 p-6 overflow-y-auto">
          {currentView === 'inbox' && (
            <Inbox 
              triggerToast={triggerToast}
              dismissToast={dismissToast}
              selectedJobs={selectedJobs}
              toggleSelect={toggleSelect}
              setSelectedJobs={setSelectedJobs}
            />
          )}
          {currentView === 'saved' && (
            <SavedView 
              onToast={triggerToast}
              selectedJobs={selectedJobs}
              toggleSelect={toggleSelect}
            />
          )}
          {currentView === 'settings' && (
            <SettingsView 
              onToast={triggerToast}
            />
          )}
        </div>
      </div>
    </div>
  );
}
