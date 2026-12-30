import { useCallback, useEffect, useMemo, useState } from "react";
import {
  closeJournal,
  createTrade,
  deleteTrade,
  fetchTrades,
  reopenJournalMonth,
  updateTrade,
} from "./api.js";
import CloseJournalModal from "./components/CloseJournalModal.jsx";
import ConfirmModal from "./components/ConfirmModal.jsx";
import PageLoader from "./components/PageLoader.jsx";
import PasswordGate from "./components/PasswordGate.jsx";
import ProfileView from "./components/ProfileView.jsx";
import SummaryBar from "./components/SummaryBar.jsx";
import TradeTable from "./components/TradeTable.jsx";
import WinRateCharts from "./components/WinRateCharts.jsx";
import {
  computeSummary,
  exportTradesToCsv,
  formatMonthLabel,
} from "./format.js";

const STORAGE_KEY = "trade_journal_password";

function readSavedPassword() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function savePassword(value) {
  try {
    if (value) {
      window.localStorage.setItem(STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private browsing, etc.).
  }
}

function sortTradesNewestFirst(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
}

export default function App() {
  const [password, setPassword] = useState(() => readSavedPassword());
  const [unlocked, setUnlocked] = useState(false);
  const [initializing, setInitializing] = useState(() => Boolean(readSavedPassword()));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [trades, setTrades] = useState([]);
  const [loadingTrades, setLoadingTrades] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  const [view, setView] = useState("journal");
  const [selectedArchiveMonth, setSelectedArchiveMonth] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopening, setReopening] = useState(false);

  const loadWithPassword = useCallback(async (candidatePassword, { fromGate = false } = {}) => {
    if (fromGate) {
      setAuthLoading(true);
      setAuthError("");
    } else {
      setLoadingTrades(true);
    }

    try {
      const data = await fetchTrades(candidatePassword);
      setTrades(sortTradesNewestFirst(data));
      setPassword(candidatePassword);
      savePassword(candidatePassword);
      setUnlocked(true);
      setError("");
      setAuthError("");
    } catch (err) {
      if (err.status === 401 || err.status === 503) {
        savePassword("");
        setPassword("");
        setUnlocked(false);
        setAuthError(
          err.status === 401
            ? "Incorrect password. Please try again."
            : err.message
        );
      } else if (fromGate) {
        setAuthError(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setAuthLoading(false);
      setLoadingTrades(false);
      setInitializing(false);
    }
  }, []);

  // Automatically attempt unlock if the user already entered the password once.
  useEffect(() => {
    const saved = readSavedPassword();
    if (saved) {
      loadWithPassword(saved, { fromGate: true });
    }
  }, [loadWithPassword]);

  const openTrades = useMemo(
    () => trades.filter((trade) => !trade.is_closed),
    [trades]
  );

  const closedTrades = useMemo(
    () => trades.filter((trade) => trade.is_closed),
    [trades]
  );

  const closedMonthCount = useMemo(() => {
    const months = new Set();
    for (const trade of closedTrades) {
      if (trade.date && trade.date.length >= 7) {
        months.add(trade.date.slice(0, 7));
      }
    }
    return months.size;
  }, [closedTrades]);

  const availableMonths = useMemo(() => {
    const unique = new Set();
    for (const trade of openTrades) {
      if (trade.date && trade.date.length >= 7) {
        unique.add(trade.date.slice(0, 7));
      }
    }
    return [...unique].sort((a, b) => (a < b ? 1 : -1));
  }, [openTrades]);

  // Reset filter automatically if its last open trade was deleted/moved/closed.
  useEffect(() => {
    if (monthFilter && !availableMonths.includes(monthFilter)) {
      setMonthFilter("");
    }
  }, [monthFilter, availableMonths]);

  const visibleTrades = useMemo(() => {
    if (!monthFilter) return openTrades;
    return openTrades.filter((trade) => trade.date.startsWith(monthFilter));
  }, [openTrades, monthFilter]);

  const summary = useMemo(() => computeSummary(visibleTrades), [visibleTrades]);

  const handleLock = () => {
    savePassword("");
    setPassword("");
    setUnlocked(false);
    setTrades([]);
    setMonthFilter("");
    setSelectedArchiveMonth("");
    setView("journal");
    setError("");
    setNotice("");
    setAuthError("");
  };

  const handleAuthFailure = (err) => {
    if (err.status === 401 || err.status === 503) {
      savePassword("");
      setPassword("");
      setUnlocked(false);
      setAuthError(
        err.status === 401 ? "Session locked: password is invalid." : err.message
      );
      return true;
    }
    return false;
  };

  const handleCreate = async (payload) => {
    setError("");
    setNotice("");
    try {
      const created = await createTrade(password, payload);
      setTrades((prev) => sortTradesNewestFirst([created, ...prev]));
    } catch (err) {
      if (!handleAuthFailure(err)) setError(err.message);
      throw err;
    }
  };

  const handleUpdate = async (id, payload) => {
    setError("");
    setNotice("");
    try {
      const updated = await updateTrade(password, id, payload);
      setTrades((prev) =>
        sortTradesNewestFirst(prev.map((item) => (item.id === id ? updated : item)))
      );
    } catch (err) {
      if (!handleAuthFailure(err)) setError(err.message);
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteTrade(password, deleteTarget.id);
      setTrades((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      if (!handleAuthFailure(err)) setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmCloseJournal = async () => {
    setClosing(true);
    setError("");
    setNotice("");
    try {
      const result = await closeJournal(password, monthFilter);
      const updated = await fetchTrades(password);
      setTrades(sortTradesNewestFirst(updated));
      setCloseModalOpen(false);
      setMonthFilter("");

      if (result.closed_count > 0) {
        const monthText = result.months.map(formatMonthLabel).join(", ");
        setNotice(
          `Closed ${result.closed_count} ${
            result.closed_count === 1 ? "trade" : "trades"
          } into Profile (${monthText}).`
        );
      }
    } catch (err) {
      if (!handleAuthFailure(err)) setError(err.message);
    } finally {
      setClosing(false);
    }
  };

  const handleConfirmReopen = async () => {
    if (!reopenTarget) return;
    setReopening(true);
    setError("");
    setNotice("");
    try {
      const result = await reopenJournalMonth(password, reopenTarget.yearMonth);
      const updated = await fetchTrades(password);
      setTrades(sortTradesNewestFirst(updated));
      setSelectedArchiveMonth("");
      setReopenTarget(null);
      setView("journal");
      setNotice(
        `Reopened ${result.reopened_count} ${
          result.reopened_count === 1 ? "trade" : "trades"
        } from ${reopenTarget.fullLabel}.`
      );
    } catch (err) {
      if (!handleAuthFailure(err)) setError(err.message);
    } finally {
      setReopening(false);
    }
  };

  const handleExportCsv = () => {
    exportTradesToCsv(visibleTrades, monthFilter);
  };

  const switchToJournal = () => {
    setView("journal");
    setSelectedArchiveMonth("");
    setError("");
  };

  const switchToProfile = () => {
    setView("profile");
    setSelectedArchiveMonth("");
    setError("");
    setNotice("");
  };

  if (initializing) {
    return <PageLoader />;
  }

  if (!unlocked) {
    return (
      <PasswordGate
        onSubmit={(pw) => loadWithPassword(pw, { fromGate: true })}
        error={authError}
        loading={authLoading}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="topbar-brand">
            <div className="brand-mark brand-mark-sm" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16 8h4v4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1>Solo Trades</h1>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${view === "journal" ? "nav-tab-active" : ""}`}
              onClick={switchToJournal}
            >
              Journal
            </button>
            <button
              type="button"
              className={`nav-tab ${view === "profile" ? "nav-tab-active" : ""}`}
              onClick={switchToProfile}
            >
              Profile
              {closedMonthCount > 0 && (
                <span className="nav-badge">{closedMonthCount}</span>
              )}
            </button>
          </nav>
        </div>

        <div className="topbar-controls">
          {view === "journal" && (
            <>
              <div className="filter-group">
                <label htmlFor="month-filter" className="sr-only">
                  Filter by month
                </label>
                <select
                  id="month-filter"
                  className="month-select"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                >
                  <option value="">All months</option>
                  {availableMonths.map((month) => (
                    <option key={month} value={month}>
                      {formatMonthLabel(month)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleExportCsv}
                disabled={visibleTrades.length === 0}
              >
                Export CSV
              </button>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleLock}
            title="Clear saved password"
          >
            Lock
          </button>
        </div>
      </header>

      <main className="main-content">
        {error && (
          <div className="alert alert-error alert-dismissible" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="alert-close"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}

        {notice && (
          <div className="alert alert-success alert-dismissible" role="status">
            <span>
              {notice}{" "}
              {view === "journal" && (
                <button
                  type="button"
                  className="alert-link"
                  onClick={switchToProfile}
                >
                  Open Profile
                </button>
              )}
            </span>
            <button
              type="button"
              className="alert-close alert-close-success"
              onClick={() => setNotice("")}
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        )}

        {view === "journal" ? (
          <>
            <TradeTable
              trades={visibleTrades}
              loading={loadingTrades}
              monthFilter={monthFilter}
              onCreate={handleCreate}
              onUpdate={handleUpdate}
              onRequestDelete={(trade) => setDeleteTarget(trade)}
              onFormError={setError}
            />

            <div className="close-journal-bar">
              <span className="close-journal-text">
                {monthFilter
                  ? `Finished with ${formatMonthLabel(monthFilter)}? Archive it to your Profile.`
                  : "Finished with a month? Close this journal to archive it by month in your Profile."}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCloseModalOpen(true)}
                disabled={visibleTrades.length === 0}
              >
                Close journal
              </button>
            </div>

            <SummaryBar
              summary={summary}
              monthLabel={monthFilter ? formatMonthLabel(monthFilter) : ""}
            />

            <WinRateCharts trades={openTrades} monthFilter={monthFilter} />
          </>
        ) : (
          <ProfileView
            closedTrades={closedTrades}
            selectedMonth={selectedArchiveMonth}
            onSelectMonth={setSelectedArchiveMonth}
            onRequestReopen={(monthGroup) => setReopenTarget(monthGroup)}
          />
        )}
      </main>

      <ConfirmModal
        trade={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <CloseJournalModal
        open={closeModalOpen}
        title={
          monthFilter
            ? `Close ${formatMonthLabel(monthFilter)} journal?`
            : "Close current journal?"
        }
        description={
          monthFilter
            ? `${visibleTrades.length} ${
                visibleTrades.length === 1 ? "trade" : "trades"
              } will be moved to Profile → ${formatMonthLabel(
                monthFilter
              )}. You can view or reopen it anytime.`
            : `${visibleTrades.length} open ${
                visibleTrades.length === 1 ? "trade" : "trades"
              } will be archived into Profile, grouped by month. You can view or reopen any month anytime.`
        }
        confirmLabel="Close journal"
        busy={closing}
        onCancel={() => setCloseModalOpen(false)}
        onConfirm={handleConfirmCloseJournal}
      />

      <CloseJournalModal
        open={Boolean(reopenTarget)}
        title={reopenTarget ? `Reopen ${reopenTarget.fullLabel}?` : ""}
        description={
          reopenTarget
            ? `This moves all ${reopenTarget.summary.count} ${
                reopenTarget.summary.count === 1 ? "trade" : "trades"
              } from ${reopenTarget.fullLabel} back to your active Journal so you can edit them.`
            : ""
        }
        confirmLabel="Reopen month"
        busy={reopening}
        onCancel={() => setReopenTarget(null)}
        onConfirm={handleConfirmReopen}
      />
    </div>
  );
}
