import { useEffect, useState } from "react";

const WORD_ONE = "Solo";
const WORD_TWO = "Trader";

export default function IntroSplash({ onFinish }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const exitDelay = prefersReduced ? 450 : 1850;
    const finishDelay = prefersReduced ? 550 : 2200;

    const exitTimer = window.setTimeout(() => setExiting(true), exitDelay);
    const finishTimer = window.setTimeout(() => onFinish(), finishDelay);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onFinish(), 180);
  };

  return (
    <div
      className={`intro-shell ${exiting ? "intro-shell-exit" : ""}`}
      onClick={handleSkip}
      role="status"
      aria-label="Solo Trader"
    >
      <div className="intro-stage">
        <div className="intro-wordmark" aria-hidden="true">
          <span className="intro-word intro-word-solo">
            {WORD_ONE.split("").map((char, idx) => (
              <span
                key={`s-${idx}`}
                className="intro-letter"
                style={{ "--i": idx }}
              >
                {char}
              </span>
            ))}
          </span>
          <span className="intro-space">&nbsp;</span>
          <span className="intro-word intro-word-trader">
            {WORD_TWO.split("").map((char, idx) => (
              <span
                key={`t-${idx}`}
                className="intro-letter"
                style={{ "--i": WORD_ONE.length + 1 + idx }}
              >
                {char}
              </span>
            ))}
          </span>
        </div>

        <div className="intro-underline" aria-hidden="true">
          <span className="intro-underline-fill" />
        </div>
      </div>
    </div>
  );
}
