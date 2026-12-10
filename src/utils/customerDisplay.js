const CHANNEL_NAME = 'ot-pos-customer-display';
const STORAGE_KEY = 'ot-pos-cfd-state';

export function publishCustomerDisplay(payload) {
  const message = {
    type: 'SYNC_STATE',
    payload: { ...payload, updatedAt: Date.now() },
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(message.payload));
  } catch {
    /* ignore storage quota/privacy errors */
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(message);
      ch.close();
    } catch {
      /* ignore channel errors */
    }
  }
}

export function readStoredCustomerDisplay() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function requestCustomerDisplaySync() {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: 'REQUEST_SYNC' });
    ch.close();
  } catch {
    /* ignore */
  }
}

export function subscribeCustomerDisplay({ onState, onSyncRequest }) {
  let ch = null;

  if (typeof BroadcastChannel !== 'undefined') {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (event) => {
      const data = event.data;
      if (!data) return;
      if (data.type === 'SYNC_STATE' && onState) onState(data.payload);
      if (data.type === 'REQUEST_SYNC' && onSyncRequest) onSyncRequest();
    };
  }

  const onStorage = (event) => {
    if (event.key === STORAGE_KEY && event.newValue && onState) {
      try {
        onState(JSON.parse(event.newValue));
      } catch {
        /* ignore malformed JSON */
      }
    }
  };

  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    if (ch) ch.close();
  };
}
