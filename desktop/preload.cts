import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld(
  'arDesktop',
  Object.freeze({
    requestCamera: (): Promise<boolean> => ipcRenderer.invoke('arlab:request-camera'),
    cameraStopped: () => ipcRenderer.send('arlab:camera-stopped'),
    onMinimizeStop: (callback: () => void) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on('arlab:stop-camera', handler);
      return () => ipcRenderer.removeListener('arlab:stop-camera', handler);
    },
  }),
);
