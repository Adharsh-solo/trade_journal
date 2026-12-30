import { useEffect } from "react";
import {
  formatDisplayDate,
  formatMoney,
  getProfitLossTone,
  isNoTrade,
} from "../format.js";

export default function ConfirmModal({ trade, deleting, onCancel, onConfirm }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !deleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleting, onCancel]);

  if (!trade) return null;

  const tone = getProfitLossTone(trade.profit_loss);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="modal-card">
        <h2 id="delete-modal-title">Delete this trade?</h2>
        <p className="modal-text">
          This permanently removes the trade from your journal.
        </p>

        <div className="modal-preview">
          <span>{formatDisplayDate(trade.date)}</span>
          <strong>{trade.stock}</strong>
          <span className={`tone-${isNoTrade(trade) ? "neutral" : tone} num`}>
            {isNoTrade(trade) ? "—" : formatMoney(trade.profit_loss, { signed: true })}
          </span>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={deleting}
            autoFocus
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
