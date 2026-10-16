const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("adoDesktopPrint", {
  saveCurrent: name => ipcRenderer.invoke("ado:save-pdf", { kind: "current", name }),
  saveDocument: (html, name) => ipcRenderer.invoke("ado:save-pdf", { kind: "document", html, name })
});
