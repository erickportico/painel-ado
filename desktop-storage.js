const fs = require("fs");
const path = require("path");

function stableStoragePort(profileDir) {
  const configPath = path.join(profileDir, "ado-server-port.json");
  const valid = port => Number.isInteger(port) && port >= 1024 && port <= 65535;
  try {
    const { port } = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (valid(port)) return port;
  } catch { /* First launch or unreadable preference: inspect the previous origin. */ }

  let port = 38771;
  const storageDir = path.join(profileDir, "Local Storage", "leveldb");
  try {
    const files = fs.readdirSync(storageDir).filter(name => /\.(log|ldb)$/.test(name))
      .map(name => ({ file: path.join(storageDir, name), stat: fs.statSync(path.join(storageDir, name)) }))
      .filter(entry => entry.stat.isFile() && entry.stat.size <= 10 * 1024 * 1024)
      .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
    outer: for (const { file } of files) {
      const bytes = fs.readFileSync(file).toString("latin1");
      const origins = [...bytes.matchAll(/http:\/\/127\.0\.0\.1:(\d+)/g)].reverse();
      for (const match of origins) {
        // Only inspect origin/key names. No values are copied, logged, or exported.
        const key = bytes.slice(match.index, match.index + 100);
        const candidate = Number(match[1]);
        if (valid(candidate) && (key.includes("ado_sb_url") || key.includes("ado_local"))) {
          port = candidate;
          break outer;
        }
      }
    }
  } catch { /* New or compressed LevelDB metadata: use the documented default. */ }
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify({ port }) + "\n", "utf8");
  return port;
}

module.exports = { stableStoragePort };
