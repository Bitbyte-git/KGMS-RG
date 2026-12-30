import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ConfirmedModal from './components/ConfirmedModal';
import EntryGate from './components/EntryGate';
import Header from './components/Header';
import QuestionCard from './components/QuestionCard';
import Sidebar from './components/Sidebar';
import SummaryView from './components/SummaryView';
import { CONFIRMED_REQUIREMENTS, QUESTIONS, SECTIONS } from './data/questions';
import './App.css';

const ACTIVE_PHONE_KEY = 'kgms_rg_active_phone';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('kgms_rg_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function hydrateResponses(rows) {
  const answers = {};
  const flagged = {};
  const notes = {};
  (rows || []).forEach((r) => {
    if (r.answer) answers[r.question_id] = r.answer;
    if (r.flagged) flagged[r.question_id] = true;
    if (r.note) notes[r.question_id] = r.note;
  });
  return { answers, flagged, notes };
}

export default function App() {
  const [attendee, setAttendee] = useState(null);
  const [restoringSession, setRestoringSession] = useState(() => {
    try {
      return Boolean(localStorage.getItem(ACTIVE_PHONE_KEY));
    } catch {
      return false;
    }
  });

  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [notes, setNotes] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState('single');
  const [isSummary, setIsSummary] = useState(false);
  const [filter, setFilter] = useState('all');
  const [confirmedOpen, setConfirmedOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [theme, setTheme] = useState(getInitialTheme);

  const noteTimersRef = useRef({});
  const othersTimersRef = useRef({});

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('kgms_rg_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const applySessionData = useCallback((data) => {
    const hydrated = hydrateResponses(data.responses);
    setAttendee(data.attendee);
    setAnswers(hydrated.answers);
    setFlagged(hydrated.flagged);
    setNotes(hydrated.notes);
    setIsSummary(false);
    setFilter('all');

    const firstBlank = QUESTIONS.findIndex((q) => !hydrated.answers[q.id]);
    setCurrentIndex(firstBlank !== -1 ? firstBlank : 0);

    try {
      localStorage.setItem(ACTIVE_PHONE_KEY, data.attendee.phone_no);
    } catch {
      // ignore
    }
  }, []);

  // Restore active attendee session from DB on reload
  useEffect(() => {
    let phone = '';
    try {
      phone = localStorage.getItem(ACTIVE_PHONE_KEY) || '';
    } catch {
      phone = '';
    }
    if (!phone) {
      return;
    }

    fetch(`/api/attendees/${encodeURIComponent(phone)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.attendee) {
          applySessionData(data);
        } else {
          localStorage.removeItem(ACTIVE_PHONE_KEY);
        }
      })
      .catch(() => {
        // If server is unreachable on initial load, fall back to EntryGate
      })
      .finally(() => {
        setRestoringSession(false);
      });
  }, [applySessionData]);

  const persistResponse = useCallback(
    async (questionId, nextAnswer, nextFlagged, nextNote) => {
      const phoneNo = attendee?.phone_no;
      if (!phoneNo) return;
      setSyncStatus('saving');
      try {
        const res = await fetch('/api/responses', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNo,
            questionId,
            answer: nextAnswer ?? null,
            flagged: Boolean(nextFlagged),
            note: nextNote ?? '',
          }),
        });
        setSyncStatus(res.ok ? 'saved' : 'error');
      } catch {
        setSyncStatus('error');
      }
    },
    [attendee]
  );

  const handleSelectAnswer = useCallback(
    (qId, option) => {
      if (othersTimersRef.current[qId]) {
        clearTimeout(othersTimersRef.current[qId]);
      }
      setAnswers((prev) => ({ ...prev, [qId]: option }));
      persistResponse(qId, option, flagged[qId], notes[qId]);
    },
    [flagged, notes, persistResponse]
  );

  const handleChangeOthersText = useCallback(
    (qId, text) => {
      const nextAnswer = text ? `Others: ${text}` : 'Others';
      setAnswers((prev) => ({ ...prev, [qId]: nextAnswer }));
      if (othersTimersRef.current[qId]) {
        clearTimeout(othersTimersRef.current[qId]);
      }
      setSyncStatus('saving');
      othersTimersRef.current[qId] = setTimeout(() => {
        persistResponse(qId, nextAnswer, flagged[qId], notes[qId]);
      }, 350);
    },
    [flagged, notes, persistResponse]
  );

  const handleClearAnswer = useCallback(
    (qId) => {
      setAnswers((prev) => {
        const next = { ...prev };
        delete next[qId];
        return next;
      });
      persistResponse(qId, null, flagged[qId], notes[qId]);
    },
    [flagged, notes, persistResponse]
  );

  const handleToggleFlag = useCallback(
    (qId) => {
      const nextFlag = !flagged[qId];
      setFlagged((prev) => ({ ...prev, [qId]: nextFlag }));
      persistResponse(qId, answers[qId], nextFlag, notes[qId]);
    },
    [answers, flagged, notes, persistResponse]
  );

  const handleChangeNote = useCallback(
    (qId, value) => {
      setNotes((prev) => ({ ...prev, [qId]: value }));
      if (noteTimersRef.current[qId]) {
        clearTimeout(noteTimersRef.current[qId]);
      }
      setSyncStatus('saving');
      noteTimersRef.current[qId] = setTimeout(() => {
        persistResponse(qId, answers[qId], flagged[qId], value);
      }, 350);
    },
    [answers, flagged, persistResponse]
  );

  const handleSwitchUser = () => {
    try {
      localStorage.removeItem(ACTIVE_PHONE_KEY);
    } catch {
      // ignore
    }
    setAttendee(null);
    setAnswers({});
    setFlagged({});
    setNotes({});
    setIsSummary(false);
  };

  const handleResetAll = async () => {
    if (!attendee?.phone_no) return;
    setSyncStatus('saving');
    try {
      const res = await fetch(`/api/attendees/${encodeURIComponent(attendee.phone_no)}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        applySessionData(data);
        setSyncStatus('saved');
      } else {
        setSyncStatus('error');
      }
    } catch {
      setSyncStatus('error');
    }
  };

  const currentQuestion = QUESTIONS[currentIndex];
  const activeSectionId = currentQuestion.sectionId;
  const activeSection = SECTIONS.find((s) => s.id === activeSectionId);

  const answeredCount = useMemo(
    () => QUESTIONS.filter((q) => Boolean(answers[q.id])).length,
    [answers]
  );

  const handleSelectSection = (sectionId) => {
    const firstIdx = QUESTIONS.findIndex((q) => q.sectionId === sectionId);
    if (firstIdx !== -1) {
      setCurrentIndex(firstIdx);
    }
  };

  // Keyboard shortcuts in Focus mode
  useEffect(() => {
    if (!attendee || isSummary || viewMode !== 'single' || confirmedOpen) return;

    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(QUESTIONS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleToggleFlag(currentQuestion.id);
      } else if (/^[1-6]$/.test(e.key)) {
        const optIdx = Number(e.key) - 1;
        if (currentQuestion.options[optIdx]) {
          handleSelectAnswer(currentQuestion.id, currentQuestion.options[optIdx]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attendee, isSummary, viewMode, confirmedOpen, currentQuestion, handleSelectAnswer, handleToggleFlag]);

  const sectionQuestions = useMemo(
    () => QUESTIONS.filter((q) => q.sectionId === activeSectionId),
    [activeSectionId]
  );

  const currentSectionIdx = SECTIONS.findIndex((s) => s.id === activeSectionId);

  if (restoringSession) {
    return (
      <div className="loading-screen">
        <div className="loading-card">Loading your saved session from database...</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {!attendee ? (
        <EntryGate
          totalQuestions={QUESTIONS.length}
          onEnter={applySessionData}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenConfirmed={() => setConfirmedOpen(true)}
          confirmedCount={CONFIRMED_REQUIREMENTS.length}
        />
      ) : (
        <>
          <Header
            attendee={attendee}
            syncStatus={syncStatus}
            onSwitchUser={handleSwitchUser}
            answeredCount={answeredCount}
            totalCount={QUESTIONS.length}
            viewMode={viewMode}
            onToggleViewMode={setViewMode}
            isSummary={isSummary}
            onToggleSummary={() => setIsSummary((v) => !v)}
            onOpenConfirmed={() => setConfirmedOpen(true)}
            confirmedCount={CONFIRMED_REQUIREMENTS.length}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
          />

          {isSummary ? (
            <main className="summary-main">
              <SummaryView
                sections={SECTIONS}
                questions={QUESTIONS}
                answers={answers}
                flagged={flagged}
                notes={notes}
                attemptCount={attendee.attempt_count || 1}
                onJumpToQuestion={(idx) => {
                  setCurrentIndex(idx);
                  setIsSummary(false);
                }}
                onBackToTest={() => setIsSummary(false)}
                onResetAll={handleResetAll}
              />
            </main>
          ) : (
            <div className="workspace">
              <Sidebar
                sections={SECTIONS}
                questions={QUESTIONS}
                answers={answers}
                flagged={flagged}
                currentIndex={currentIndex}
                activeSectionId={activeSectionId}
                filter={filter}
                onFilterChange={setFilter}
                onSelectQuestion={(idx) => setCurrentIndex(idx)}
                onSelectSection={handleSelectSection}
                isOpenMobile={mobileNavOpen}
                onCloseMobile={() => setMobileNavOpen(false)}
              />

              <main className="stage">
                {viewMode === 'single' ? (
                  <div className="focus-stage">
                    <QuestionCard
                      question={currentQuestion}
                      sectionTitle={activeSection.title}
                      totalQuestions={QUESTIONS.length}
                      selectedAnswer={answers[currentQuestion.id]}
                      isFlagged={Boolean(flagged[currentQuestion.id])}
                      note={notes[currentQuestion.id]}
                      onSelectAnswer={handleSelectAnswer}
                      onChangeOthersText={handleChangeOthersText}
                      onClearAnswer={handleClearAnswer}
                      onToggleFlag={handleToggleFlag}
                      onChangeNote={handleChangeNote}
                    />

                    <div className="stage-footer">
                      <div className="nav-buttons">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={currentIndex === 0}
                          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                        >
                          ← Previous
                        </button>

                        {currentIndex < QUESTIONS.length - 1 ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setCurrentIndex((i) => Math.min(QUESTIONS.length - 1, i + 1))}
                          >
                            Next Question →
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setIsSummary(true)}
                          >
                            Review & Submit →
                          </button>
                        )}
                      </div>

                      <p className="keyboard-hint">
                        Shortcuts: <kbd>1</kbd>–<kbd>6</kbd> select · <kbd>←</kbd> <kbd>→</kbd> navigate · <kbd>F</kbd> flag
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="section-stage">
                    <div className="section-banner">
                      <div>
                        <span className="section-banner-kicker">Section {activeSection.id}</span>
                        <h2 className="section-banner-title">{activeSection.title}</h2>
                      </div>
                      <span className="section-banner-count">
                        {sectionQuestions.filter((q) => Boolean(answers[q.id])).length} / {sectionQuestions.length} answered
                      </span>
                    </div>

                    <div className="section-cards-stack">
                      {sectionQuestions.map((q) => (
                        <QuestionCard
                          key={q.id}
                          question={q}
                          sectionTitle={activeSection.title}
                          totalQuestions={QUESTIONS.length}
                          selectedAnswer={answers[q.id]}
                          isFlagged={Boolean(flagged[q.id])}
                          note={notes[q.id]}
                          onSelectAnswer={handleSelectAnswer}
                          onChangeOthersText={handleChangeOthersText}
                          onClearAnswer={handleClearAnswer}
                          onToggleFlag={handleToggleFlag}
                          onChangeNote={handleChangeNote}
                        />
                      ))}
                    </div>

                    <div className="stage-footer">
                      <div className="nav-buttons">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={currentSectionIdx === 0}
                          onClick={() => handleSelectSection(SECTIONS[currentSectionIdx - 1].id)}
                        >
                          ← Previous Section
                        </button>

                        {currentSectionIdx < SECTIONS.length - 1 ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => handleSelectSection(SECTIONS[currentSectionIdx + 1].id)}
                          >
                            Next Section →
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setIsSummary(true)}
                          >
                            Review & Submit →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </main>
            </div>
          )}
        </>
      )}

      <ConfirmedModal isOpen={confirmedOpen} onClose={() => setConfirmedOpen(false)} />
    </div>
  );
}
