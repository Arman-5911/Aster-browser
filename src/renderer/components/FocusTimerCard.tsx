import { useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type FormEvent } from 'react';
import type { Panel, Snapshot } from '../../shared/types';
import { Icon } from './Controls';
import { startPointerResize } from './MouseEdit';
import {
  copySnippetText,
  moveOrderItem,
  useBrowserPrefs,
  widgetTogglePatch,
  type BrowserPrefs,
  type NewTabWidgetId,
} from '../features/settings/browserPrefs';

export const NEW_TAB_WIDGET_META: Record<NewTabWidgetId, { label: string; hint: string }> = {
  clock: { label: 'Clock & daily focus', hint: 'Displays live local time and editable daily goal.' },
  focus: { label: 'Pomodoro Focus timer', hint: 'Adjustable countdown timer with session alerts.' },
  scratchpad: { label: 'Quick scratchpad', hint: 'Auto-saved private note pad.' },
  snippets: { label: 'Clipboard snippets', hint: 'One-click copy for saved commands & code.' },
  checklist: { label: 'Quick checklist', hint: 'Lightweight task list with completion count.' },
  worldclock: { label: 'World clock', hint: 'Live time across pinned time zones.' },
  stats: { label: 'Workspace snapshot', hint: 'Live counts for tabs, bookmarks, notes & shields.' },
  reading: { label: 'Reading list peek', hint: 'Quick access to saved articles to read later.' },
  quote: { label: 'Daily focus prompt', hint: 'Rotating calm engineering reflection (offline).' },
};

export const WORLD_CLOCK_ZONES: { tz: string; label: string }[] = [
  { tz: 'UTC', label: 'UTC' },
  { tz: 'America/Los_Angeles', label: 'San Francisco' },
  { tz: 'America/New_York', label: 'New York' },
  { tz: 'Europe/London', label: 'London' },
  { tz: 'Europe/Berlin', label: 'Berlin' },
  { tz: 'Asia/Dubai', label: 'Dubai' },
  { tz: 'Asia/Kolkata', label: 'Bengaluru / IST' },
  { tz: 'Asia/Singapore', label: 'Singapore' },
  { tz: 'Asia/Tokyo', label: 'Tokyo' },
  { tz: 'Australia/Sydney', label: 'Sydney' },
];

const DAILY_QUOTES: { text: string; author: string }[] = [
  { text: 'Simplicity is prerequisite for reliability.', author: 'Edsger W. Dijkstra' },
  { text: 'Make it work, make it right, make it fast.', author: 'Kent Beck' },
  { text: 'Details are not the details. They make the design.', author: 'Charles Eames' },
  { text: 'Focus is a matter of deciding what things you are not going to do.', author: 'John Carmack' },
  { text: 'Good software is clear thinking made runnable.', author: 'Aster Notes' },
  { text: 'Remove friction before adding features.', author: 'Aster Notes' },
  { text: 'One calm hour beats four scattered ones.', author: 'Aster Notes' },
  { text: 'Leave every module slightly simpler than you found it.', author: 'Aster Notes' },
  { text: 'Clarity compounds faster than cleverness.', author: 'Aster Notes' },
];

function formatClock(now: Date, use24h: boolean): string {
  return now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24h,
  });
}

function formatZoneTime(now: Date, timeZone: string, use24h: boolean): { time: string; day: string } {
  try {
    const time = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h,
      timeZone,
    }).format(now);
    const day = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      timeZone,
    }).format(now);
    return { time, day };
  } catch {
    return { time: '--:--', day: '' };
  }
}

