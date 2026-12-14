// Serves the docs stage and the freshly built script bundle (packages/webplayer-script/dist).
import { createServer } from "node:http";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const dist = path.resolve(here, "../../../packages/webplayer-script/dist");
const port = Number(process.env.DOCS_STAGE_PORT ?? 4195);

/** The newest bundle-<version>.js: run `pnpm build` first. */
function bundlePath() {
  const files = readdirSync(dist).filter(f => /^bundle-.+\.js$/.test(f));
  if (!files.length)
    throw new Error(`No bundle in ${dist}: run pnpm build first`);
  return path.join(
    dist,
    files.sort(
      (a, b) =>
        statSync(path.join(dist, b)).mtimeMs -
        statSync(path.join(dist, a)).mtimeMs
    )[0]
  );
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/bundle.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(readFileSync(bundlePath()));
  }
  if (url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(readFileSync(path.join(here, "stage.html")));
  }
  res.writeHead(404).end();
}).listen(port, () => console.log(`docs stage on http://localhost:${port}`));
