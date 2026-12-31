import { contextBridge, ipcRenderer } from 'electron';

interface VolumeBridge {
  request: (value: unknown) => Promise<unknown>;
}

interface TabQueryFilter {
  active?: boolean;
  [key: string]: unknown;
}

interface RuntimeMessage {
  type?: string;
  volume?: number;
  [key: string]: unknown;
}

interface ChromeLike {
  tabs: {
    query: (filter: TabQueryFilter, callback?: (tabs: unknown[]) => void) => unknown;
  };
  runtime: {
    sendMessage: (message: RuntimeMessage, ...args: unknown[]) => unknown;
  };
}

interface AugmentedWindow extends Window {
  chrome?: ChromeLike;
  asterVolumeAdapter?: VolumeBridge;
}

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('asterVolumeAdapter', {
    request: (value: unknown) => ipcRenderer.invoke('aster:extension-volume', value),
  });
  contextBridge.executeInMainWorld({
    func: () => {
      const install = () => {
        const root = window as AugmentedWindow;
        const chrome = root.chrome;
        const bridge = root.asterVolumeAdapter;
        if (!chrome?.tabs?.query || !chrome.runtime?.sendMessage || !bridge) return;

        const query = chrome.tabs.query.bind(chrome.tabs);
        const send = chrome.runtime.sendMessage.bind(chrome.runtime);

        chrome.tabs.query = (filter: TabQueryFilter, callback?: (tabs: unknown[]) => void) => {
          if (filter?.active === true) {
            const result = bridge.request('target').then((tab: unknown) => [tab]);
            if (callback) {
              void result.then(callback);
              return;
            }
            return result;
          }
          return query(filter, callback);
        };

        chrome.runtime.sendMessage = (message: RuntimeMessage, ...args: unknown[]) => {
          if (message?.type === 'SET_VOLUME' && typeof message.volume === 'number') {
            const callback = args.find((a): a is (response: unknown) => void => typeof a === 'function');
            const result = bridge.request(message.volume).catch((error: unknown) => ({
              ok: false,
              message: error instanceof Error ? error.message : 'Volume request failed.',
            }));
            if (callback) {
              void result.then(callback);
              return;
            }
            return result;
          }
          return send(message, ...args);
        };
      };

      if ((window as AugmentedWindow).chrome?.tabs?.query) install();
      else document.addEventListener('DOMContentLoaded', install, { once: true });
    },
  });
}
