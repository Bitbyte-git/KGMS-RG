import { useState } from 'react';

export default function EntryGate({ totalQuestions, onEnter, theme, onToggleTheme, onOpenConfirmed, confirmedCount }) {
  const [phoneNo, setPhoneNo] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [lookupState, setLookupState] = useState(null); // null | { found: true, attendee, answeredCount } | { found: false }
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLookupPhone = async (rawPhone) => {
    const cleaned = (rawPhone ?? phoneNo).trim().replace(/\s+/g, '');
    if (cleaned.length < 5) {
      setLookupState(null);
      return;
    }

    setChecking(true);
    setError('');
    try {
      const res = await fetch(`/api/attendees/${encodeURIComponent(cleaned)}`);
      if (res.ok) {
        const data = await res.json();
        setLookupState({
          found: true,
          attendee: data.attendee,
          answeredCount: data.answeredCount,
        });
        setName(data.attendee.name);
        setDesignation(data.attendee.designation);
      } else if (res.status === 404) {
        setLookupState({ found: false });
      }
    } catch {
      // Ignore lookup network error until submit
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedPhone = phoneNo.trim().replace(/\s+/g, '');
    if (cleanedPhone.length < 5) {
      setError('Please enter a valid Phone Number (minimum 5 characters).');
      return;
    }
    if (!lookupState?.found) {
      if (!name.trim()) {
        setError('Please enter the attendee name.');
        return;
      }
      if (!designation.trim()) {
        setError('Please enter the designation.');
        return;
      }
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/attendees/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNo: cleanedPhone,
          name: name.trim(),
          designation: designation.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not start session. Please try again.');
        return;
      }
      onEnter(data);
    } catch {
      setError('Unable to reach the database server. Please ensure the backend server is running.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="entry-shell">
      <div className="entry-topbar">
        <div className="brand-title-row">
          <span className="brand-logo" aria-hidden="true">KG</span>
          <div>
            <h1 className="brand-title">KGMS-RG Clarification</h1>
            <div className="brand-badges">
              <span className="badge-pill">Honda</span>
              <span className="badge-pill">Ivolos</span>
              <span className="badge-pill">Solar</span>
              <span className="badge-pill">Cummins</span>
            </div>
          </div>
        </div>

        <div className="entry-topbar-actions">
          <button type="button" className="btn btn-secondary" onClick={onOpenConfirmed}>
            Confirmed ({confirmedCount})
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </div>

      <main className="entry-main">
        <section className="entry-card" aria-labelledby="entry-heading">
          <div className="entry-header">
            <span className="summary-eyebrow">Attendee Sign-In · {totalQuestions} Questions</span>
            <h2 id="entry-heading" className="entry-title">Enter Attendee Details</h2>
            <p className="entry-subtitle">
              Your <strong>Phone Number</strong> is used as your unique ID. New attendees can register below, and returning attendees can enter their Phone Number to continue or modify saved answers.
            </p>
          </div>

          <form className="entry-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="entry-phone" className="form-label">
                Phone Number <span className="required-star">*</span>
                <span className="label-hint">(Primary Key)</span>
              </label>
              <div className="phone-input-row">
                <input
                  id="entry-phone"
                  type="tel"
                  className="form-input"
                  placeholder="e.g. 9876543210"
                  value={phoneNo}
                  onChange={(e) => {
                    setPhoneNo(e.target.value);
                    if (lookupState) setLookupState(null);
                  }}
                  onBlur={() => handleLookupPhone(phoneNo)}
                  autoComplete="tel"
                  required
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleLookupPhone(phoneNo)}
                  disabled={checking || phoneNo.trim().length < 5}
                >
                  {checking ? 'Checking...' : 'Check ID'}
                </button>
              </div>
            </div>

            {lookupState?.found && (
              <div className="lookup-banner found" role="status">
                <strong>Welcome back, {lookupState.attendee.name}!</strong>
                <span>
                  Found saved session ({lookupState.answeredCount} / {totalQuestions} answered · Attempt #{lookupState.attendee.attempt_count}). You can continue or update any answer.
                </span>
              </div>
            )}

            {lookupState && !lookupState.found && (
              <div className="lookup-banner new" role="status">
                <strong>New attendee</strong>
                <span>Please enter your Name and Designation to begin.</span>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="entry-name" className="form-label">
                Attendee Name <span className="required-star">*</span>
              </label>
              <input
                id="entry-name"
                type="text"
                className="form-input"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="entry-designation" className="form-label">
                Designation <span className="required-star">*</span>
              </label>
              <input
                id="entry-designation"
                type="text"
                className="form-input"
                placeholder="e.g. Managing Director, Operations Head, Manager"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                autoComplete="organization-title"
                required
              />
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg entry-submit"
              disabled={submitting}
            >
              {submitting
                ? 'Loading Session...'
                : lookupState?.found
                  ? 'Continue Assessment →'
                  : 'Start Assessment →'}
            </button>
          </form>

          <div className="entry-features">
            <span>✓ No time limit</span>
            <span>✓ Unlimited attempts</span>
            <span>✓ Auto-saved to database per question</span>
            <span>✓ Modify answers anytime</span>
          </div>
        </section>
      </main>
    </div>
  );
}
