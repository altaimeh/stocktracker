import React, { useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import TickerTape from './TickerTape';

/**
 * The chrome that wraps every authenticated route: sidebar | (topbar / page / tickertape).
 * Pages render as `children` into the scrolling middle row.
 */
export default function AppShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-main">
        <TopBar onMenu={() => setSidebarOpen(true)} />
        <div className="app-content">{children}</div>
        <TickerTape />
      </div>
    </div>
  );
}
