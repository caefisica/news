// Fails when the next call of a yearly programme can be out, so its dates in
// the list need an update.
import { programsToRenew } from "../packages/feeds/src/kinds/programs/index";
import { programs } from "../packages/feeds/src/kinds/programs/list";

const today = new Date().toISOString().slice(0, 10);
const due = programsToRenew(programs, today);

for (const { name, host, link } of due) {
  console.error(`::error::${name} · ${host}: read the new dates at ${link}`);
}
if (due.length) process.exit(1);
console.log(`The dates of all ${programs.length} programmes are current.`);
