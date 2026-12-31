import { useMemo } from "react";
import {
  computeSummary,
  exportTradesToCsv,
  formatCents,
  formatMonthLabel,
} from "../format.js";
import SummaryBar from "./SummaryBar.jsx";
import TradeTable from "./TradeTable.jsx";
import WinRateCharts from "./WinRateCharts.jsx";

function formatMonthOnly(yearMonth) {
  const [y, m] = yearMonth.split("-").map(Number);
  if (!y || !m) return yearMonth;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
}

export default function ProfileView({
  closedTrades,
  selectedMonth,
  onSelectMonth,
  onRequestReopen,
}) {
  // Group closed trades by year (newest year first) and month (January → December).
  const yearGroups = useMemo(() => {
    const byMonth = new Map();
    for (const trade of closedTrades) {
      const ym = trade.date.slice(0, 7);
      if (!byMonth.has(ym)) byMonth.set(ym, []);
      byMonth.get(ym).push(trade);
    }

    const byYear = new Map();
    for (const [ym, items] of byMonth.entries()) {
      const year = ym.slice(0, 4);
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push({
        yearMonth: ym,
        label: formatMonthOnly(ym),
        fullLabel: formatMonthLabel(ym),
        trades: items,
        summary: computeSummary(items),
      });
    }

    return [...byYear.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([year, months]) => ({
        year,
        // Calendar order inside each year: January, February, ..., December.
        months: months.sort((a, b) => (a.yearMonth < b.yearMonth ? -1 : 1)),
      }));
  }, [closedTrades]);

  const totalMonths = useMemo(
    () => yearGroups.reduce((acc, group) => acc + group.months.length, 0),
    [yearGroups]
  );

  const activeMonthGroup = useMemo(() => {
    if (!selectedMonth) return null;
    for (const group of yearGroups) {
      const found = group.months.find((m) => m.yearMonth === selectedMonth);
      if (found) return found;
    }
    return null;
  }, [yearGroups, selectedMonth]);

  if (activeMonthGroup) {
    return (
      <div className="profile-detail">
        <div className="archive-header">
          <button
            type="button"
            className="btn btn-ghost btn-sm back-btn"
            onClick={() => onSelectMonth("")}
          >
            ← Back to Profile
          </button>

          <div className="archive-header-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                exportTradesToCsv(
                  activeMonthGroup.trades,
                  activeMonthGroup.yearMonth
                )
              }
            >
              Export CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onRequestReopen(activeMonthGroup)}
            >
              Reopen month
            </button>
          </div>
        </div>

        <div className="archive-title-row">
          <h2>{activeMonthGroup.fullLabel}</h2>
          <span className="status-pill">Closed</span>
        </div>

        <TradeTable trades={activeMonthGroup.trades} readOnly />

        <SummaryBar
          summary={activeMonthGroup.summary}
          monthLabel={activeMonthGroup.fullLabel}
        />

        <WinRateCharts
          trades={activeMonthGroup.trades}
          monthFilter={activeMonthGroup.yearMonth}
        />
      </div>
    );
  }

  return (
    <div className="profile-view">
      <div className="profile-picture-wrap">
        <img
          src="/solo_trade.jpeg"
          alt="Solo Trades"
          className="profile-picture"
        />
      </div>

      <section className="profile-hero">
        <div className="profile-hero-lead">
          <div className="profile-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="4" rx="1" />
              <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
              <path d="M10 12h4" strokeLinecap="round" />
            </svg>
          </div>
          <h2 className="profile-hero-title">Closed Journals</h2>
        </div>
        <div className="profile-hero-stats">
          <div>
            <span className="profile-stat-label">Closed months</span>
            <strong className="profile-stat-value num">{totalMonths}</strong>
          </div>
        </div>
      </section>

      {yearGroups.length === 0 ? (
        <div className="profile-empty">
          <h3>No closed journals yet</h3>
          <p>
            When you finish trading for a month, click <strong>Close journal</strong>{" "}
            below the table on the Journal tab.
          </p>
        </div>
      ) : (
        yearGroups.map((group) => (
          <section key={group.year} className="year-group">
            <div className="year-group-header">
              <div className="year-group-title">
                <span className="year-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" />
                  </svg>
                </span>
                <h3 className="year-heading">{group.year}</h3>
              </div>
              <span className="year-count-pill">
                {group.months.length}{" "}
                {group.months.length === 1 ? "month" : "months"}
              </span>
            </div>

            <div className="month-list">
              {group.months.map((month) => {
                const tone =
                  month.summary.totalCents > 0n
                    ? "profit"
                    : month.summary.totalCents < 0n
                    ? "loss"
                    : "neutral";
                const winRate =
                  month.summary.winRate === null
                    ? "—"
                    : `${month.summary.winRate.toFixed(1)}%`;

                return (
                  <button
                    key={month.yearMonth}
                    type="button"
                    className="month-card"
                    onClick={() => onSelectMonth(month.yearMonth)}
                  >
                    <div className="month-card-main">
                      <span className="month-card-name">{month.label}</span>
                      <span className="month-card-meta">
                        {month.summary.count}{" "}
                        {month.summary.count === 1 ? "trade" : "trades"} · Win rate{" "}
                        {winRate}
                      </span>
                    </div>
                    <div className="month-card-right">
                      <span className={`pl-badge pl-${tone} num`}>
                        {formatCents(month.summary.totalCents, { signed: true })}
                      </span>
                      <span className="month-card-arrow" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
