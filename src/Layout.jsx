// ============================================================
// VIZO — App shell: top bar on tablet/desktop, bottom tab bar on phones
// ============================================================
import React, { useEffect, useRef } from 'react';
import { LayoutDashboard, Dumbbell, Clock, Settings } from 'lucide-react';
import DashboardTab from './DashboardTab.jsx';
import ExercisesTab from './ExercisesTab.jsx';
import HistoryTab from './HistoryTab.jsx';
import SettingsTab from './SettingsTab.jsx';

const TABS = [
  { id: 'dashboard', label: 'Home', title: 'Home', icon: LayoutDashboard },
  { id: 'exercises', label: 'Exercises', title: 'Exercises', icon: Dumbbell },
  { id: 'history', label: 'History', title: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', title: 'Settings', icon: Settings },
];

export default function Layout({ state, dispatch }) {
  const activeTab = state.tab || 'dashboard';
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  // Page title per tab, and move focus to the new page when the tab changes
  useEffect(() => {
    const tab = TABS.find((t) => t.id === activeTab);
    document.title = `${tab ? tab.title : 'Home'} · VIZO`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [activeTab]);

  const renderTab = () => {
    switch (activeTab) {
      case 'exercises':
        return <ExercisesTab state={state} dispatch={dispatch} />;
      case 'history':
        return <HistoryTab state={state} dispatch={dispatch} />;
      case 'settings':
        return <SettingsTab state={state} dispatch={dispatch} />;
      case 'dashboard':
      default:
        return <DashboardTab state={state} dispatch={dispatch} />;
    }
  };

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <span className="brand-mark"><Dumbbell size={18} aria-hidden="true" /></span>
            VIZO
          </span>
          <nav aria-label="Main">
            <ul className="tabs" style={{ listStyle: 'none' }}>
              {TABS.map(({ id, label, icon: Icon }) => (
                <li key={id} style={{ display: 'contents' }}>
                  <button
                    type="button"
                    className="tab"
                    aria-current={activeTab === id ? 'page' : undefined}
                    onClick={() => dispatch({ type: 'SET_TAB', payload: id })}
                  >
                    <Icon size={20} aria-hidden="true" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="app-main" style={{ outline: 'none' }}>
        {renderTab()}
      </main>
    </>
  );
}
