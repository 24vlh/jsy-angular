import { fork } from "node:child_process";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
};
export function dispatch(database, command) {
  return new Promise((resolve) => {
    const child = fork(new URL("./worker.mjs", import.meta.url), [database], {
      execArgv: [],
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    });
    const timer = setTimeout(() => child.kill(), 10000);
    child.once("message", (reply) => resolve(reply));
    child.once("error", () => {
      clearTimeout(timer);
      resolve({ status: "unavailable" });
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ status: code === 75 ? "interrupted" : "unavailable" });
    });
    child.send(command, (error) => {
      if (error) resolve({ status: "unavailable" });
    });
  });
}

// Serve only the built app. No database or project file is a web asset.
export async function serve({ output, database, port = 0 }) {
  const assets = new Map();
  for (const name of await readdir(output, { recursive: true })) {
    const type = mime[extname(name)];
    if (type)
      assets.set(`/${name.replaceAll("\\", "/")}`, {
        type,
        bytes: await readFile(join(output, name)),
      });
  }
  if (!assets.has("/index.html")) throw new Error("Build the disk pilot first");
  let active = 0;
  const host = createServer(async (req, res) => {
    const address = `127.0.0.1:${host.address().port}`;
    const finish = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    };
    if (req.headers.host !== address) return finish(403, { status: "denied" });
    if (req.method === "GET") {
      const file = assets.get(req.url === "/" ? "/index.html" : req.url);
      if (!file) return finish(404, { status: "missing" });
      res.writeHead(200, {
        "Content-Type": file.type,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'",
      });
      return res.end(file.bytes);
    }
    if (
      req.method !== "POST" ||
      req.url !== "/connector" ||
      req.headers.origin !== `http://${address}` ||
      req.headers["content-type"] !== "application/json"
    )
      return finish(403, { status: "denied" });
    if (active >= 8) return finish(503, { status: "unavailable" });
    active++;
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return finish(413, { status: "invalid" });
      }
      const result = await dispatch(database, JSON.parse(body));
      return finish(
        result.status === "invalid" ? 400 : result.status === "conflict" ? 409 : 200,
        result,
      );
    } catch (error) {
      return finish(error instanceof SyntaxError ? 400 : 503, {
        status: error instanceof SyntaxError ? "invalid" : "unavailable",
      });
    } finally {
      active--;
    }
  });
  return new Promise((resolve, reject) => {
    host.once("error", reject);
    host.listen(port, "127.0.0.1", () => resolve(host));
  });
}

if (import.meta.main) {
  const data = resolve("projects/disk-pilot/.data");
  await mkdir(data, { recursive: true, mode: 0o700 });
  await serve({
    output: resolve("dist/disk-pilot/browser"),
    database: join(data, "connector.sqlite"),
    port: 4211,
  });
  console.log("Disk recovery simulation at http://127.0.0.1:4211/");
}
