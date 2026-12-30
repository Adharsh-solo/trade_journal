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
          <img
            src="/solo_trade.jpeg"
            alt="Solo Trades"
            className="brand-logo loader-brand-logo"
          />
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
