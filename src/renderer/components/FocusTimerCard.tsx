import { useEffect, useState } from 'react';
import { useBrowserPrefs } from '../features/settings/browserPrefs';

function formatClock(now: Date, use24h: boolean): string {
  return now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24h,
  });
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function StartSpecialWidgets({ notify }: { notify: (message: string) => void }) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  const [now, setNow] = useState(() => new Date());
  const [secondsLeft, setSecondsLeft] = useState(prefs.focusMinutes * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) {
      setSecondsLeft(prefs.focusMinutes * 60);
    }
  }, [prefs.focusMinutes]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setRunning(false);
          notify('Focus session complete');
          return prefs.focusMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, prefs.focusMinutes, notify]);

  if (
    !prefs.showStartClock &&
    !prefs.showStartFocus &&
    !prefs.showStartScratchpad &&
    !prefs.ntShowSnippets
  ) {
    return null;
  }

  const copySnippet = async (title: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      notify(`Copied "${title}"`);
    } catch {
      notify('Could not access clipboard');
    }
  };

  return (
    <section className="start-special-grid" aria-label="Workspace widgets">
      {prefs.showStartClock && (
        <div className={`special-widget-card clock-style-${prefs.ntClockStyle}`}>
          <span className="special-widget-label">Local time</span>
          <div className={`special-clock-time clock-${prefs.ntClockStyle}`}>{formatClock(now, prefs.clock24h)}</div>
          <div className="special-widget-sub">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </div>
          <input
            className="special-goal-input"
            aria-label="Daily focus goal"
            placeholder="Set today's main focus..."
            value={prefs.dailyFocus}
            onChange={e => updatePrefs({ dailyFocus: e.target.value })}
          />
        </div>
      )}

      {prefs.showStartFocus && (
        <div className="special-widget-card">
          <div className="special-widget-head">
            <span className="special-widget-label">Focus timer</span>
            <select
              aria-label="Focus duration"
              value={prefs.focusMinutes}
              disabled={running}
              onChange={e => updatePrefs({ focusMinutes: Number(e.target.value) })}
            >
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
              <option value={25}>25 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
            </select>
          </div>
          <div className="special-clock-time">{formatTimer(secondsLeft)}</div>
          <div className="special-timer-actions">
            <button
              type="button"
              className={running ? '' : 'primary'}
              onClick={() => setRunning(v => !v)}
            >
              {running ? 'Pause' : 'Start focus'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(prefs.focusMinutes * 60);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {prefs.showStartScratchpad && (
        <div className="special-widget-card special-scratchpad-card">
          <span className="special-widget-label">Quick scratchpad</span>
          <textarea
            aria-label="Start page scratchpad"
            placeholder="Jot down links, ideas, or commands..."
            value={prefs.startScratchpad}
            onChange={e => updatePrefs({ startScratchpad: e.target.value })}
          />
        </div>
      )}

      {prefs.ntShowSnippets && (
        <div className="special-widget-card special-snippets-card">
          <span className="special-widget-label">Quick snippets</span>
          {prefs.snippets.length ? (
            <div className="special-snippet-list">
              {prefs.snippets.slice(0, 4).map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void copySnippet(s.title, s.content)}
                  title={s.content}
                >
                  <strong>{s.title}</strong>
                  <small>{s.content}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="special-widget-sub">Save snippets in Settings → Special & customize.</p>
          )}
        </div>
      )}
    </section>
  );
}
