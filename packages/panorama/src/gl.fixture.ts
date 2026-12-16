import { type Mock, vi } from "vitest";

/** WebGL's constants used by the renderer, with distinct values */
const CONSTANTS = {
  VERTEX_SHADER: 1,
  FRAGMENT_SHADER: 2,
  HIGH_FLOAT: 3,
  LINK_STATUS: 4,
  ARRAY_BUFFER: 5,
  STATIC_DRAW: 6,
  FLOAT: 7,
  TEXTURE0: 100,
  TEXTURE_2D: 8,
  TEXTURE_WRAP_S: 9,
  TEXTURE_WRAP_T: 10,
  CLAMP_TO_EDGE: 11,
  TEXTURE_MIN_FILTER: 12,
  TEXTURE_MAG_FILTER: 13,
  LINEAR: 14,
  RGB: 15,
  UNSIGNED_BYTE: 16,
  NO_ERROR: 0,
  OUT_OF_MEMORY: 17,
  TRIANGLES: 18,
  MAX_TEXTURE_SIZE: 19,
};

/** The context with its methods as mocks, given to the code by context() */
export type FakeGl = {
  [K in keyof WebGLRenderingContext]: WebGLRenderingContext[K] extends (
    ...args: never[]
  ) => unknown
    ? Mock
    : WebGLRenderingContext[K];
};

export const context = (gl: FakeGl) => gl as unknown as WebGLRenderingContext;

/**
 * A WebGL context recording its calls: each method a mock, those returning
 * an object returning a new one
 */
export function createFakeGl(): FakeGl {
  let lost = false;
  const loseContext = vi.fn(() => {
    lost = true;
  });
  const gl = {
    ...CONSTANTS,
    drawingBufferWidth: 800,
    drawingBufferHeight: 600,
    createShader: vi.fn(() => ({})),
    createProgram: vi.fn(() => ({})),
    createBuffer: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({})),
    getProgramParameter: vi.fn(() => true),
    getShaderPrecisionFormat: vi.fn(() => ({ precision: 23 })),
    getAttribLocation: vi.fn(() => 0),
    getUniformLocation: vi.fn((_program: unknown, name: string) => name),
    getParameter: vi.fn(() => 4096),
    getError: vi.fn(() => CONSTANTS.NO_ERROR),
    isContextLost: vi.fn(() => lost),
    getExtension: vi.fn(() => ({ loseContext })),
  };
  return new Proxy(gl, {
    get(target, key: string) {
      if (!(key in target)) {
        (target as Record<string, unknown>)[key] = vi.fn();
      }
      return (target as Record<string, unknown>)[key];
    },
  }) as unknown as FakeGl;
}
