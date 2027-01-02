import * as THREE from 'three';

const DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';

/**
 * three calcula el brillo de cada luz puntual en cada pixel aunque no le llegue nada,
 * y casi siempre hay varias apagadas o lejos. saltearlas da la misma imagen con menos cuentas.
 */
export function skipUnlitPointLights(): void {
  const chunks = THREE.ShaderChunk as Record<string, string>;
  const source = chunks.lights_fragment_begin;
  // el primer calculo despues de leer una luz puntual es el suyo.
  const point = source.indexOf('getPointLightInfo( pointLight');
  const call = point < 0 ? -1 : source.indexOf(DIRECT, point);
  if (call < 0 || source.includes('if ( directLight.visible ) RE_Direct')) return;
  chunks.lights_fragment_begin = `${source.slice(0, call)}if ( directLight.visible ) ${source.slice(call)}`;
}
