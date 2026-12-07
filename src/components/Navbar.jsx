import React from 'react';
import { Cloud, CloudOff, History, LayoutDashboard, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';

export default function Navbar({
  user,
  activeView,
  onNavigate,
  isOnline,
  queuedCount,
  isFirebaseConfigured,
  onLogout,
}) {
  return (
    <header className="navbar">
      <div className="navbar-left" onClick={() => onNavigate('dashboard')} role="button" tabIndex={0}>
        <div className="brand-badge">
          <ShieldCheck size={20} />
        </div>
        <div>
          <span className="brand-title">WorkSave</span>
          <span className="brand-sub">WD-01 StateSync</span>
        </div>
      </div>

      <nav className="navbar-tabs">
        <button
          className={`nav-tab ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => onNavigate('dashboard')}
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </button>
        <button
          className={`nav-tab ${activeView === 'sync' ? 'active' : ''}`}
          onClick={() => onNavigate('sync')}
        >
          <RefreshCw size={16} />
          <span>Sync & Recovery</span>
          {queuedCount > 0 && <span className="pill-count">{queuedCount}</span>}
        </button>
        <button
          className={`nav-tab ${activeView === 'history' ? 'active' : ''}`}
          onClick={() => onNavigate('history')}
        >
          <History size={16} />
          <span>Activity History</span>
        </button>
      </nav>

      <div className="navbar-right">
        <div className={`status-pill ${isOnline ? 'online' : 'offline'}`}>
          {isOnline ? <Cloud size={14} /> : <CloudOff size={14} />}
          <span>{isOnline ? (isFirebaseConfigured ? 'Cloud Online' : 'Online (Local Mode)') : 'Offline Mode'}</span>
        </div>

        <div className="user-chip" title={user?.email}>
          <span className="user-avatar">{(user?.email || 'U')[0].toUpperCase()}</span>
          <span className="user-email">{user?.email}</span>
        </div>

        <button className="btn-ghost" onClick={onLogout} title="Sign out">
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
