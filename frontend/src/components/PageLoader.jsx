import { useEffect, useState } from "react";

export default function PageLoader() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="loader-shell" role="status" aria-live="polite">
      <div className="loader-card">
        <div className="loader-mark-wrap">
          <div className="loader-ring" aria-hidden="true" />
          <div className="brand-mark loader-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16 8h4v4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
        <h2 className="loader-title">Solo Trades</h2>
        <p className="loader-text">
          {slow ? "Waking up the server…" : "Loading your journal…"}
        </p>
        <div className="loader-bar" aria-hidden="true">
          <span className="loader-bar-fill" />
        </div>
      </div>
    </div>
  );
}
