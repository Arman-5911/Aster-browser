import { useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import { permissionLabels } from '../../../shared/privacy';
import { send } from '../../store';
import { Icon, IconButton } from '../../components/Controls';

export function PermissionDialog({ state }: { state: Snapshot }) {
  const [remember, setRemember] = useState(false);
  const prompt = state.permissionPrompts[0];
  if (!prompt) return null;
  return (
    <div className="modal-backdrop permission-backdrop">
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="permission-title">
        <IconButton
          icon="close"
          label="Dismiss and block request"
          className="modal-close"
          onClick={() => void send({ type: 'permission-answer', id: prompt.id, allow: false, remember: false })}
        />
        <Icon name="shield" size={25} />
        <h2 id="permission-title">Allow website access?</h2>
        <p>
          <strong>{prompt.origin}</strong> requests{' '}
          {prompt.permissions.map(p => permissionLabels[p].toLowerCase()).join(' and ')}.
        </p>
        <p>This request expires after 30 seconds. The choice only applies to the requesting page.</p>
        <label className="permission-remember">
          <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
          Remember for this origin and container
        </label>
        <div className="modal-actions">
          <button autoFocus onClick={() => void send({ type: 'permission-answer', id: prompt.id, allow: false, remember })}>
            Block request
          </button>
          <button className="primary" onClick={() => void send({ type: 'permission-answer', id: prompt.id, allow: true, remember })}>
            Allow request
          </button>
        </div>
      </div>
    </div>
  );
}
