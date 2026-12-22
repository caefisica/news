// Prints the outputs of the `changes` job in deploy.yml: the workers to deploy
// and whether to apply migrations. CHANGED is a JSON list of the path filters
// that matched. Without it, everything deploys.
const WORKERS = [
  { worker: "news", task: "deploy:news" },
  { worker: "news-ingest", task: "deploy:ingest" },
];

const changed: string[] | undefined = process.env.CHANGED && JSON.parse(process.env.CHANGED);
const selected = (name: string) => !changed || changed.includes(name);

console.log(`workers=${JSON.stringify(WORKERS.filter(({ worker }) => selected(worker)))}`);
console.log(`migrate=${selected("migrations")}`);
