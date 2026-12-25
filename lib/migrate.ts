import { createHash } from "node:crypto";
import type { State } from "./db.ts";
import { seed } from "./seed.ts";
// Only replace byte-identical original fixtures that have never been ordered.
const previous: string[] = [
  "276b6842b2544bce0f76ede29a917b2512142bdb58d35ccb901e2556967dcb30",
  "0c54a6f099b706a07881f8e45bf7a4b97d8d5990d9c9c240f90d1e735f59a5a3",
  "3ba5b2500fe3a99fc2fd3393573cea19fb3f56bfebc72a3764e01dadb81bc5b0",
  "98c1fe832ee95f74848533a236ea849f77bd01588ee0ad3df6e5b3aa4dab87b9",
  "678afb704934e1a667b516e8649f1ffd1d242d49a2ad5abe2fa3ee0c1b840395",
  "ebaf6fd690357323edc06cbf95ac5c394b8b3667d6e2ab650815d0124521aff7",
  "38d74cb7511d08a3b3398339763ce88db2a72b7542c1dd89f33d7e869b630849",
  "30f98174f12b152266b2a1361ead13424dc2a674e98253dcf7754715e5934a91",
  "75dbb148d38a84fd60ed2085b57e50dc5c2c7acf9a9c585900d1735d3f537fa1",
  "abe5156511c88ea93d58da5dfb667838b35da320dea48313a29530ef8f25f8dc",
  "3fde82fd37616f6c3292abf8e3ce1e6ba7906cb5bdf9b6d8f8360d7153510ed5",
  "6b9b314aafa90ef4037a288a483e6254265e8f1383f5e67c0f388ca022d387dc",
];
export function migrate(s: State) {
  if (s.catalogVersion === 2) return;
  const keep = s.units.filter(
    (u) =>
      s.orders.some((o) => o.lines.some((l) => l.id === u.id)) ||
      !previous.includes(
        createHash("sha256").update(JSON.stringify(u)).digest("hex"),
      ),
  );
  s.units = [
    ...keep,
    ...seed().filter(
      (u) => !keep.some((x) => x.id === u.id || x.serial === u.serial),
    ),
  ];
  const lot = s.lots.find((l) => l.id === "SAMPLE");
  if (lot && !keep.some((x) => x.lot === "SAMPLE"))
    lot.expenses = [
      s.units
        .filter((x) => x.lot === "SAMPLE")
        .reduce((a, u) => a + u.cost * u.qty, 0),
      0,
      0,
      0,
      0,
    ];
  s.catalogVersion = 2;
}
