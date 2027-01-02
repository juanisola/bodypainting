import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** los dos primeros bytes de cualquier archivo gzip. */
const GZIP_MARK = [0x1f, 0x8b] as const;

/** las mallas viajan comprimidas con meshopt; en el archivo unico llevan ademas gzip para que pese menos. */
export async function loadModel(url: string): Promise<GLTF> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`no se pudo descargar ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const isZipped = GZIP_MARK.every((value, index) => bytes[index] === value);
  const model = isZipped ? gunzipSync(bytes) : bytes;
  return loader.parseAsync(model.buffer as ArrayBuffer, '');
}
