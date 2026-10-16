const { app, BrowserWindow, shell } = require("electron");
const { registerPrintHandler } = require("./desktop-print.js");
const fs = require("fs");
const path = require("path");

const exeDir = path.dirname(app.getPath("exe"));
const portableDir = path.resolve(
  process.env.PORTABLE_EXECUTABLE_DIR ||
  (app.isPackaged && path.basename(exeDir) === "win-unpacked" ? path.dirname(exeDir) : exeDir)
);
const envCandidates = [
  path.join(portableDir, ".env"),
  path.resolve(portableDir, "..", ".env"),
  path.join(__dirname, ".env")
];
const envPath = envCandidates.find(candidate => fs.existsSync(candidate)) || envCandidates[0];

process.env.ADO_ENV_FILE = envPath;
process.env.ADO_DATA_DIR = path.join(portableDir, ".painel-ado-data");
process.env.HOST = "127.0.0.1";
process.env.ADO_REQUIRE_AUTH = "1";
// localStorage pertence à origem (inclusive a porta); mantê-la fixa preserva os dados.
process.env.PORT = "38771";

app.setName("Painel ADO");
app.setAppUserModelId("br.com.ado.painel");
const profileDir = path.join(portableDir, ".painel-ado-profile");
fs.mkdirSync(profileDir, { recursive: true });
app.setPath("userData", profileDir);
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) app.quit();
if (hasInstanceLock) process.env.PORT = String(require("./desktop-storage.js").stableStoragePort(profileDir));

let server;
let mainWindow;

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

async function startServer() {
  ({ server } = require("./server.js"));

  if (!server.listening) {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
  }

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Não foi possível descobrir a porta local do painel.");
  }

  return `http://127.0.0.1:${address.port}`;
}

async function createWindow(origin) {
  mainWindow = new BrowserWindow({
    title: "Painel ADO | Acompanhamento de Obra",
    width: 1500,
    height: 960,
    minWidth: 960,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#071827",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "desktop-print-preload.js")
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      if (target.protocol === "https:" || target.protocol === "http:") {
        shell.openExternal(target.href);
      }
    } catch {
      // Ignore malformed or non-web URLs.
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith(`${origin}/`)) return;
    event.preventDefault();
    try {
      const target = new URL(url);
      if (target.protocol === "https:" || target.protocol === "http:") {
        shell.openExternal(target.href);
      }
    } catch {
      // Ignore malformed or non-web URLs.
    }
  });

  registerPrintHandler(mainWindow, origin);
  mainWindow.once("ready-to-show", () => mainWindow.show());
  await mainWindow.loadURL(`${origin}/`);
}

if (hasInstanceLock) app.whenReady().then(async () => {
  const origin = await startServer();
  await createWindow(origin);
}).catch(error => {
  const { dialog } = require("electron");
  dialog.showErrorBox(
    "Não foi possível abrir o Painel ADO",
    `${error.message}\n\n${error.code === "EADDRINUSE" ? `A porta local ${process.env.PORT} está ocupada por outro programa. Feche esse programa e tente novamente.` : "Não foi possível iniciar o servidor local. Confira os arquivos do aplicativo."}`
  );
  app.quit();
});

app.on("before-quit", () => {
  if (server?.listening) server.close();
});

app.on("window-all-closed", () => app.quit());
