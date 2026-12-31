import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Icon } from './Controls';

export type ResizeAxis = 'both' | 'x' | 'y';

export function startPointerResize(
  e: ReactPointerEvent<HTMLElement>,
  onMove: (dx: number, dy: number) => void,
  onDone?: () => void,
) {
  e.preventDefault();
  e.stopPropagation();
  const startX = e.clientX;
  const startY = e.clientY;
  const handle = e.currentTarget;
  try {
    handle.setPointerCapture(e.pointerId);
  } catch {
    // Fallback to window listeners if pointer capture is unavailable
  }

  document.body.classList.add('nt-medit-dragging');

  const handleMove = (ev: PointerEvent) => {
    onMove(ev.clientX - startX, ev.clientY - startY);
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', handleMove);
    window.removeEventListener('pointerup', cleanup);
    window.removeEventListener('pointercancel', cleanup);
    document.body.classList.remove('nt-medit-dragging');
    try {
      handle.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    onDone?.();
  };

  window.addEventListener('pointermove', handleMove);
  window.addEventListener('pointerup', cleanup);
  window.addEventListener('pointercancel', cleanup);
}

export function MEditFrame({
  active,
  label,
  className = '',
  style,
  onCut,
  onResize,
  onResizeStart,
  resizeAxis = 'both',
  resizeLabel,
  children,
}: {
  active: boolean;
  label: string;
  className?: string;
  style?: React.CSSProperties;
  onCut?: () => void;
  onResize?: (dx: number, dy: number, snapshot: DOMRect) => void;
  onResizeStart?: () => void;
  resizeAxis?: ResizeAxis;
  resizeLabel?: string;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState(false);

  if (!active) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!onResize || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    onResizeStart?.();
    setResizing(true);
    startPointerResize(
      e,
      (dx, dy) => onResize(dx, dy, rect),
      () => setResizing(false),
    );
  };

  return (
    <div
      ref={frameRef}
      className={`nt-medit-box ${resizing ? 'is-resizing' : ''} ${className}`}
      style={style}
      data-medit-label={label}
    >
      <div className="nt-medit-chrome" aria-hidden="false">
        <span className="nt-medit-badge">{label}</span>
        {onCut && (
          <button
            type="button"
            className="nt-medit-cut"
            aria-label={`Cut ${label}`}
            title={`Cut ${label} from New Tab`}
            onClick={e => {
              e.stopPropagation();
              onCut();
            }}
          >
            <Icon name="close" size={12} />
          </button>
        )}
      </div>
      {children}
      {onResize && (
        <button
          type="button"
          className={`nt-medit-handle axis-${resizeAxis}`}
          aria-label={`Resize ${label}`}
          title={`Drag to resize ${label}`}
          onPointerDown={handlePointerDown}
        />
      )}
      {resizing && resizeLabel && <span className="nt-medit-readout">{resizeLabel}</span>}
    </div>
  );
}

export function MEditToolbar({
  canUndo,
  hiddenCount,
  onUndo,
  onRestoreAll,
  onResetSizes,
  onDone,
}: {
  canUndo: boolean;
  hiddenCount: number;
  onUndo: () => void;
  onRestoreAll: () => void;
  onResetSizes: () => void;
  onDone: () => void;
}) {
  return (
    <div className="nt-medit-toolbar" role="toolbar" aria-label="Mouse edit controls">
      <div className="nt-medit-title">
        <span className="nt-medit-dot" aria-hidden="true" />
        <strong>M-Edit</strong>
        <span>Drag handles to resize · × to cut · Drag cards to reorder</span>
      </div>
      <div className="nt-medit-actions">
        <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo last change">
          Undo
        </button>
        {hiddenCount > 0 && (
          <button type="button" onClick={onRestoreAll} title="Restore all cut items">
            Restore ({hiddenCount})
          </button>
        )}
        <button type="button" onClick={onResetSizes} title="Reset custom sizes">
          Reset sizes
        </button>
        <button type="button" className="primary" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
