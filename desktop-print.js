const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");

function pdfName(value) {
  const name = String(value || "Painel-ADO").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim().slice(0, 100);
  return `${name || "Painel-ADO"}.pdf`;
}

async function renderDocument(html, origin) {
  if (typeof html !== "string" || !html.startsWith("<!doctype html>") || Buffer.byteLength(html, "utf8") > 30_000_000) {
    throw new Error("O relatório para impressão é inválido ou excede 30 MB.");
  }
  const tempRoot = path.resolve(app.getPath("temp"));
  const tempDir = await fs.mkdtemp(path.join(tempRoot, "ado-print-"));
  const file = path.join(tempDir, "relatorio.html");
  let window;
  try {
    const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: ${origin}">`;
    await fs.writeFile(file, html.replace("<head>", `<head>${policy}`), "utf8");
    window = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    await window.loadFile(file);
    await window.webContents.executeJavaScript("Promise.all(Array.from(document.images, image => image.complete ? true : new Promise(resolve => { image.onload = resolve; image.onerror = resolve; }))).then(() => document.fonts.ready)");
    return { contents: window.webContents, close: async () => {
      window.destroy();
      if (path.resolve(tempDir).startsWith(tempRoot + path.sep) && path.basename(tempDir).startsWith("ado-print-")) {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    } };
  } catch (error) {
    if (window && !window.isDestroyed()) window.destroy();
    if (path.resolve(tempDir).startsWith(tempRoot + path.sep) && path.basename(tempDir).startsWith("ado-print-")) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
    throw error;
  }
}

function registerPrintHandler(mainWindow, origin) {
  ipcMain.handle("ado:save-pdf", async (event, request) => {
    if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !event.senderFrame?.url.startsWith(`${origin}/`)) {
      throw new Error("Impressão permitida apenas no Painel ADO aberto.");
    }
    const documentReport = request?.kind === "document";
    if (!documentReport && request?.kind !== "current") throw new Error("Tipo de impressão inválido.");
    const action = request?.action || "save";
    if (action !== "save" && action !== "preview") throw new Error("Ação de impressão inválida.");
    let report;
    try {
      report = documentReport ? await renderDocument(request.html, origin) : { contents: mainWindow.webContents, close: async () => {} };
      if (!documentReport) mainWindow.setBackgroundColor("#ffffff");
      const pdf = await report.contents.printToPDF({ pageSize: "A4", landscape: !documentReport, preferCSSPageSize: true, printBackground: true, margins: { top: 0.32, bottom: 0.32, left: 0.32, right: 0.32 } });
      if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-")) || pdf.length < 1000) throw new Error("O documento impresso ficou vazio.");
      if (action === "preview") {
        const previewDir = await fs.mkdtemp(path.join(app.getPath("temp"), "ado-preview-"));
        const previewPath = path.join(previewDir, pdfName(request.name));
        try {
          await fs.writeFile(previewPath, pdf);
          const previewWindow = new BrowserWindow({
            parent: mainWindow,
            title: `Pré-visualização — ${request.name || "Painel ADO"}`,
            width: 1250,
            height: 900,
            minWidth: 700,
            minHeight: 550,
            autoHideMenuBar: true,
            webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
          });
          previewWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
          previewWindow.on("closed", () => {
            fs.rm(previewDir, { recursive: true, force: true }).catch(() => {});
          });
          await previewWindow.loadFile(previewPath);
          return { previewed: true, filePath: previewPath };
        } catch (error) {
          await fs.rm(previewDir, { recursive: true, force: true });
          throw error;
        }
      }
      const selection = await dialog.showSaveDialog(mainWindow, {
        title: "Salvar relatório em PDF",
        defaultPath: path.join(app.getPath("documents"), pdfName(request.name)),
        filters: [{ name: "Documento PDF", extensions: ["pdf"] }]
      });
      if (selection.canceled || !selection.filePath) return { canceled: true };
      await fs.writeFile(selection.filePath, pdf);
      const openError = await shell.openPath(selection.filePath);
      return { canceled: false, filePath: selection.filePath, openError };
    } finally {
      if (!documentReport && !mainWindow.isDestroyed()) mainWindow.setBackgroundColor("#071827");
      if (report) await report.close();
    }
  });
}

module.exports = { registerPrintHandler, pdfName };
