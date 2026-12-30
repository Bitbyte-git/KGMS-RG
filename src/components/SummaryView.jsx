import { useEffect, useRef, useState } from 'react';

export default function SummaryView({
  sections,
  questions,
  answers,
  flagged,
  notes,
  attemptCount,
  onJumpToQuestion,
  onBackToTest,
  onResetAll,
}) {
  const [copied, setCopied] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const resetDialogRef = useRef(null);

  useEffect(() => {
    const dialog = resetDialogRef.current;
    if (!dialog) return;
    if (confirmResetOpen && !dialog.open) {
      dialog.showModal();
    } else if (!confirmResetOpen && dialog.open) {
      dialog.close();
    }
  }, [confirmResetOpen]);

  const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
  const unansweredCount = questions.length - answeredCount;
  const pendingCount = questions.filter((q) => answers[q.id] === 'Not yet confirmed').length;
  const flaggedCount = questions.filter((q) => Boolean(flagged[q.id])).length;

  const buildMarkdownReport = () => {
    const lines = [
      '# KGMS-RG ERP Client Clarification Summary',
      `Generated: ${new Date().toLocaleString()}`,
      `Progress: ${answeredCount}/${questions.length} answered | ${pendingCount} Not yet confirmed | ${unansweredCount} Unanswered`,
      '',
    ];

    sections.forEach((sec) => {
      lines.push(`## ${sec.id}. ${sec.title}`);
      const secQuestions = questions.filter((q) => q.sectionId === sec.id);
      secQuestions.forEach((q) => {
        const ans = answers[q.id] || '_Unanswered_';
        lines.push(`- **${q.id}. ${q.prompt}**`);
        lines.push(`  - Answer: ${ans}`);
        if (notes[q.id]?.trim()) {
          lines.push(`  - Note: ${notes[q.id].trim()}`);
        }
      });
      lines.push('');
    });

    return lines.join('\n');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownReport());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadJSON = () => {
    const payload = {
      project: 'KGMS-RG ERP Clarification',
      exportedAt: new Date().toISOString(),
      attemptCount,
      summary: {
        total: questions.length,
        answered: answeredCount,
        unanswered: unansweredCount,
        notYetConfirmed: pendingCount,
      },
      responses: questions.map((q) => ({
        id: q.id,
        section: q.sectionId,
        prompt: q.prompt,
        answer: answers[q.id] || null,
        flagged: Boolean(flagged[q.id]),
        note: notes[q.id] || '',
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kgms-rg-clarification-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCSV = () => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Question ID', 'Section', 'Question', 'Selected Answer', 'Flagged', 'Note'];
    const rows = questions.map((q) => [
      q.id,
      q.sectionId,
      q.prompt,
      answers[q.id] || 'Unanswered',
      flagged[q.id] ? 'Yes' : 'No',
      notes[q.id] || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kgms-rg-clarification-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const matchesFilter = (q) => {
    const ans = answers[q.id];
    if (filterStatus === 'answered') return Boolean(ans) && ans !== 'Not yet confirmed';
    if (filterStatus === 'pending') return ans === 'Not yet confirmed';
    if (filterStatus === 'unanswered') return !ans;
    if (filterStatus === 'flagged') return Boolean(flagged[q.id]);
    return true;
  };

  return (
    <div className="summary-container">
      <div className="summary-hero">
        <div>
          <span className="summary-eyebrow">Attempt #{attemptCount} · Submission & Review</span>
          <h2 className="summary-title">Clarification Assessment Summary</h2>
          <p className="summary-subtitle">
            You can export these responses, print them, or return to any question to update your answers anytime.
          </p>
        </div>

        <div className="summary-primary-actions">
          <button type="button" className="btn btn-secondary" onClick={onBackToTest}>
            Continue Editing
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => setConfirmResetOpen(true)}
          >
            Start New Attempt (Reset)
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-answered">
          <span className="stat-value">{answeredCount}</span>
          <span className="stat-label">Answered of {questions.length}</span>
        </div>
        <div className="stat-card stat-unanswered">
          <span className="stat-value">{unansweredCount}</span>
          <span className="stat-label">Left Blank</span>
        </div>
        <div className="stat-card stat-pending">
          <span className="stat-value">{pendingCount}</span>
          <span className="stat-label">Not Yet Confirmed</span>
        </div>
        <div className="stat-card stat-flagged">
          <span className="stat-value">{flaggedCount}</span>
          <span className="stat-label">Flagged for Review</span>
        </div>
      </div>

      <div className="export-bar">
        <div className="export-actions">
          <button type="button" className="btn btn-primary" onClick={handleCopyMarkdown}>
            {copied ? '✓ Copied Markdown!' : 'Copy Markdown Summary'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleDownloadCSV}>
            Download CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleDownloadJSON}>
            Download JSON
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>

        <div className="summary-filters">
          {[
            { id: 'all', label: 'All' },
            { id: 'answered', label: 'Confirmed Choices' },
            { id: 'pending', label: 'Not Yet Confirmed' },
            { id: 'unanswered', label: 'Unanswered' },
            { id: 'flagged', label: 'Flagged' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-pill ${filterStatus === f.id ? 'active' : ''}`}
              onClick={() => setFilterStatus(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="summary-sections">
        {sections.map((sec) => {
          const secQuestions = questions
            .filter((q) => q.sectionId === sec.id)
            .filter(matchesFilter);

          if (secQuestions.length === 0) return null;

          return (
            <section key={sec.id} className="summary-section-card">
              <h3 className="summary-section-title">
                <span className="sec-id">{sec.id}</span>
                {sec.title}
              </h3>

              <div className="summary-qa-list">
                {secQuestions.map((q) => {
                  const ans = answers[q.id];
                  const isPending = ans === 'Not yet confirmed';
                  const qIndex = questions.findIndex((item) => item.id === q.id);

                  return (
                    <div key={q.id} className="summary-qa-row">
                      <div className="summary-qa-main">
                        <div className="summary-qa-q">
                          <span className="q-id-inline">{q.id}</span>
                          <span>{q.prompt}</span>
                          {flagged[q.id] && <span className="tag-flag">Flagged</span>}
                        </div>
                        <div className={`summary-qa-a ${!ans ? 'blank' : isPending ? 'tbd' : 'filled'}`}>
                          {ans || 'Not answered yet (left blank)'}
                        </div>
                        {notes[q.id]?.trim() && (
                          <div className="summary-qa-note">Note: {notes[q.id]}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-ghost btn-sm no-print"
                        onClick={() => onJumpToQuestion(qIndex)}
                      >
                        Edit
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <dialog
        ref={resetDialogRef}
        className="modal-dialog modal-dialog-sm"
        onCancel={(e) => {
          e.preventDefault();
          setConfirmResetOpen(false);
        }}
        onClick={(e) => {
          if (e.target === resetDialogRef.current) setConfirmResetOpen(false);
        }}
        aria-labelledby="reset-dialog-title"
      >
        <div className="modal-inner">
          <h2 id="reset-dialog-title">Start a fresh attempt?</h2>
          <p className="modal-subtitle">
            This will clear all 67 answers, flags, and notes so you can start a new attempt from scratch.
          </p>
          <div className="dialog-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmResetOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setConfirmResetOpen(false);
                onResetAll();
              }}
            >
              Yes, Reset All
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
