const path = require("path");
const ROOT = __dirname;

require("dotenv").config({
  path: process.env.ADO_ENV_FILE || path.join(ROOT, ".env")
});

const express = require("express");
const http = require("http");
const fs = require("fs");
const { WebSocketServer } = require("ws");
const { createClient } = require("@supabase/supabase-js");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const DATA = path.resolve(process.env.ADO_DATA_DIR || path.join(ROOT, ".data"));

/*
 * ADO — Núcleo consolidado
 * Tabelas do painel. taxas_pagamento e pagamentos_historico (v2.4.0)
 * entram aqui com a migração 002 aplicada; tipos_servico (v2.5.0) com a
 * migração 005; no painel elas são OPT e a
 * ausência é tolerada até a migração (lição da v2.3.0).
 */
const TABLES = [
  "obras",
  "clientes",
  "colaboradores",
  "itens_producao",
  "recebimentos",
  "medicoes",
  "medicao_itens",
  "centros_custo",
  "lancamentos_cc",
  "anexos",
  "app_settings",
  "taxas_pagamento",
  "pagamentos_historico",
  "tipos_servico"
];

const app = express();
app.use(express.json({ limit: "30mb" }));
app.get("/", (_req, res) => {
  res.sendFile(path.join(ROOT, "painel_ado.html"));
});
// The secured desktop interface uses Supabase directly; legacy admin APIs are disabled.
const securedDesktop = true; // ADO 2.2: as APIs administrativas legadas não fazem parte da interface autenticada.
if (securedDesktop) {
  app.use("/api", (req, res, next) => req.path === "/health" ? next() : res.status(404).json({ ok: false, error: "API local indisponível nesta versão autenticada" }));
  const publicFiles = new Set(["/painel_ado.html", "/ado-config.js", "/ado-access.js", "/ado-access.css", "/ado-indicators.js", "/ado-indicators.css", "/ado-background.jpg", "/ado-logo-clean.png", "/ado-logo-main.png", "/ado-login-obra.png", "/vendor/supabase.js"]);
  app.use((req, res, next) => publicFiles.has(req.path) ? express.static(ROOT, { index: false })(req, res, next) : next());
} else {
  app.use(express.static(ROOT, { index: false }));
}

const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY;

const hasSupabase = Boolean(process.env.SUPABASE_URL && SUPABASE_KEY);

const supabase = hasSupabase
  ? createClient(process.env.SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false }
    })
  : null;

let revision = 0;
let memory = Object.fromEntries(TABLES.map(t => [t, []]));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyDB() {
  return Object.fromEntries(TABLES.map(t => [t, []]));
}

function normalizeDB(db) {
  const source = db && typeof db === "object" ? db : {};
  const out = emptyDB();

  for (const table of TABLES) {
    out[table] = Array.isArray(source[table]) ? clone(source[table]) : [];
  }

  return out;
}

function validDB(db) {
  return !!db &&
    typeof db === "object" &&
    TABLES.every(table => Array.isArray(db[table]));
}

function revisionPath() {
  return path.join(DATA, "revision.json");
}

function dbPath() {
  return path.join(DATA, "db.json");
}

function persistRevision() {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(revisionPath(), String(revision), "utf8");
}

async function localRead() {
  try {
    return normalizeDB(
      JSON.parse(fs.readFileSync(dbPath(), "utf8"))
    );
  } catch {
    return clone(memory);
  }
}

async function localWrite(db) {
  const normalized = normalizeDB(db);
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(
    dbPath(),
    JSON.stringify(normalized, null, 2),
    "utf8"
  );
  memory = clone(normalized);
  return normalized;
}

async function loadDB() {
  if (!supabase) {
    return localRead();
  }

  const out = emptyDB();

  for (const table of TABLES) {
    const { data, error } = await supabase
      .from(table)
      .select("*");

    if (error) throw error;
    out[table] = data || [];
  }

  return out;
}

async function replaceTable(table, rows) {
  if (!TABLES.includes(table)) {
    throw new Error("Tabela não permitida: " + table);
  }

  if (!Array.isArray(rows)) {
    throw new Error("Dados inválidos para " + table);
  }

  if (!supabase) {
    const db = await localRead();
    db[table] = clone(rows);
    await localWrite(db);
    return;
  }

  if (table === "app_settings") {
    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .neq("chave", "__never__");

    if (deleteError) throw deleteError;
  } else {
    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .not("id", "is", null);

    if (deleteError) throw deleteError;
  }

  if (rows.length) {
    const { error: insertError } = await supabase
      .from(table)
      .insert(rows);

    if (insertError) throw insertError;
  }
}

