import fs from "node:fs";
import path from "node:path";

const gnoPath = path.resolve(process.cwd(), "realm/vaultflow.gno");
const tsPath = path.resolve(process.cwd(), "src/lib/realmSource.ts");

const gnoRaw = fs.readFileSync(gnoPath, "utf8").trim();
const tsRaw = fs.readFileSync(tsPath, "utf8");

const match = tsRaw.match(/export const VAULTFLOW_GNO_SOURCE = `([\s\S]*?)`;/);
if (!match) {
  console.error("ERROR: Could not locate VAULTFLOW_GNO_SOURCE in src/lib/realmSource.ts");
  process.exit(1);
}

const tsUnescaped = match[1].replace(/\\n/g, "\n").trim();
const normalize = (s) => s.replace(/`/g, "").replace(/\r\n/g, "\n").trim();

if (normalize(gnoRaw) !== normalize(tsUnescaped)) {
  console.error("ERROR: realm/vaultflow.gno and src/lib/realmSource.ts are OUT OF SYNC!");
  process.exit(1);
}

console.log("OK: realm/vaultflow.gno and src/lib/realmSource.ts are 100% synchronized.");
