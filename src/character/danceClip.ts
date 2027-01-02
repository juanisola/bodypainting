import * as THREE from 'three';
import { HAND_SIZE } from './motion/handCapture';
import { BONE_NAMES } from './skeletonSpec';

const FRAME_RATE = 30;
/** cada cuadro guarda un giro por hueso, la posicion de la cadera y los dedos de las dos manos, en enteros de dos bytes. */
const HANDS_AT = BONE_NAMES.length * 4 + 3;
const FRAME_SIZE = HANDS_AT + HAND_SIZE * 2;
const TURN_SCALE = 1 / 32767;
const METER_SCALE = 1 / 8192;

/** arma el baile del ascensor como una captura mas, igual que el paso y la carrera. */
export async function loadDance(url: string): Promise<THREE.AnimationClip> {
  const response = await fetch(url);
  const data = new Int16Array(await response.arrayBuffer());
  const frames = data.length / FRAME_SIZE;
  const times = Float32Array.from({ length: frames }, (_, frame) => frame / FRAME_RATE);
  const channel = (offset: number, size: number, scale: number): Float32Array =>
    Float32Array.from({ length: frames * size }, (_, i) => data[Math.floor(i / size) * FRAME_SIZE + offset + (i % size)] * scale);
  const tracks: THREE.KeyframeTrack[] = BONE_NAMES.map((name, index) =>
    new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, channel(index * 4, 4, TURN_SCALE)));
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, channel(BONE_NAMES.length * 4, 3, METER_SCALE)));
  tracks.push(new THREE.NumberKeyframeTrack('hands', times, channel(HANDS_AT, HAND_SIZE * 2, METER_SCALE)));
  return new THREE.AnimationClip('dance', (frames - 1) / FRAME_RATE, tracks);
}