async function saveDB(db) {
  if (!validDB(db)) {
    throw new Error("Estrutura do banco inválida");
  }

  const normalized = normalizeDB(db);

  if (!supabase) {
    await localWrite(normalized);
  } else {
    for (const table of TABLES) {
      await replaceTable(table, normalized[table]);
    }
  }

  revision++;
  persistRevision();

  broadcast({
    type: "db-updated",
    revision,
    updatedAt: new Date().toISOString()
  });
}

function counts(db) {
  return Object.fromEntries(
    TABLES.map(table => [table, Array.isArray(db?.[table]) ? db[table].length : 0])
  );
}

function broadcast(payload) {
  const message = JSON.stringify(payload);

  for (const ws of wss.clients) {
    if (ws.readyState === 1) {
      ws.send(message);
    }
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: "/ws"
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    version: "ADO-core-1.0.0",
    supabase: hasSupabase,
    revision,
    tables: TABLES.length,
    now: new Date().toISOString()
  });
});

/*
 * Diagnóstico somente leitura.
 * Não grava, altera ou exclui dados.
 */
app.get("/api/diagnostico", async (_req, res) => {
  try {
    const db = await loadDB();

    res.json({
      ok: true,
      supabase: hasSupabase,
      revision,
      tables: TABLES,
      counts: counts(db)
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      supabase: hasSupabase,
      tables: TABLES,
      error: error.message
    });
  }
});

app.get("/api/db", async (_req, res) => {
  try {
    const db = await loadDB();

    res.json({
      ok: true,
      revision,
      db
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

app.put("/api/db", async (req, res) => {
  try {
    const baseRevision = Number(
      req.body?.baseRevision ??
      req.body?.baseRev ??
      revision
    );

    if (baseRevision !== revision) {
      return res.status(409).json({
        ok: false,
        error: "REVISION_CONFLICT",
        revision
      });
    }

    await saveDB(req.body?.db);

    res.json({
      ok: true,
      revision
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

app.put("/api/table/:table", async (req, res) => {
  try {
    const table = req.params.table;

    if (!TABLES.includes(table)) {
      return res.status(400).json({
        ok: false,
        error: "Tabela inválida"
      });
    }

    const baseRevision = Number(
      req.body?.baseRevision ?? revision
    );

    if (baseRevision !== revision) {
      return res.status(409).json({
        ok: false,
        error: "REVISION_CONFLICT",
        revision
      });
    }

    await replaceTable(table, req.body?.rows || []);

    revision++;
    persistRevision();

    broadcast({
      type: "db-updated",
      revision,
      table,
      updatedAt: new Date().toISOString()
    });

    res.json({
      ok: true,
      revision,
      table
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

app.post("/api/import", async (req, res) => {
  try {
    await saveDB(req.body?.db || req.body);

    res.json({
      ok: true,
      revision
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

app.get("/api/export", async (_req, res) => {
  try {
    const db = await loadDB();

    res.setHeader(
      "Content-Type",
      "application/json; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Banco_Obras_${new Date()
        .toISOString()
        .slice(0, 10)}.json"`
    );

    res.end(
      JSON.stringify(
        {
          schema: "acompanhamento-obras",
          version: "ADO-core-1.0.0",
          exportedAt: new Date().toISOString(),
          revision,
          db
        },
        null,
        2
      )
    );
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(ROOT, "painel_ado.html"));
});

try {
  revision =
    Number(fs.readFileSync(revisionPath(), "utf8")) || 0;
} catch {
  revision = 0;
}

server.listen(PORT, HOST, () => {
  const address = server.address();
  const actualPort = address && typeof address === "object" ? address.port : PORT;
  console.log(
    `Painel de Acompanhamento de Obras: http://localhost:${actualPort}`
  );
  console.log(`Núcleo ADO: ${TABLES.length} tabelas`);
  console.log(`Supabase: ${hasSupabase ? "conectado" : "não configurado"}`);
});

module.exports = { server };
