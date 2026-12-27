import { spawn, execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";
export async function fixture(env, password, port, dir, servers) {
  const bin = resolve(process.env.MARIADB_BIN);
  const datadir = resolve(dir, "data");
  const secret = randomBytes(24).toString("hex");
  execFileSync(
    resolve(bin, "mariadb-install-db.exe"),
    ["--datadir=" + datadir, "--password=" + secret],
    { windowsHide: true, stdio: "ignore" },
  );
  const db = spawn(
    resolve(bin, "mariadbd.exe"),
    [
      "--no-defaults",
      "--datadir=" + datadir,
      "--bind-address=127.0.0.1",
      "--port=" + port,
      "--console",
    ],
    { windowsHide: true, stdio: "inherit" },
  );
  servers.push(db);
  let c;
  for (let i = 0; i < 80 && !c; i++) {
    await wait(250);
    c = await mysql
      .createConnection({
        host: "127.0.0.1",
        port,
        user: "root",
        password: secret,
      })
      .catch(() => null);
  }
  if (!c) throw Error("Unable to start isolated MariaDB");
  try {
    await c.query("CREATE DATABASE inventory_qa");
    await c.query("USE inventory_qa");
    for (const statement of readFileSync("inventory.sql", "utf8").split(";"))
      if (statement.trim()) await c.query(statement);
    for (const role of ["active", "inactive"]) {
      const salt = randomBytes(16).toString("hex");
      await c.execute("INSERT INTO rcc_admins VALUES(?,?,?,?)", [
        role + "@example.test",
        salt,
        scryptSync(password, salt, 64).toString("hex"),
        role === "active",
      ]);
    }
    Object.assign(env, {
      RCC_BACKEND: "",
      DATABASE_URL:
        "mysql://root:" + secret + "@127.0.0.1:" + port + "/inventory_qa",
      MYSQL_HOST: "127.0.0.1",
      MYSQL_USER: "root",
      MYSQL_PASSWORD: secret,
      MYSQL_DATABASE: "inventory_qa",
      MYSQL_PORT: String(port),
      MYSQL_SSL: "false",
    });
  } finally {
    await c.end();
  }
}
