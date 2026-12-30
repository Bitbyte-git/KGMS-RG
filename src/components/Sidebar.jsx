export default function Sidebar({
  sections,
  questions,
  answers,
  flagged,
  currentIndex,
  activeSectionId,
  filter,
  onFilterChange,
  onSelectQuestion,
  onSelectSection,
  isOpenMobile,
  onCloseMobile,
}) {
  const getSectionStats = (sectionId) => {
    const secQuestions = questions.filter((q) => q.sectionId === sectionId);
    const answered = secQuestions.filter((q) => Boolean(answers[q.id])).length;
    return { answered, total: secQuestions.length };
  };

  const filteredQuestions = questions.filter((q) => {
    const ans = answers[q.id];
    if (filter === 'unanswered') return !ans;
    if (filter === 'flagged') return Boolean(flagged[q.id]);
    if (filter === 'pending') return ans === 'Not yet confirmed';
    return true;
  });

  const counts = {
    all: questions.length,
    unanswered: questions.filter((q) => !answers[q.id]).length,
    flagged: questions.filter((q) => Boolean(flagged[q.id])).length,
    pending: questions.filter((q) => answers[q.id] === 'Not yet confirmed').length,
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpenMobile ? 'open' : ''}`} aria-label="Question navigation">
        <div className="sidebar-header-mobile">
          <span>Navigator</span>
          <button type="button" className="btn-icon" onClick={onCloseMobile} aria-label="Close navigator">
            ✕
          </button>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">Filter Questions</div>
          <div className="filter-pills">
            {[
              { id: 'all', label: `All (${counts.all})` },
              { id: 'unanswered', label: `Blank (${counts.unanswered})` },
              { id: 'flagged', label: `Flagged (${counts.flagged})` },
              { id: 'pending', label: `TBD (${counts.pending})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`filter-pill ${filter === item.id ? 'active' : ''}`}
                onClick={() => onFilterChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">Question Grid</div>
          {filteredQuestions.length === 0 ? (
            <p className="empty-filter-msg">No questions match this filter.</p>
          ) : (
            <div className="question-grid">
              {filteredQuestions.map((q) => {
                const idx = questions.findIndex((item) => item.id === q.id);
                const ans = answers[q.id];
                const isFlagged = Boolean(flagged[q.id]);
                const isActive = idx === currentIndex;
                const isPending = ans === 'Not yet confirmed';

                let stateClass = 'unanswered';
                if (ans) stateClass = isPending ? 'pending' : 'answered';

                return (
                  <button
                    key={q.id}
                    type="button"
                    className={`q-tile ${stateClass} ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onSelectQuestion(idx);
                      onCloseMobile();
                    }}
                    title={`${q.id}: ${q.prompt}${ans ? ` (${ans})` : ''}`}
                    aria-label={`Question ${q.number}${ans ? `, answered: ${ans}` : ', unanswered'}${isFlagged ? ', flagged' : ''}`}
                  >
                    {q.number}
                    {isFlagged && <span className="flag-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
          <div className="grid-legend">
            <span className="legend-item"><i className="dot answered" /> Answered</span>
            <span className="legend-item"><i className="dot pending" /> Not confirmed</span>
            <span className="legend-item"><i className="dot flagged" /> Flagged</span>
          </div>
        </div>

        <div className="sidebar-section sidebar-sections-list">
          <div className="sidebar-label">Sections (A–I)</div>
          <nav aria-label="Sections">
            <ul className="section-nav">
              {sections.map((sec) => {
                const { answered, total } = getSectionStats(sec.id);
                const isActive = activeSectionId === sec.id;
                const isDone = answered === total;
                return (
                  <li key={sec.id}>
                    <button
                      type="button"
                      className={`section-nav-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onSelectSection(sec.id);
                        onCloseMobile();
                      }}
                    >
                      <span className="sec-id">{sec.id}</span>
                      <span className="sec-title">{sec.title}</span>
                      <span className={`sec-count ${isDone ? 'done' : ''}`}>
                        {answered}/{total}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </aside>
    </>
  );
}
