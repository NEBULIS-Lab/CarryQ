import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

// Keep the original OBJ/STL bytes in MuJoCo's virtual filesystem. An index
// of member lengths precedes the payload, so the browser only inflates once.
export async function packLiveMeshes() {
  const source = new URL('../public/franka/assets/', import.meta.url);
  const output = new URL('../src/generated/', import.meta.url);
  const files = (await readdir(source)).filter(name => /\.(obj|stl)$/.test(name)).sort();
  const payload = await Promise.all(files.map(name => readFile(new URL(name, source))));
  const entries = files.map((name, i) => ['assets/' + name, payload[i].length]);
  const index = Buffer.from(JSON.stringify(entries));
  const header = Buffer.alloc(8);
  header.write('CQMP');
  header.writeUInt32LE(index.length, 4);
  const archive = gzipSync(Buffer.concat([header, index, ...payload]), { level: 9 });
  await mkdir(output, { recursive: true });
  await writeFile(new URL('live-meshes.bin.gz', output), archive);
}
