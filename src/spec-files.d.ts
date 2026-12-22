/** The one Node function the specs use to read shipped asset files; the project does not install @types/node. */
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
}
