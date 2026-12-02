// The payload starts with the JSON length and scene metadata, then the original
// float/element buffers. References identify repeated *bit-identical* vertices.
function restoreBytePlanes(bytes, stride) {
  const result = new Uint8Array(bytes.length);
  let source = 0;
  for (let lane = 0; lane < stride; lane++) {
    for (let i = lane; i < result.length; i += stride) result[i] = bytes[source++];
  }
  return result;
}

export function decodeRecordedDelivery(buffer) {
  const jsonLength = new DataView(buffer).getUint32(0, true);
  const recording = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, jsonLength)));
  const bytesAt = ([offset, length]) => new Uint8Array(buffer, 4 + jsonLength + offset, length);

  function decodeGeometry(geometry) {
    for (const attr of Object.values(geometry.data?.attributes || {})) {
      if (!attr.values) continue;
      const values = bytesAt(attr.values);
      delete attr.values;
      if (!attr.refs) {
        attr.array = new Float32Array(values.slice().buffer); // File offsets may be unaligned.
        continue;
      }
      const width = attr.refs[2];
      const refs = restoreBytePlanes(bytesAt(attr.refs), width);
      const ids = width === 1 ? refs : new Uint16Array(refs.buffer);
      delete attr.refs;
      const size = attr.itemSize;
      const table = new Uint32Array(restoreBytePlanes(values, size * 4).buffer);
      const words = new Uint32Array(ids.length * size);
      for (let i = 0; i < ids.length; i++) {
        for (let k = 0; k < size; k++) words[i * size + k] = table[ids[i] * size + k];
      }
      attr.array = new Float32Array(words.buffer);
    }
    const index = geometry.data?.index;
    if (index?.values) {
      const Type = index.type === "Uint16Array" ? Uint16Array : Uint32Array;
      index.array = new Type(restoreBytePlanes(bytesAt(index.values), Type.BYTES_PER_ELEMENT).buffer);
      delete index.values;
    }
  }
  recording.object.geometries.forEach(decodeGeometry);
  for (const mesh of recording.meshes) for (const frame of mesh.geometryFrames) decodeGeometry(frame.geometry);
  return recording;
}

export async function loadRecordedDelivery(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Unable to load recorded workcell: " + response.status);
  const file = new Uint8Array(await response.arrayBuffer());
  // Some servers apply Content-Encoding to .gz files and the browser unwraps it.
  const compressed = file[0] === 0x1f && file[1] === 0x8b;
  const buffer = compressed
    ? await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
    : file.buffer;
  signal.throwIfAborted();
  return decodeRecordedDelivery(buffer);
}
