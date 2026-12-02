import meshArchiveUrl from './generated/live-meshes.bin.gz?url';

function unpack(bytes) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0) !== 0x43514d50) throw new Error('Unknown mesh archive');
  const indexEnd = 8 + header.getUint32(4, true);
  const index = JSON.parse(new TextDecoder().decode(bytes.subarray(8, indexEnd)));
  const files = new Map();
  let offset = indexEnd;
  for (const [name, size] of index) {
    if (!Number.isSafeInteger(size) || size <= 0 || offset + size > bytes.length) {
      throw new Error('Invalid mesh member');
    }
    files.set(name, bytes.subarray(offset, offset + size));
    offset += size;
  }
  if (offset !== bytes.length) throw new Error('Incomplete mesh archive');
  return files;
}

async function download() {
  const res = await fetch(meshArchiveUrl);
  if (!res.ok) throw new Error('Mesh archive unavailable');
  // Some static hosts serve .gz as Content-Encoding: gzip, transparently
  // unpacking it in fetch. Either route yields the same bytes for MuJoCo.
  const blob = await res.blob();
  const signature = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const compressed = signature[0] === 0x1f && signature[1] === 0x8b;
  const decoded = compressed
    ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : await blob.arrayBuffer();
  return unpack(new Uint8Array(decoded));
}

let pending;
export async function loadPackedMesh(name) {
  if (typeof DecompressionStream === 'undefined') return null;
  // The library asks for every mesh in one Promise.all. Only keep this map
  // for the duration of that batch; the WASM filesystem owns each mesh next.
  if (!pending) {
    pending = download().catch(() => null).finally(() => { pending = undefined; });
  }
  const files = await pending;
  return files?.get(name) ?? null;
}
