// comprime un glb con meshopt sin tocar los nombres ni los atributos propios.
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [input, output] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const document = await io.read(input);
// las posiciones quedan en metros porque los sombreadores las leen; redondearlas alcanza para comprimir bien.
const GRID = { POSITION: 2 ** 15, TEXCOORD_0: 2 ** 14 };
const seen = new Set();
for (const mesh of document.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
  for (const [name, step] of Object.entries(GRID)) {
    const accessor = primitive.getAttribute(name);
    if (!accessor || seen.has(accessor) || !(accessor.getArray() instanceof Float32Array)) continue;
    seen.add(accessor);
    accessor.setArray(accessor.getArray().map((value) => Math.round(value * step) / step));
  }
}
await document.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^NORMAL$/, quantizeNormal: 10 }));
document.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, document);
