import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync, gunzipSync } from "node:zlib";

// Put equal byte positions together so gzip can reuse patterns across vertices.
function bytePlanes(bytes, stride) {
  const result = Buffer.allocUnsafe(bytes.length);
  let target = 0;
  for (let lane = 0; lane < stride; lane++) {
    for (let i = lane; i < bytes.length; i += stride) result[target++] = bytes[i];
  }
  return result;
}

export function packRecordedDelivery(recording) {
  const chunks = [];
  let offset = 0;
  function store(bytes) {
    const range = [offset, bytes.length];
    chunks.push(bytes);
    offset += bytes.length;
    return range;
  }

  function encodeGeometry(geometry) {
    for (const attr of Object.values(geometry.data?.attributes || {})) {
      if (attr.type !== "Float32Array" || !attr.base64) continue;
      const source = Buffer.from(attr.base64, "base64");
      const stride = attr.itemSize * 4;
      const count = source.length / stride;
      delete attr.base64;
      const rows = new Map();
      const references = new Uint32Array(count);
      for (let i = 0; i < count; i++) {
        const key = source.toString("latin1", i * stride, (i + 1) * stride);
        if (!rows.has(key)) rows.set(key, rows.size);
        references[i] = rows.get(key);
      }
      const width = rows.size <= 256 ? 1 : 2;
      if (count < 512 || rows.size > 65536 || rows.size * stride + count * width >= source.length) {
        attr.values = store(source);
        continue;
      }
      const unique = Buffer.from([...rows.keys()].join(""), "latin1");
      const refs = Buffer.allocUnsafe(count * width);
      for (let i = 0; i < count; i++) refs.writeUIntLE(references[i], i * width, width);
      attr.values = store(bytePlanes(unique, stride));
      attr.refs = [...store(bytePlanes(refs, width)), width];
    }

    const index = geometry.data?.index;
    if (index?.type === "Uint16Array" || index?.type === "Uint32Array") {
      const width = index.type === "Uint16Array" ? 2 : 4;
      const data = Buffer.allocUnsafe(index.array.length * width);
      for (let i = 0; i < index.array.length; i++) data.writeUIntLE(index.array[i], i * width, width);
      index.values = store(bytePlanes(data, width));
      delete index.array;
    }
  }
  recording.object.geometries.forEach(encodeGeometry);
  for (const mesh of recording.meshes) for (const frame of mesh.geometryFrames) encodeGeometry(frame.geometry);
  const json = Buffer.from(JSON.stringify(recording));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(json.length);
  return Buffer.concat([header, json, ...chunks]);
}

export async function writeRecordedDelivery() {
  const source = new URL("../public/media/workcell.json.gz", import.meta.url);
  const folder = new URL("../src/generated/", import.meta.url);
  const recording = JSON.parse(gunzipSync(await readFile(source)));
  const packed = gzipSync(packRecordedDelivery(recording), { level: 9 });
  await mkdir(folder, { recursive: true });
  await writeFile(new URL("recorded-workcell.bin.gz", folder), packed);
}
