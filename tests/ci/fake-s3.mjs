// A stand-in for R2 in CI: keeps what is PUT, hands it back on GET, forgets it on DELETE.
// Signatures are not checked, so this proves which files go where, not that a token works.
import { createServer } from "node:http";

const objects = new Map();

createServer(async (req, res) => {
  const key = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (req.method === "PUT") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    objects.set(key, { body: Buffer.concat(chunks), type: req.headers["content-type"] });
    console.log("PUT", key);
    res.setHeader("ETag", '"fake"').end();
  } else if (req.method === "DELETE") {
    objects.delete(key);
    console.log("DELETE", key);
    res.writeHead(204).end();
  } else if (objects.has(key)) {
    const { body, type } = objects.get(key);
    res.writeHead(200, { "content-type": type ?? "application/octet-stream" }).end(body);
  } else {
    res.writeHead(404).end();
  }
}).listen(9000, "0.0.0.0", () => console.log("fake s3 ready"));
