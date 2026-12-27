import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, cpSync, writeFileSync, mkdtempSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";

// Use throwaway ports, accounts, storage and a fresh private key, never the configured store.
async function localPort() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.on("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
const pbPort = await localPort(),
  webPort = await localPort();
const key = () => randomBytes(32).toString("hex");
const env = {
  ...process.env,
  RCC_BACKEND: "pocketbase",
  RCC_STORE_KEY: key(),
  RCC_STORE_URL: "http://127.0.0.1:" + pbPort,
  RCC_ORIGIN: "http://127.0.0.1:" + webPort,
  NEXT_PUBLIC_PAYMENTS_ENABLED: "false",
  PAYPAL_CLIENT_SECRET: "",
  PAYPAL_ENVIRONMENT: "sandbox",
  RCC_TEST_DB: "",
};
const password = key();
mkdirSync(".local", { recursive: true });
const dir = mkdtempSync(".local/inventory-test-");
cpSync("pb_migrations", dir + "/migrations", { recursive: true });
writeFileSync(
  dir + "/migrations/1780000002_fixture.js",
  `migrate(app=>{
 for(const role of ["active","inactive"]){
 const user=new Record(app.findCollectionByNameOrId("inventory_admins"))
 user.set("email",role+"@example.test")
 user.set("password",$os.getenv("QA_PASSWORD"))
 user.set("active",role==="active")
 user.set("verified",true)
 app.save(user)
 }
})`,
);
const servers = [];
async function launch(bin, args, url, extra = {}) {
  const child = spawn(bin, args, {
    env: { ...env, ...extra },
    windowsHide: true,
    stdio: "ignore",
  });
  servers.push(child);
  let startupError;
  child.on("error", (err) => {
    startupError = err;
  });
  for (let i = 0; i < 80; i++) {
    if (startupError) throw startupError;
    if (child.exitCode !== null) throw Error("Unable to start " + bin);
    if (
      await fetch(url, { signal: AbortSignal.timeout(1500) })
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await delay(250);
  }
  throw Error("Startup timed out for " + bin);
}
try {
  if (process.env.MARIADB_BIN) {
    const { fixture } = await import("./mysql-fixture.mjs");
    await fixture(env, password, pbPort, dir, servers);
  } else
    await launch(
      process.env.POCKETBASE_BIN || ".local/pb0406/pocketbase.exe",
      [
        "serve",
        "--http=127.0.0.1:" + pbPort,
        "--dir=" + dir + "/data",
        "--hooksDir=pb_hooks",
        "--migrationsDir=" + dir + "/migrations",
        "--dev=false",
      ],
      env.RCC_STORE_URL + "/api/health",
      { QA_PASSWORD: password },
    );
  await launch(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(webPort),
    ],
    env.RCC_ORIGIN + "/admin/items",
  );
  const test = spawn(process.execPath, ["scripts/verify-inventory.mjs"], {
    env: { ...env, QA_PASSWORD: password },
    windowsHide: true,
    stdio: "inherit",
  });
  process.exitCode = await new Promise((resolve) =>
    test.on("exit", (code) => resolve(code ?? 1)),
  );
} finally {
  for (const server of servers) server.kill();
}
