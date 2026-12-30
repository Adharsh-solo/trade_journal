import { useRef, useState } from "react";
import {
  formatDisplayDate,
  formatMoney,
  getProfitLossTone,
  isNoTrade,
  isNoTradeLabel,
  todayIsoDate,
  validateTradeForm,
} from "../format.js";

function emptyDraft(date = todayIsoDate()) {
  return {
    date,
    stock: "",
    entry_price: "",
    exit_price: "",
    profit_loss: "",
  };
}

export default function TradeTable({
  trades,
  loading = false,
  monthFilter = "",
  readOnly = false,
  onCreate,
  onUpdate,
  onRequestDelete,
  onFormError,
}) {
  const [newRow, setNewRow] = useState(() => emptyDraft());
  const [newErrors, setNewErrors] = useState({});
  const [savingNew, setSavingNew] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const newStockRef = useRef(null);
  const columnCount = readOnly ? 5 : 6;

  const handleNewChange = (field, value) => {
    setNewRow((prev) => ({ ...prev, [field]: value }));
    if (newErrors[field]) {
      setNewErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleCreateSubmit = async () => {
    if (savingNew || readOnly) return;
    const { valid, errors, payload } = validateTradeForm(newRow);
    if (!valid) {
      setNewErrors(errors);
      onFormError?.(Object.values(errors).join(" • "));
      return;
    }

    setSavingNew(true);
    setNewErrors({});
    try {
      await onCreate(payload);
      // Keep the last-used date so entering multiple trades on the same day is fast.
      setNewRow(emptyDraft(payload.date));
      requestAnimationFrame(() => newStockRef.current?.focus());
    } catch (err) {
      if (err.fieldErrors) setNewErrors(err.fieldErrors);
    } finally {
      setSavingNew(false);
    }
  };

  const handleNewKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleCreateSubmit();
    }
  };

  const startEdit = (trade) => {
    setEditingId(trade.id);
    setEditRow({
      date: trade.date,
      stock: trade.stock,
      entry_price: trade.entry_price === null ? "" : String(trade.entry_price),
      exit_price: trade.exit_price === null ? "" : String(trade.exit_price),
      profit_loss: trade.profit_loss === null ? "" : String(trade.profit_loss),
    });
    setEditErrors({});
    onFormError?.("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRow(null);
    setEditErrors({});
  };

  const handleEditChange = (field, value) => {
    setEditRow((prev) => ({ ...prev, [field]: value }));
    if (editErrors[field]) {
      setEditErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSaveEdit = async () => {
    if (savingEdit || editingId === null) return;
    const { valid, errors, payload } = validateTradeForm(editRow);
    if (!valid) {
      setEditErrors(errors);
      onFormError?.(Object.values(errors).join(" • "));
      return;
    }

    setSavingEdit(true);
    setEditErrors({});
    try {
      await onUpdate(editingId, payload);
      cancelEdit();
    } catch (err) {
      if (err.fieldErrors) setEditErrors(err.fieldErrors);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleEditKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSaveEdit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
    }
  };

  return (
    <div className="sheet-card">
      <div className="table-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="col-date">Date</th>
              <th className="col-stock">Stock</th>
              <th className="col-num">Entry price</th>
              <th className="col-num">Exit price</th>
              <th className="col-num">Profit/Loss</th>
              {!readOnly && <th className="col-actions">Actions</th>}
            </tr>
          </thead>

          <tbody>
            {loading && trades.length === 0 && (
              <tr className="state-row">
                <td colSpan={columnCount}>Loading trades…</td>
              </tr>
            )}

            {!loading && trades.length === 0 && (
              <tr className="state-row">
                <td colSpan={columnCount}>
                  {readOnly
                    ? "No closed trades in this month."
                    : monthFilter
                    ? "No open trades for this month."
                    : "No open trades yet. Add your first trade in the row below and press Enter."}
                </td>
              </tr>
            )}

            {/* Existing added rows come first */}
            {trades.map((trade) => {
              const isEditing = !readOnly && editingId === trade.id;
              if (isEditing) {
                return (
                  <tr key={trade.id} className="editing-row">
                    <td data-label="Date" className="cell-span-full">
                      <input
                        type="date"
                        className={`cell-input ${editErrors.date ? "input-invalid" : ""}`}
                        value={editRow.date}
                        onChange={(e) => handleEditChange("date", e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        aria-label="Edit date"
                        disabled={savingEdit}
                      />
                    </td>
                    <td data-label="Stock" className="cell-span-full">
                      <input
                        type="text"
                        className={`cell-input ${editErrors.stock ? "input-invalid" : ""}`}
                        maxLength={32}
                        value={editRow.stock}
                        onChange={(e) => handleEditChange("stock", e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        aria-label="Edit stock"
                        disabled={savingEdit}
                        autoFocus
                      />
                    </td>
                    <td data-label="Entry price">
                      <input
                        type="text"
                        inputMode="decimal"
                        className={`cell-input num ${editErrors.entry_price ? "input-invalid" : ""}`}
                        value={editRow.entry_price}
                        onChange={(e) => handleEditChange("entry_price", e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        aria-label="Edit entry price"
                        disabled={savingEdit}
                      />
                    </td>
                    <td data-label="Exit price">
                      <input
                        type="text"
                        inputMode="decimal"
                        className={`cell-input num ${editErrors.exit_price ? "input-invalid" : ""}`}
                        value={editRow.exit_price}
                        onChange={(e) => handleEditChange("exit_price", e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        aria-label="Edit exit price"
                        disabled={savingEdit}
                      />
                    </td>
                    <td data-label="Profit/Loss" className="cell-span-full">
                      <input
                        type="text"
                        className={`cell-input num ${editErrors.profit_loss ? "input-invalid" : ""}`}
                        value={editRow.profit_loss}
                        onChange={(e) => handleEditChange("profit_loss", e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        aria-label="Edit profit or loss"
                        disabled={savingEdit}
                      />
                    </td>
                    <td className="col-actions cell-span-full">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={handleSaveEdit}
                          disabled={savingEdit}
                        >
                          {savingEdit ? "Saving…" : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={cancelEdit}
                          disabled={savingEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }

              const noTradeRow = isNoTrade(trade);
              const tone = getProfitLossTone(trade.profit_loss);
              return (
                <tr key={trade.id} className={`data-row ${noTradeRow ? "data-row-muted" : ""}`}>
                  <td data-label="Date" className="col-date num">
                    {formatDisplayDate(trade.date)}
                  </td>
                  <td data-label="Stock" className="col-stock">
                    {noTradeRow ? (
                      <span className="no-trade-pill">{trade.stock}</span>
                    ) : (
                      <span className="stock-symbol">{trade.stock}</span>
                    )}
                  </td>
                  <td data-label="Entry price" className="col-num num">
                    {formatMoney(trade.entry_price)}
                  </td>
                  <td data-label="Exit price" className="col-num num">
                    {formatMoney(trade.exit_price)}
                  </td>
                  <td data-label="Profit/Loss" className="col-num num cell-span-full">
                    {noTradeRow ? (
                      <span className="tone-neutral">—</span>
                    ) : (
                      <span className={`pl-badge pl-${tone}`}>
                        {formatMoney(trade.profit_loss, { signed: true })}
                      </span>
                    )}
                  </td>
                  {!readOnly && (
                    <td className="col-actions cell-span-full">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-row"
                          onClick={() => startEdit(trade)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-row btn-row-danger"
                          onClick={() => onRequestDelete(trade)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}

            {/* Next-entry input row sits below added rows */}
            {!readOnly && (
              <tr className="entry-row">
                <td data-label="Date" className="cell-span-full">
                  <input
                    type="date"
                    className={`cell-input ${newErrors.date ? "input-invalid" : ""}`}
                    value={newRow.date}
                    onChange={(e) => handleNewChange("date", e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    aria-label="New trade date"
                    disabled={savingNew}
                  />
                </td>
                <td data-label="Stock" className="cell-span-full">
                  <input
                    ref={newStockRef}
                    type="text"
                    className={`cell-input ${newErrors.stock ? "input-invalid" : ""}`}
                    placeholder="AAPL or No Trade"
                    maxLength={32}
                    value={newRow.stock}
                    onChange={(e) => handleNewChange("stock", e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    aria-label="New trade stock"
                    disabled={savingNew}
                  />
                </td>
                <td data-label="Entry price">
                  <input
                    type="text"
                    inputMode="decimal"
                    className={`cell-input num ${newErrors.entry_price ? "input-invalid" : ""}`}
                    placeholder={isNoTradeLabel(newRow.stock) ? "—" : "0.00"}
                    value={newRow.entry_price}
                    onChange={(e) => handleNewChange("entry_price", e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    aria-label="New trade entry price"
                    disabled={savingNew}
                  />
                </td>
                <td data-label="Exit price">
                  <input
                    type="text"
                    inputMode="decimal"
                    className={`cell-input num ${newErrors.exit_price ? "input-invalid" : ""}`}
                    placeholder={isNoTradeLabel(newRow.stock) ? "—" : "0.00"}
                    value={newRow.exit_price}
                    onChange={(e) => handleNewChange("exit_price", e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    aria-label="New trade exit price"
                    disabled={savingNew}
                  />
                </td>
                <td data-label="Profit/Loss" className="cell-span-full">
                  <input
                    type="text"
                    className={`cell-input num ${newErrors.profit_loss ? "input-invalid" : ""}`}
                    placeholder={isNoTradeLabel(newRow.stock) ? "—" : "-25.00 or 120.50"}
                    value={newRow.profit_loss}
                    onChange={(e) => handleNewChange("profit_loss", e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    aria-label="New trade profit or loss"
                    disabled={savingNew}
                  />
                </td>
                <td className="col-actions cell-span-full">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-add"
                    onClick={handleCreateSubmit}
                    disabled={savingNew}
                  >
                    {savingNew ? "Saving…" : "Add"}
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <div className="sheet-hint">
          Type all five values in the bottom row and press <kbd>Enter</kbd> to save.
          For days without a trade, enter <strong>No Trade</strong> in Stock and leave
          the prices blank.
        </div>
      )}
    </div>
  );
}
