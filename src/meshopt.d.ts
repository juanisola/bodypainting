/** three trae este modulo sin tipos: solo se declara lo que se usa. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    readonly ready: Promise<void>;
    simplify(
      indices: Uint32Array, positions: Float32Array, stride: number, targetIndexCount: number, targetError: number,
    ): [indices: Uint32Array, error: number];
  };
}
