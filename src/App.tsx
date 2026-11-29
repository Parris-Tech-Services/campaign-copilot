import { useState } from 'react';
import { MonsterOfTheWeekPanel } from './components/MonsterOfTheWeekPanel';
import { SessionPanel } from './components/SessionPanel';
import { QuestTracker } from './components/QuestTracker';
import { NPCBusinessPanel } from './components/NPCBusinessPanel';
import { LeadsPanel } from './components/LeadsPanel';
import { CharacterPanel } from './components/CharacterPanel';
import { SessionTimeline } from './components/SessionTimeline';
import { HandoffSummary } from './components/HandoffSummary';
import { CampaignSwitcher } from './components/CampaignSwitcher';
import { RulesReferencePanel } from './components/RulesReferencePanel';
import { CampaignProvider } from './contexts/CampaignContext';
import { ToastProvider } from './contexts/ToastContext';

function App() {
  const [workspace, setWorkspace] = useState<'dnd' | 'motw'>(() =>
    new URLSearchParams(window.location.search).get('view') === 'motw' ? 'motw' : 'dnd'
  );
  const navigate = (destination: 'dnd' | 'motw') => {
    // The source-backed, fully featured Keeper site is the canonical MotW UI.
    // Do not render the older abbreviated React panel when switching systems.
    if (destination === 'motw') {
      window.location.assign(new URL('./motw/', window.location.href).href);
      return;
    }
    setWorkspace(destination);
    const url = new URL(window.location.href);
    if (destination === 'motw') url.searchParams.set('view', 'motw');
    else url.searchParams.delete('view');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  };
  return (
    <ToastProvider>
      <CampaignProvider>
        {/* Skip to main content link for accessibility */}
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <div className="min-h-screen bg-gray-900 p-4 md:p-6">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <header className="mb-6">
              <h1 className="text-4xl font-bold text-gray-100 mb-2">Campaign Copilot</h1>
              <p className="text-gray-400">Your tabletop campaign companion</p>
              <nav aria-label="Choose tabletop system" className="mt-4 flex flex-wrap gap-2">
                <button type="button" aria-pressed={workspace === 'motw'} onClick={() => navigate('motw')}
                  className={workspace === 'motw' ? 'rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white' : 'rounded-lg border border-gray-600 bg-gray-800 px-4 py-2 text-gray-100 hover:bg-gray-700'}>
                  Monster of the Week — Amnesty
                </button>
                <button type="button" aria-pressed={workspace === 'dnd'} onClick={() => navigate('dnd')}
                  className={workspace === 'dnd' ? 'rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white' : 'rounded-lg border border-gray-600 bg-gray-800 px-4 py-2 text-gray-100 hover:bg-gray-700'}>
                  D&amp;D dashboard
                </button>
              </nav>
            </header>

            {/* Main Layout: Four Panels */}
            <main id="main-content" className="space-y-6">
              {workspace === 'motw' ? (
                <MonsterOfTheWeekPanel />
              ) : (
                <>
              <section className="mb-5 rounded-xl border border-amber-700 bg-gradient-to-r from-amber-950/60 to-gray-800 p-4 md:p-5" aria-label="Monster of the Week adventure">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Now available · Monster of the Week</p>
                    <h2 className="mt-1 text-xl font-bold text-amber-100">Amnesty: Hunt for the Beast</h2>
                    <p className="mt-1 text-sm text-gray-300">Explore the adventure, Kepler, Sylvain, NPCs and your locked timeline. Includes saved clue and countdown trackers.</p>
                  </div>
                  <a href="./motw/" className="shrink-0 rounded-lg bg-amber-700 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-300">
                    Open Keeper's hub ↗
                  </a>
                </div>
              </section>

              {/* Campaign Switcher */}
              <CampaignSwitcher />
              
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Left Panel: Quest Tracker & Leads (on mobile, appears second) */}
                <div className="lg:order-1 order-2 space-y-6">
                  <QuestTracker />
                  <LeadsPanel />
                </div>

                {/* Center-Left Panel: Character (on mobile, appears fourth) */}
                <div className="lg:order-2 order-4">
                  <CharacterPanel />
                </div>

                {/* Center Panel: Session Input & AI (on mobile, appears first) */}
                <div className="lg:order-3 order-1">
                  <SessionPanel />
                </div>

                {/* Right Panel: NPC & Business (on mobile, appears third) */}
                <div className="lg:order-4 order-3">
                  <NPCBusinessPanel />
                </div>
              </div>

              {/* Timeline and Handoff Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SessionTimeline />
                <HandoffSummary />
              </div>

              <RulesReferencePanel />
                </>
              )}
            </main>
          </div>
        </div>
      </CampaignProvider>
    </ToastProvider>
  );
}

export default App;
