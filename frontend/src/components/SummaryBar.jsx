import { formatCents } from "../format.js";

export default function SummaryBar({ summary, monthLabel }) {
  const { count, wins, totalCents, profitCents, lossCents, winRate } = summary;
  const totalTone =
    totalCents > 0n ? "profit" : totalCents < 0n ? "loss" : "neutral";
  const winRateDisplay = winRate === null ? "—" : `${winRate.toFixed(1)}%`;

  return (
    <section className="summary-section" aria-label="Trade summary">
      <div className="summary-header">
        <span className="summary-caption">
          Summary{monthLabel ? ` · ${monthLabel}` : ""}
        </span>
        <span className="summary-count">
          {count} {count === 1 ? "trade" : "trades"}
        </span>
      </div>

      <div className="summary-grid">
        <div className={`summary-card summary-card-${totalTone}`}>
          <span className="summary-label">Total P/L</span>
          <strong className={`summary-value tone-${totalTone}`}>
            {formatCents(totalCents, { signed: true })}
          </strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Total profit</span>
          <strong className="summary-value tone-profit">
            {formatCents(profitCents, { signed: profitCents > 0n })}
          </strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Total loss</span>
          <strong className="summary-value tone-loss">
            {formatCents(lossCents)}
          </strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Win rate</span>
          <strong className="summary-value">{winRateDisplay}</strong>
          <span className="summary-meta">
            {count > 0 ? `${wins} of ${count} winning` : "No trades yet"}
          </span>
        </div>
      </div>
    </section>
  );
}