function zoneLabel(tz: string): string {
  const known = WORLD_CLOCK_ZONES.find(z => z.tz === tz);
  if (known) return known.label;
  return tz.split('/').pop()?.replace(/_/g, ' ') || tz;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function isWidgetEnabled(id: NewTabWidgetId, prefs: BrowserPrefs): boolean {
  switch (id) {
    case 'clock':
      return prefs.showStartClock;
    case 'focus':
      return prefs.showStartFocus;
    case 'scratchpad':
      return prefs.showStartScratchpad;
    case 'snippets':
      return prefs.ntShowSnippets;
    case 'checklist':
      return prefs.ntShowChecklist;
    case 'worldclock':
      return prefs.ntShowWorldClock;
    case 'stats':
      return prefs.ntShowStats;
    case 'reading':
      return prefs.ntShowReading;
    case 'quote':
      return prefs.ntShowQuote;
  }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

export function StartSpecialWidgets({
  state,
  navigate,
  openPanel,
  notify,
  mouseEdit = false,
  onBeforeMutate,
}: {
  state?: Snapshot;
  navigate?: (url: string) => void;
  openPanel?: (panel: Panel) => void;
  notify: (message: string) => void;
  mouseEdit?: boolean;
  onBeforeMutate?: () => void;
}) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  const [now, setNow] = useState(() => new Date());
  const [secondsLeft, setSecondsLeft] = useState(prefs.focusMinutes * 60);
  const [running, setRunning] = useState(false);
  const [taskDraft, setTaskDraft] = useState('');
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [dragId, setDragId] = useState<NewTabWidgetId | null>(null);
  const [dragOverId, setDragOverId] = useState<NewTabWidgetId | null>(null);
  const [resizingId, setResizingId] = useState<NewTabWidgetId | null>(null);
  const [resizeNote, setResizeNote] = useState('');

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

  const activeWidgets = prefs.ntWidgetOrder.filter(id => isWidgetEnabled(id, prefs));
  if (!activeWidgets.length) return null;

  const moveWidget = (id: NewTabWidgetId, dir: -1 | 1) => {
    const order = [...prefs.ntWidgetOrder];
    const activePos = activeWidgets.indexOf(id);
    const swapTarget = activeWidgets[activePos + dir];
    if (!swapTarget) return;
    const idxA = order.indexOf(id);
    const idxB = order.indexOf(swapTarget);
    if (idxA === -1 || idxB === -1) return;
    if (Math.abs(idxA - idxB) === 1) {
      updatePrefs({ ntWidgetOrder: moveOrderItem(order, idxA, idxB > idxA ? 1 : -1) });
    } else {
      [order[idxA], order[idxB]] = [order[idxB], order[idxA]];
      updatePrefs({ ntWidgetOrder: order });
    }
  };

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    const text = taskDraft.trim();
    if (!text) return;
    if (prefs.ntChecklist.length >= 30) {
      notify('Checklist limit reached (30 items)');
      return;
    }
    updatePrefs({
      ntChecklist: [
        ...prefs.ntChecklist,
        { id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text, done: false },
      ],
    });
    setTaskDraft('');
  };

  const doneCount = prefs.ntChecklist.filter(item => item.done).length;
  const quote = DAILY_QUOTES[(dayOfYear(now) + quoteOffset) % DAILY_QUOTES.length];
  const readingItems = (state?.readingList ?? [])
    .slice()
    .sort((a, b) => a.is_read - b.is_read || b.created_at - a.created_at)
    .slice(0, 3);

  const renderWidget = (id: NewTabWidgetId, index: number): ReactNode => {
    const moveControls = activeWidgets.length > 1 && (
      <div className="special-widget-move" aria-label={`Reorder ${NEW_TAB_WIDGET_META[id].label}`}>
        <button
          type="button"
          title="Move left / up"
          aria-label={`Move ${NEW_TAB_WIDGET_META[id].label} earlier`}
          disabled={index === 0}
          onClick={() => moveWidget(id, -1)}
        >
          ←
        </button>
        <button
          type="button"
          title="Move right / down"
          aria-label={`Move ${NEW_TAB_WIDGET_META[id].label} later`}
          disabled={index === activeWidgets.length - 1}
          onClick={() => moveWidget(id, 1)}
        >
          →
        </button>
      </div>
    );

    switch (id) {
      case 'clock':
        return (
          <div key={id} className={`special-widget-card clock-style-${prefs.ntClockStyle}`}>
            <div className="special-widget-head">
              <span className="special-widget-label">Local time</span>
              {moveControls}
            </div>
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
        );

      case 'focus':
        return (
          <div key={id} className="special-widget-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Focus timer</span>
              <div className="special-widget-head-actions">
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
                {moveControls}
              </div>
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
        );

      case 'scratchpad':
        return (
          <div key={id} className="special-widget-card special-scratchpad-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Quick scratchpad</span>
              {moveControls}
            </div>
            <textarea
              aria-label="Start page scratchpad"
              placeholder="Jot down links, ideas, or commands..."
              value={prefs.startScratchpad}
              onChange={e => updatePrefs({ startScratchpad: e.target.value })}
            />
          </div>
        );

      case 'snippets':
        return (
          <div key={id} className="special-widget-card special-snippets-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Quick snippets</span>
              {moveControls}
            </div>
            {prefs.snippets.length ? (
              <div className="special-snippet-list">
                {prefs.snippets.slice(0, 4).map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void copySnippetText(s.title, s.content, notify)}
                    title={s.content}
                  >
                    <strong>{s.title}</strong>
                    <small>{s.content}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="special-widget-sub">Save snippets in Settings → Special &amp; customize.</p>
            )}
          </div>
        );

      case 'checklist':
        return (
          <div key={id} className="special-widget-card special-checklist-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Checklist · {doneCount}/{prefs.ntChecklist.length}</span>
              {moveControls}
            </div>
            <div className="special-checklist-items">
              {prefs.ntChecklist.length ? (
                prefs.ntChecklist.slice(0, 6).map(item => (
                  <div key={item.id} className={`special-check-row ${item.done ? 'done' : ''}`}>
                    <label>
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          updatePrefs({
                            ntChecklist: prefs.ntChecklist.map(entry =>
                              entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                            ),
                          })
                        }
                      />
                      <span>{item.text}</span>
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove ${item.text}`}
                      title="Remove item"
                      onClick={() =>
                        updatePrefs({
                          ntChecklist: prefs.ntChecklist.filter(entry => entry.id !== item.id),
                        })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))
              ) : (
                <p className="special-widget-sub">No tasks yet. Add your first item below.</p>
              )}
            </div>
            <form className="special-check-add" onSubmit={addTask}>
              <input
                aria-label="New checklist task"
                maxLength={80}
                placeholder="Add a task..."
                value={taskDraft}
                onChange={e => setTaskDraft(e.target.value)}
              />
              <button type="submit" aria-label="Add task">
                <Icon name="plus" size={14} />
              </button>
            </form>
          </div>
        );

      case 'worldclock':
        return (
          <div key={id} className="special-widget-card special-worldclock-card">
            <div className="special-widget-head">
              <span className="special-widget-label">World clock</span>
              {moveControls}
            </div>
            <div className="special-worldclock-list">
              {prefs.ntWorldClocks.map(tz => {
                const { time, day } = formatZoneTime(now, tz, prefs.clock24h);
                return (
                  <div key={tz} className="special-worldclock-row">
                    <div>
                      <strong>{zoneLabel(tz)}</strong>
                      <small>{day}</small>
                    </div>
                    <span>{time}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'stats': {
        const statItems: { label: string; value: string | number; panel: Panel }[] = [
          { label: 'Tabs', value: state?.tabs.length ?? 0, panel: 'organize' },
          { label: 'Bookmarks', value: state?.bookmarks.length ?? 0, panel: 'bookmarks' },
          { label: 'History', value: state?.history.length ?? 0, panel: 'history' },
          { label: 'Notes', value: state?.notes.length ?? 0, panel: 'notes' },
          { label: 'Reading', value: state?.readingList.length ?? 0, panel: 'reading' },
          {
            label: 'Shields',
            value: state?.privacy.mode ? state.privacy.mode[0].toUpperCase() + state.privacy.mode.slice(1) : 'Off',
            panel: 'privacy',
          },
        ];
        return (
          <div key={id} className="special-widget-card special-stats-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Workspace snapshot</span>
              {moveControls}
            </div>
            <div className="special-stats-grid">
              {statItems.map(item => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => openPanel?.(item.panel)}
                  disabled={!openPanel}
                >
                  <strong>{item.value}</strong>
                  <small>{item.label}</small>
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'reading':
        return (
          <div key={id} className="special-widget-card special-reading-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Reading list</span>
              <div className="special-widget-head-actions">
                {openPanel && (
                  <button
                    type="button"
                    className="special-mini-link"
                    onClick={() => openPanel('reading')}
                  >
                    View all
                  </button>
                )}
                {moveControls}
              </div>
            </div>
            {readingItems.length ? (
              <div className="special-snippet-list">
                {readingItems.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => (navigate ? navigate(item.url) : openPanel?.('reading'))}
                  >
                    <strong>{item.title}</strong>
                    <small>{domainOf(item.url)}{item.is_read ? ' · Read' : ''}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="special-widget-sub">Save pages to your reading list for calm reading later.</p>
            )}
          </div>
        );

      case 'quote':
        return (
          <div key={id} className="special-widget-card special-quote-card">
            <div className="special-widget-head">
              <span className="special-widget-label">Daily focus prompt</span>
              <div className="special-widget-head-actions">
                <button
                  type="button"
                  className="special-mini-link"
                  aria-label="Next focus prompt"
                  onClick={() => setQuoteOffset(n => n + 1)}
                >
                  Next
                </button>
                {moveControls}
              </div>
            </div>
            <blockquote className="special-quote-text">“{quote.text}”</blockquote>
            <div className="special-widget-sub">— {quote.author}</div>
          </div>
        );
    }
  };

  const reorderByDrop = (source: NewTabWidgetId, target: NewTabWidgetId) => {
    if (source === target) return;
    const order = [...prefs.ntWidgetOrder];
    const from = order.indexOf(source);
    const to = order.indexOf(target);
    if (from === -1 || to === -1) return;
    onBeforeMutate?.();
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    updatePrefs({ ntWidgetOrder: order });
  };

  const handleWidgetResize = (e: ReactPointerEvent<HTMLButtonElement>, id: NewTabWidgetId) => {
    const slot = e.currentTarget.closest('.special-widget-slot') as HTMLElement | null;
    if (!slot) return;
    const rect = slot.getBoundingClientRect();
    const prev = prefs.ntWidgetSizes[id] ?? {};
    const startHeight = prev.minHeight ?? Math.round(rect.height);
    const startSpan = prev.colSpan ?? 1;
    const gridEl = slot.parentElement;
    const gridWidth = gridEl?.getBoundingClientRect().width ?? 900;
    const colUnit = Math.max(180, gridWidth / 3);
    onBeforeMutate?.();
    setResizingId(id);
    setResizeNote(`${startSpan > 1 ? `Span ${startSpan} · ` : ''}${startHeight}px`);
    startPointerResize(
      e,
      (dx, dy) => {
        const nextHeight = Math.max(110, Math.min(560, Math.round(startHeight + dy)));
        const spanDelta = Math.round(dx / (colUnit * 0.65));
        const nextSpan = Math.max(1, Math.min(3, startSpan + spanDelta));
        setResizeNote(`${nextSpan > 1 ? `Span ${nextSpan} · ` : ''}${nextHeight}px`);
        updatePrefs({
          ntWidgetSizes: {
            ...prefs.ntWidgetSizes,
            [id]: { colSpan: nextSpan, minHeight: nextHeight },
          },
        });
      },
      () => {
        setResizingId(null);
        setResizeNote('');
      },
    );
  };

  return (
    <section
      className={`start-special-grid ${mouseEdit ? 'is-medit' : ''}`}
      data-cols={prefs.ntWidgetColumns}
      data-gap={prefs.ntWidgetGap}
      aria-label="Workspace widgets"
    >
      {activeWidgets.map((id, index) => {
        const size = prefs.ntWidgetSizes[id];
        const colSpan = size?.colSpan ?? 1;
        const slotStyle = {
          gridColumn: colSpan > 1 ? `span ${colSpan}` : undefined,
          minHeight: size?.minHeight ? `${size.minHeight}px` : undefined,
        };
        const slotClasses = [
          'special-widget-slot',
          mouseEdit ? 'nt-medit-widget' : '',
          dragId === id ? 'is-dragging' : '',
          dragOverId === id && dragId !== id ? 'is-drag-over' : '',
          resizingId === id ? 'is-resizing' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <div
            key={id}
            className={slotClasses}
            style={slotStyle}
            draggable={mouseEdit && !resizingId}
            onDragStart={
              mouseEdit
                ? ev => {
                    setDragId(id);
                    ev.dataTransfer.effectAllowed = 'move';
                    ev.dataTransfer.setData('text/plain', id);
                  }
                : undefined
            }
            onDragOver={
              mouseEdit
                ? ev => {
                    ev.preventDefault();
                    ev.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== id) setDragOverId(id);
                  }
                : undefined
            }
            onDragLeave={
              mouseEdit
                ? () => {
                    if (dragOverId === id) setDragOverId(null);
                  }
                : undefined
            }
            onDrop={
              mouseEdit
                ? ev => {
                    ev.preventDefault();
                    const src = (dragId || ev.dataTransfer.getData('text/plain')) as NewTabWidgetId;
                    setDragId(null);
                    setDragOverId(null);
                    if (src) reorderByDrop(src, id);
                  }
                : undefined
            }
            onDragEnd={() => {
              setDragId(null);
              setDragOverId(null);
            }}
          >
            {mouseEdit && (
              <div className="nt-medit-chrome">
                <span className="nt-medit-badge">{NEW_TAB_WIDGET_META[id].label}</span>
                <button
                  type="button"
                  className="nt-medit-cut"
                  aria-label={`Cut ${NEW_TAB_WIDGET_META[id].label}`}
                  title={`Cut ${NEW_TAB_WIDGET_META[id].label}`}
                  onClick={() => {
                    onBeforeMutate?.();
                    updatePrefs(widgetTogglePatch(id, false));
                    notify(`Cut "${NEW_TAB_WIDGET_META[id].label}" — click Undo or Restore to bring it back`);
                  }}
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
            )}
            {renderWidget(id, index)}
            {mouseEdit && (
              <button
                type="button"
                className="nt-medit-handle axis-both"
                aria-label={`Resize ${NEW_TAB_WIDGET_META[id].label}`}
                title="Drag to resize width & height"
                onPointerDown={ev => handleWidgetResize(ev, id)}
              />
            )}
            {resizingId === id && resizeNote && (
              <span className="nt-medit-readout">{resizeNote}</span>
            )}
          </div>
        );
      })}
    </section>
  );
}
