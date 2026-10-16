const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("adoDesktopPrint", {
  previewCurrent: name => ipcRenderer.invoke("ado:save-pdf", { kind: "current", action: "preview", name }),
  previewDocument: (html, name) => ipcRenderer.invoke("ado:save-pdf", { kind: "document", action: "preview", html, name }),
  saveCurrent: name => ipcRenderer.invoke("ado:save-pdf", { kind: "current", name }),
  saveDocument: (html, name) => ipcRenderer.invoke("ado:save-pdf", { kind: "document", html, name })
});
