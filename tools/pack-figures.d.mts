export function packFigure(bytes: Uint8Array): { bytes: Uint8Array; dropped: string[]; already?: boolean };
export function compareFigures(before: Uint8Array, after: Uint8Array): { position: number; normal: number; weight: number; shade: number; other: number };
