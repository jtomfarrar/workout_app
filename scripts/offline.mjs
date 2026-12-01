import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
// Encode the two manifest sizes from the same simple dumbbell geometry as the SVG.
function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data]);
  let crc = -1;
  for (const b of payload) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const len = Buffer.alloc(4),
    sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  sum.writeUInt32BE((crc ^ -1) >>> 0);
  return Buffer.concat([len, payload, sum]);
}
for (const size of [192, 512]) {
  const stride = 1 + 3 * size,
    raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const xx = (x / size) * 64,
        yy = (y / size) * 64;
      const mark = [
        [10, 24, 7, 16],
        [18, 18, 7, 28],
        [25, 29, 14, 6],
        [39, 18, 7, 28],
        [47, 24, 7, 16],
      ].some(([a, b, w, h]) => xx >= a && xx < a + w && yy >= b && yy < b + h);
      raw.set(mark ? [255, 244, 230] : [135, 51, 12], y * stride + 1 + 3 * x);
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  await writeFile(
    "dist/icon-" + size + ".png",
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}
const files = [];
async function walk(dir) {
  for (const f of await readdir("dist/" + dir, { withFileTypes: true })) {
    const path = dir + f.name;
    if (f.isDirectory()) await walk(path + "/");
    else if (path !== "sw.js") files.push(path);
  }
}
await walk("");
files.sort();
const hash = createHash("sha256"),
  template = await readFile("scripts/worker.js", "utf8");
hash.update(template);
for (const f of files) {
  hash.update(f);
  hash.update(await readFile("dist/" + f));
}
await writeFile(
  "dist/sw.js",
  template
    .replace("__VERSION__", hash.digest("hex").slice(0, 16))
    .replace('"__FILES__"', JSON.stringify(files)),
);
