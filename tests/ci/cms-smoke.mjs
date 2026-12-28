// Uses the CMS the way an editor would, against the built image in CI: first account, login,
// event, image upload, delete. Runs inside the app container (see ci.yml). It creates the
// first admin account, so never point it at a real stage.
import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";

const API = "http://127.0.0.1:3000/payload/api";
const BUCKET = `${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}`;
const PREFIX = process.env.S3_PREFIX;
const user = { email: "ci@example.com", password: "ci-throwaway-password" };

async function call(method, path, { token, json, form, expect = 200 } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(token && { Authorization: `JWT ${token}` }),
      ...(json && { "Content-Type": "application/json" }),
    },
    body: json ? JSON.stringify(json) : form,
  });
  const text = await res.text();
  assert.equal(res.status, expect, `${method} ${path}: ${res.status} ${text.slice(0, 800)}`);
  console.log(`ok: ${method} ${path} ${res.status}`);
  return JSON.parse(text);
}

/** A real, plain PNG, large enough that every configured image size gets generated. */
function png(width, height) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((width * 3 + 1) * height))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function upload() {
  const form = new FormData();
  form.set("file", new Blob([png(2000, 1200)], { type: "image/png" }), "ci test.png");
  // The prefix is an attack: it must be ignored, or anyone could write into the label's files.
  form.set("_payload", JSON.stringify({ alt: "CI", prefix: "releases" }));
  return form;
}

await call("POST", "/users/first-register", { json: { ...user, role: "admin" } });
const second = { email: "second@example.com", password: user.password };
await call("POST", "/users/first-register", { json: second, expect: 403 });
const { token } = await call("POST", "/users/login", { json: user });

// A name and a date are all an editor has to enter; the CMS works out the rest.
const event = { title: "Frühlingsfest @ Café", date: "2024-03-20T12:00:00.000Z" };
const created = await call("POST", "/events", { token, json: event, expect: 201 });
assert.equal(created.doc.slug, "fruehlingsfest-cafe");
assert.equal(created.doc.status, "past");
const next = { ...event, date: "2099-03-20T12:00:00.000Z" };
const repeated = await call("POST", "/events", { token, json: next, expect: 201 });
assert.equal(repeated.doc.slug, "fruehlingsfest-cafe-2099-03-20");
assert.equal(repeated.doc.status, "upcoming");
const cancel = { status: "cancelled", ticketUrl: "" };
const cancelled = await call("PATCH", `/events/${repeated.doc.id}`, { token, json: cancel });
assert.equal(cancelled.doc.status, "cancelled");
assert.equal(cancelled.doc.slug, repeated.doc.slug);
const badLink = { ticketUrl: "tickets" };
await call("PATCH", `/events/${created.doc.id}`, { token, json: badLink, expect: 400 });

await call("POST", "/media", { form: upload(), expect: 403 });
const { doc } = await call("POST", "/media", { token, form: upload(), expect: 201 });
assert.equal(doc.prefix, PREFIX);

const files = [doc, doc.sizes.thumbnail, doc.sizes.card, doc.sizes.hero];
for (const { filename, url } of files) {
  const path = `${PREFIX}/${encodeURIComponent(filename)}`;
  assert.equal(url, `https://cdn.crimsonc9.com/${path}`);
  assert.equal((await fetch(`${BUCKET}/${path}`)).status, 200, `not in the bucket: ${path}`);
}
console.log("ok: original and all sizes are in the bucket, URLs point at the CDN");

const again = await call("POST", "/media", { token, form: upload(), expect: 201 });
assert.notEqual(again.doc.filename, doc.filename);
await call("DELETE", `/media/${again.doc.id}`, { token });
console.log("ok: a second upload of the same name does not replace the first");

// Two names in one slot are a B2B.
const resident = { name: "Resident", slug: "resident" };
const artist = await call("POST", "/artists", { token, json: resident, expect: 201 });
const lineup = [{ artists: [artist.doc.id], guestName: "Guest" }];
await call("PATCH", `/events/${created.doc.id}`, { token, json: { lineup } });
const withLineup = await call("GET", `/events/${created.doc.id}?depth=1`, { token });
assert.equal(withLineup.lineup[0].artists[0].name, "Resident");
assert.equal(withLineup.lineup[0].guestName, "Guest");

// The way an editor adds a cover: the event keeps pointing at the image after a reload.
await call("PATCH", `/events/${created.doc.id}`, { token, json: { coverImage: doc.id } });
const withCover = await call("GET", `/events/${created.doc.id}?depth=1`, { token });
assert.equal(withCover.coverImage.url, doc.url);

const renamed = { alt: "CI 2", prefix: "releases" };
const updated = await call("PATCH", `/media/${doc.id}`, { token, json: renamed });
assert.equal(updated.doc.prefix, PREFIX);

await call("DELETE", `/media/${doc.id}`, { token });
for (const { filename } of files) {
  const path = `${PREFIX}/${encodeURIComponent(filename)}`;
  assert.equal((await fetch(`${BUCKET}/${path}`)).status, 404, `still in the bucket: ${path}`);
}
console.log("ok: deleting the entry removed every file");
