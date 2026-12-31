import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = process.argv[2] || path.join(root, "data", "events.json");
const corePath = path.join(root, "assets", "shared", "core.js");
const core = fs.readFileSync(corePath, "utf8");
vm.runInThisContext(core, { filename: "core.js" });

const raw = fs.readFileSync(target);
const payload = JSON.parse(raw.toString("utf8"));
// generated_at from events-plugin PR A (main 93d75c318edb88089c6478a194156ead598f5691)
const bundledGeneratedAt = "2026-12-30T13:39:04+03:00";

if (raw.byteLength > 3 * 1024 * 1024) {
  console.error("public events.json is larger than 3 MB");
  process.exit(1);
}
if (raw.byteLength > 2 * 1024 * 1024) {
  console.warn("public events.json is larger than 2 MB");
}
if (!isValidRemotePayload(payload)) {
  console.error("public events.json failed isValidRemotePayload");
  process.exit(1);
}
const remoteAt = Date.parse(String(payload.generated_at || ""));
const bundledAt = Date.parse(bundledGeneratedAt);
if (!Number.isFinite(remoteAt) || remoteAt < bundledAt) {
  console.error("public generated_at is older than bundled data from PR A");
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, bytes: raw.byteLength, events: payload.events.length }));
