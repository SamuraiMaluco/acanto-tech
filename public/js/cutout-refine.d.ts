// Tipos do módulo compartilhado de refinamento (public/js/cutout-refine.js), usado também pelo servidor.
export type PaintStroke = { m: 'e' | 'r'; r: number; h: number; p: number[] };
export type PaintData = { w: number; h: number; strokes: PaintStroke[] };
export type RefineOptions = { feather?: number; shrink?: number; smooth?: number; decontam?: number; specks?: number };
export type Layers = { w: number; h: number; E: Uint8Array; R: Uint8Array };
export type Speck = { id: number; area: number; x: number; y: number; w: number; h: number };
type Pixels = ArrayLike<number> & { length: number };
declare const api: {
  LIMITS: { shrink: number; smooth: number; decontam: number; specks: number; strokes: number; points: number; totalPoints: number; radius: number };
  normalize(o: RefineOptions): Required<RefineOptions>;
  refine(px: Pixels, cover: Pixels, w: number, h: number, bg: number[] | null, opts: RefineOptions, scale?: number, keep?: boolean): { rgba: Uint8ClampedArray; specks: { count: number; pixels: number; list: Speck[]; mask: Uint8Array } };
  findSpecks(alpha: Pixels, w: number, h: number, level: number): { count: number; pixels: number; list: Speck[]; mask: Uint8Array };
  edt(seeds: Pixels, w: number, h: number): Float32Array;
  blur(src: Pixels, w: number, h: number, sigma: number): Float32Array;
  layers(w: number, h: number): Layers;
  dab(L: Layers, mode: 'e' | 'r', cx: number, cy: number, radius: number, hard: number): number[] | null;
  walker(L: Layers, stroke: PaintStroke, scale: number, onDab?: (bb: number[]) => void): (x: number, y: number) => void;
  paint(L: Layers, data: PaintData | null | undefined): Layers;
  compose(auto: Pixels, photo: Pixels, L: Layers, out: Uint8ClampedArray, rect?: number[]): Uint8ClampedArray;
  validPaint(p: unknown): boolean;
};
export default api;
