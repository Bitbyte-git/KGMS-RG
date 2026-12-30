import { useRef, useState } from 'react';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuestionCard({
  question,
  sectionTitle,
  totalQuestions,
  selectedAnswer,
  isFlagged,
  note,
  onSelectAnswer,
  onChangeOthersText,
  onClearAnswer,
  onToggleFlag,
  onChangeNote,
}) {
  const [showNote, setShowNote] = useState(Boolean(note));
  const othersInputRef = useRef(null);

  const isOthersSelected =
    selectedAnswer === 'Others' || Boolean(selectedAnswer?.startsWith('Others: '));
  const othersText = selectedAnswer?.startsWith('Others: ')
    ? selectedAnswer.slice('Others: '.length)
    : '';

  return (
    <article className="question-card">
      <div className="q-card-header">
        <div className="q-meta">
          <span className="q-number-badge">{question.id}</span>
          <span className="q-section-tag">
            Section {question.sectionId} · {sectionTitle}
          </span>
        </div>

        <div className="q-card-actions">
          {selectedAnswer && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => onClearAnswer(question.id)}
            >
              Clear choice
            </button>
          )}
          <button
            type="button"
            className={`btn-flag ${isFlagged ? 'flagged' : ''}`}
            onClick={() => onToggleFlag(question.id)}
            aria-pressed={isFlagged}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill={isFlagged ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
              <line x1="4" y1="22" x2="4" y2="15" />
            </svg>
            {isFlagged ? 'Flagged' : 'Flag'}
          </button>
        </div>
      </div>

      <fieldset className="q-fieldset">
        <legend className="q-prompt">
          <span className="q-counter">Question {question.number} of {totalQuestions}</span>
          <span className="q-text">{question.prompt}</span>
        </legend>

        <div className="options-list">
          {question.options.map((option, index) => {
            const inputId = `${question.id}-opt-${index}`;
            const isOthersOption = option === 'Others';
            const isChecked = isOthersOption ? isOthersSelected : selectedAnswer === option;
            const isNotConfirmed = option === 'Not yet confirmed';

            return (
              <div key={inputId} className="option-group">
                <label
                  htmlFor={inputId}
                  className={`option-card ${isChecked ? 'selected' : ''} ${isNotConfirmed ? 'option-tbd' : ''}`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={question.id}
                    value={option}
                    checked={isChecked}
                    onChange={() => {
                      if (isOthersOption) {
                        onSelectAnswer(question.id, othersText ? `Others: ${othersText}` : 'Others');
                        setTimeout(() => othersInputRef.current?.focus(), 0);
                      } else {
                        onSelectAnswer(question.id, option);
                      }
                    }}
                    className="sr-only"
                  />
                  <span className="option-letter" aria-hidden="true">
                    {LETTERS[index]}
                  </span>
                  <span className="option-text">{option}</span>
                  <span className="option-check" aria-hidden="true">
                    {isChecked && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                </label>

                {isOthersOption && isOthersSelected && (
                  <div className="others-input-wrap">
                    <label htmlFor={`${question.id}-others-text`} className="others-label">
                      Please specify details for &ldquo;Others&rdquo;:
                    </label>
                    <input
                      ref={othersInputRef}
                      id={`${question.id}-others-text`}
                      type="text"
                      className="others-text-input"
                      placeholder="Type your custom requirement or answer here..."
                      value={othersText}
                      onChange={(e) => onChangeOthersText(question.id, e.target.value)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="q-note-area">
        {!showNote && !note ? (
          <button
            type="button"
            className="btn-link"
            onClick={() => setShowNote(true)}
          >
            + Add clarification note (optional)
          </button>
        ) : (
          <div className="note-input-wrap">
            <label htmlFor={`${question.id}-note`} className="note-label">
              Client / Discussion Note
            </label>
            <textarea
              id={`${question.id}-note`}
              className="note-textarea"
              rows={2}
              placeholder="Optional remarks, conditions, or follow-up details..."
              value={note || ''}
              onChange={(e) => onChangeNote(question.id, e.target.value)}
            />
          </div>
        )}
      </div>
    </article>
  );
}
