const { contextBridge, ipcRenderer } = require('electron');

function callDocuments(action, ...args) {
  const { value, error } = ipcRenderer.sendSync('documents', action, ...args);
  if (error) throw new Error(error);
  return value;
}

// All that the page can reach outside of itself. `src/platform/desktop.d.ts` has the types.
contextBridge.exposeInMainWorld('desktop', {
  documents: {
    exists: (name) => callDocuments('exists', name),
    read: (name) => callDocuments('read', name),
    write: (name, content) => callDocuments('write', name, content),
    replace: (name, replacedName) => callDocuments('replace', name, replacedName),
  },
  ask: (question) => ipcRenderer.invoke('ask', question),
});
