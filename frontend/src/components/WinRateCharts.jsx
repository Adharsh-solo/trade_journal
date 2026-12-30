import { useEffect, useMemo, useState } from "react";
import { decimalToCents, formatMonthLabel, isNoTrade, todayIsoDate } from "../format.js";

function toIsoDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getCurrentMonthInfo() {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return { yearMonth: ym, label: formatMonthLabel(ym) };
}

/**
 * Split a YYYY-MM month into Monday–Sunday weeks clipped to the month's boundaries.
 */
function getWeeksInMonth(yearMonth) {
  const [year, monthNum] = yearMonth.split("-").map(Number);
  const monthIndex = monthNum - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthShort = new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString(
    "en-US",
    { month: "short", timeZone: "UTC" }
  );

  const weeks = [];
  let startDay = 1;
  let weekNumber = 1;

  while (startDay <= daysInMonth) {
    const startDate = new Date(year, monthIndex, startDay);
    const dayOfWeek = startDate.getDay(); // 0 = Sun, 1 = Mon, ...
    const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
    const endDay = Math.min(startDay + daysUntilSunday, daysInMonth);

    weeks.push({
      id: `${yearMonth}-w${weekNumber}`,
      shortLabel: `W${weekNumber}`,
      label: `Week ${weekNumber}`,
      rangeLabel:
        startDay === endDay
          ? `${monthShort} ${startDay}`
          : `${monthShort} ${startDay} – ${monthShort} ${endDay}`,
      startIso: toIsoDate(year, monthIndex, startDay),
      endIso: toIsoDate(year, monthIndex, endDay),
    });

    startDay = endDay + 1;
    weekNumber += 1;
  }

  return weeks;
}

function computeOutcomeCounts(trades) {
  let wins = 0;
  let losses = 0;
  let breakeven = 0;

  for (const trade of trades) {
    if (isNoTrade(trade)) continue;
    const cents = decimalToCents(trade.profit_loss);
    if (cents > 0n) wins += 1;
    else if (cents < 0n) losses += 1;
    else breakeven += 1;
  }

  const total = wins + losses + breakeven;
  const winRate = total > 0 ? (wins / total) * 100 : null;
  return { wins, losses, breakeven, total, winRate };
}

function DonutChart({ title, subtitle, stats, headerExtra = null }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      window.cancelAnimationFrame(outer);
      if (inner) window.cancelAnimationFrame(inner);
    };
  }, []);

  const { wins, losses, breakeven, total, winRate } = stats;
  const size = 136;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = [];
  if (total > 0) {
    let offset = 0;
    const parts = [
      { key: "wins", count: wins, color: "#10b981" },
      { key: "losses", count: losses, color: "#ef4444" },
      { key: "breakeven", count: breakeven, color: "#64748b" },
    ];
    for (const part of parts) {
      if (part.count === 0) continue;
      const dash = (part.count / total) * circumference;
      segments.push({
        ...part,
        dash,
        offset,
      });
      offset += dash;
    }
  }

  return (
    <div className="chart-card">
      <div className="chart-card-head">
        <h3>{title}</h3>
        <span className="chart-subtitle">{subtitle}</span>
      </div>

      {headerExtra}

      <div className="chart-body">
        <div
          className="donut-wrap"
          role="img"
          aria-label={`${title}: ${
            winRate === null ? "No trades" : `${winRate.toFixed(1)}%`
          }`}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="donut-svg"
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#222d3d"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${entered ? seg.dash : 0} ${circumference}`}
                strokeDashoffset={entered ? -seg.offset : 0}
                strokeLinecap="butt"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                className="donut-segment"
              />
            ))}
          </svg>
          <div className={`donut-center ${entered ? "donut-center-in" : ""}`}>
            <strong className="donut-value num">
              {winRate === null ? "—" : `${winRate.toFixed(1)}%`}
            </strong>
            <span className="donut-meta">
              {total > 0 ? `${wins} of ${total}` : "No trades"}
            </span>
          </div>
        </div>

        <ul className="chart-legend">
          <li>
            <span className="legend-dot legend-win" aria-hidden="true" />
            <span className="legend-label">Wins</span>
            <strong className="legend-count num">{wins}</strong>
          </li>
          <li>
            <span className="legend-dot legend-loss" aria-hidden="true" />
            <span className="legend-label">Losses</span>
            <strong className="legend-count num">{losses}</strong>
          </li>
          {breakeven > 0 && (
            <li>
              <span className="legend-dot legend-even" aria-hidden="true" />
              <span className="legend-label">Breakeven</span>
              <strong className="legend-count num">{breakeven}</strong>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

export default function WinRateCharts({ trades, monthFilter = "" }) {
  const monthInfo = useMemo(() => {
    if (monthFilter) {
      return { yearMonth: monthFilter, label: formatMonthLabel(monthFilter) };
    }
    return getCurrentMonthInfo();
  }, [monthFilter]);

  const monthWeeks = useMemo(
    () => getWeeksInMonth(monthInfo.yearMonth),
    [monthInfo.yearMonth]
  );

  const weekStatsList = useMemo(
    () =>
      monthWeeks.map((week) => {
        const filtered = trades.filter(
          (t) => t.date && t.date >= week.startIso && t.date <= week.endIso
        );
        return {
          ...week,
          stats: computeOutcomeCounts(filtered),
        };
      }),
    [monthWeeks, trades]
  );

  const defaultWeekId = useMemo(() => {
    const today = todayIsoDate();
    const current = weekStatsList.find(
      (w) => today >= w.startIso && today <= w.endIso
    );
    if (current) return current.id;

    // Otherwise pick the latest week that has trades, or Week 1.
    for (let i = weekStatsList.length - 1; i >= 0; i -= 1) {
      if (weekStatsList[i].stats.total > 0) return weekStatsList[i].id;
    }
    return weekStatsList[0]?.id || "";
  }, [weekStatsList]);

  const [selectedWeekId, setSelectedWeekId] = useState(defaultWeekId);

  // Reset selected week only when the active month changes.
  useEffect(() => {
    setSelectedWeekId(defaultWeekId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthInfo.yearMonth]);

  const activeWeek =
    weekStatsList.find((w) => w.id === selectedWeekId) || weekStatsList[0];

  const monthStats = useMemo(() => {
    const filtered = trades.filter(
      (t) => t.date && t.date.startsWith(monthInfo.yearMonth)
    );
    return computeOutcomeCounts(filtered);
  }, [trades, monthInfo.yearMonth]);

  return (
    <section className="charts-grid" aria-label="Win rate charts">
      <DonutChart
        title="Month win rate"
        subtitle={monthInfo.label}
        stats={monthStats}
      />
      <DonutChart
        title="Week win rate"
        subtitle={activeWeek ? `${activeWeek.label} · ${activeWeek.rangeLabel}` : ""}
        stats={activeWeek ? activeWeek.stats : computeOutcomeCounts([])}
        headerExtra={
          <div className="week-pills" role="tablist" aria-label="Select week">
            {weekStatsList.map((week) => {
              const isSelected = activeWeek && week.id === activeWeek.id;
              const hasTrades = week.stats.total > 0;
              return (
                <button
                  key={week.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  title={`${week.label}: ${week.rangeLabel} (${week.stats.total} ${
                    week.stats.total === 1 ? "trade" : "trades"
                  })`}
                  className={`week-pill ${isSelected ? "week-pill-active" : ""} ${
                    hasTrades ? "week-pill-has-data" : ""
                  }`}
                  onClick={() => setSelectedWeekId(week.id)}
                >
                  {week.shortLabel}
                </button>
              );
            })}
          </div>
        }
      />
    </section>
  );
}
