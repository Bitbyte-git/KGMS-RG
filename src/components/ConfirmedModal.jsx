import { useEffect, useRef, useState } from 'react';
import { CONFIRMED_REQUIREMENTS } from '../data/questions';

export default function ConfirmedModal({ isOpen, onClose }) {
  const dialogRef = useRef(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleBackdropClick = (e) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const filtered = CONFIRMED_REQUIREMENTS.filter(
    (item) =>
      item.area.toLowerCase().includes(search.toLowerCase()) ||
      item.requirement.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      aria-labelledby="confirmed-modal-title"
    >
      <div className="modal-inner">
        <div className="modal-header">
          <div>
            <h2 id="confirmed-modal-title">Confirmed Client Requirements</h2>
            <p className="modal-subtitle">
              These {CONFIRMED_REQUIREMENTS.length} baseline requirements are already confirmed for KGMS-RG.
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="modal-search">
          <input
            type="search"
            className="search-input"
            placeholder="Filter confirmed requirements (e.g. GST, AMC, stock, serial)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="modal-body">
          <table className="req-table">
            <thead>
              <tr>
                <th>Area</th>
                <th>Confirmed Requirement</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.area}>
                  <td className="req-area">{item.area}</td>
                  <td>{item.requirement}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={2} className="empty-table">No matching requirements found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
