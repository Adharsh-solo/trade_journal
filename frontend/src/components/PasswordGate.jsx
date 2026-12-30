import { useState } from "react";

export default function PasswordGate({ onSubmit, error, loading }) {
  const [value, setValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!value.trim() && !value) return;
    onSubmit(value);
  };

  return (
    <div className="gate-shell">
      <div className="gate-card">
        <div className="gate-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16 8h4v4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <h1>Solo Trades</h1>
            <p className="gate-subtitle">Enter your journal password to continue.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="gate-form">
          <label htmlFor="journal-password" className="field-label">
            Password
          </label>
          <div className="password-input-wrap">
            <input
              id="journal-password"
              type={showPassword ? "text" : "password"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              autoFocus
              disabled={loading}
              required
            />
            <button
              type="button"
              className="btn-text-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={loading || !value}>
            {loading ? "Checking…" : "Unlock journal"}
          </button>
        </form>
      </div>
    </div>
  );
}
