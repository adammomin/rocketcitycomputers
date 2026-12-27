// Run locally. The generated SQL contains a password verifier, never plaintext.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
const input = readFileSync("admincredential.txt", "utf8");
const email = input
  .match(/^Admin Email\/Username: (.+)$/m)?.[1]
  .trim()
  .toLowerCase();
const password = input.match(/^Password: (.+)$/m)?.[1];
if (
  !email ||
  !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$/.test(email) ||
  email.length > 254 ||
  !password ||
  password.length < 14
)
  throw Error(
    "Check Admin Email/Username and Password (14+ characters) in the ignored credential file.",
  );
const salt = randomBytes(16).toString("hex");
const digest = scryptSync(password, salt, 64).toString("hex");
mkdirSync(".local", { recursive: true });
writeFileSync(
  ".local/setup-inventory.sql",
  readFileSync("inventory.sql", "utf8") +
    "\nINSERT INTO rcc_admins(email,salt,digest,active) VALUES ('" +
    email +
    "','" +
    salt +
    "','" +
    digest +
    "',1);\n",
  { mode: 0o600 },
);
console.log(
  "Prepared .local/setup-inventory.sql for initial import. Existing accounts cannot be overwritten.",
);
