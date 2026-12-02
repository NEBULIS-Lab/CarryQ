import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { packRecordedDelivery } from "../web/scripts/pack-recorded-delivery.mjs";
import { decodeRecordedDelivery } from "../web/src/recordingTransport.js";

test("recorded delivery restores every geometry bit, face index, pose and camera mark", () => {
  const snapshot = new URL("../web/public/media/workcell.json.gz", import.meta.url);
  const json = gunzipSync(readFileSync(snapshot)).toString();
  const packed = packRecordedDelivery(JSON.parse(json));
  const restored = decodeRecordedDelivery(Uint8Array.from(packed).buffer);
  const restoreSnapshotFormat = (geometry) => {
    for (const attr of Object.values(geometry.data?.attributes || {})) {
      if (!(attr.array instanceof Float32Array)) continue;
      attr.base64 = Buffer.from(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength).toString("base64");
      delete attr.array;
    }
    const index = geometry.data?.index;
    if (index?.array) index.array = Array.from(index.array);
  };
  restored.object.geometries.forEach(restoreSnapshotFormat);
  for (const mesh of restored.meshes) for (const frame of mesh.geometryFrames) restoreSnapshotFormat(frame.geometry);
  assert.deepEqual(restored, JSON.parse(json));
});
