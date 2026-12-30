export default function Header({
  attendee,
  syncStatus,
  onSwitchUser,
  answeredCount,
  totalCount,
  viewMode,
  onToggleViewMode,
  isSummary,
  onToggleSummary,
  onOpenConfirmed,
  confirmedCount,
  theme,
  onToggleTheme,
  onToggleMobileNav,
}) {
  const pct = Math.round((answeredCount / totalCount) * 100);

  return (
    <header className="app-header">
      <div className="header-left">
        {!isSummary && (
          <button
            type="button"
            className="btn-icon mobile-nav-btn"
            onClick={onToggleMobileNav}
            aria-label="Toggle question navigator"
            title="Question Navigator"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        )}

        <div className="brand">
          <div className="brand-title-row">
            <span className="brand-logo" aria-hidden="true">KG</span>
            <div>
              <h1 className="brand-title">KGMS-RG Clarification</h1>
              <div className="brand-badges" aria-label="Attendee info">
                {attendee && (
                  <span className="badge-pill">
                    {attendee.name} · {attendee.designation} ({attendee.phone_no})
                  </span>
                )}
                <span className={`badge-pill sync-pill ${syncStatus}`}>
                  {syncStatus === 'saving'
                    ? 'Saving to DB...'
                    : syncStatus === 'error'
                      ? 'DB Sync Error'
                      : '✓ Saved in DB'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="header-progress" aria-label="Completion progress">
        <div className="progress-meta">
          <span className="progress-label">Progress</span>
          <span className="progress-value">
            <strong>{answeredCount}</strong> / {totalCount} ({pct}%)
          </span>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={totalCount}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="header-actions">
        {!isSummary && (
          <div className="segmented-control" role="group" aria-label="Display mode">
            <button
              type="button"
              className={`seg-btn ${viewMode === 'single' ? 'active' : ''}`}
              onClick={() => onToggleViewMode('single')}
            >
              Focus
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === 'section' ? 'active' : ''}`}
              onClick={() => onToggleViewMode('section')}
            >
              Section
            </button>
          </div>
        )}

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onOpenConfirmed}
          title="View already confirmed client requirements"
        >
          Confirmed ({confirmedCount})
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onSwitchUser}
          title="Switch attendee or sign in with another phone number"
        >
          Switch User
        </button>

        <button
          type="button"
          className="btn-icon"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onToggleSummary}
        >
          {isSummary ? 'Back to Questions' : 'Review & Submit'}
        </button>
      </div>
    </header>
  );
}
