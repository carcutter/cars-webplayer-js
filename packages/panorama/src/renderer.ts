import { toRadians, type View } from "./camera";

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_position;
void main() {
  v_position = a_position;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

/**
 * For each pixel, the ray of the camera through it (rectilinear projection),
 * turned by the pitch then the yaw, gives the longitude and latitude to read
 * in the equirectangular image. The image is in one texture, or in two halves
 * (left and right) when wider than the GPU allows.
 */
const fragmentShader = (precision: "highp" | "mediump") => `
precision ${precision} float;
uniform sampler2D u_left;
uniform sampler2D u_right;
uniform bool u_split;
uniform vec2 u_scale;
uniform float u_yaw;
uniform float u_pitch;
varying vec2 v_position;
const float PI = 3.141592653589793;
void main() {
  vec3 ray = vec3(v_position * u_scale, 1.0);
  float cosPitch = cos(u_pitch);
  float sinPitch = sin(u_pitch);
  ray = vec3(
    ray.x,
    ray.y * cosPitch + ray.z * sinPitch,
    ray.z * cosPitch - ray.y * sinPitch
  );
  float u = fract((atan(ray.x, ray.z) + u_yaw) / (2.0 * PI) + 0.5);
  float v = 0.5 - atan(ray.y, length(ray.xz)) / PI;
  if (!u_split) {
    gl_FragColor = texture2D(u_left, vec2(u, v));
  } else if (u < 0.5) {
    gl_FragColor = texture2D(u_left, vec2(u * 2.0, v));
  } else {
    gl_FragColor = texture2D(u_right, vec2(u * 2.0 - 1.0, v));
  }
}`;

export type Renderer = {
  /**
   * Uploads the image, whole or as its two halves (left, right). False when
   * the GPU refuses it (too large, out of memory).
   */
  setImage: (parts: TexImageSource[]) => boolean;
  /** Draws the view over the whole canvas */
  draw: (view: View) => void;
  destroy: () => void;
};

/**
 * Whether the fragment shader computes in high precision: in medium one
 * (old mobile GPUs), the coordinates in a texture are precise to about
 * 1/1024, so a wider texture would look blocky
 */
export const hasHighPrecision = (gl: WebGLRenderingContext) =>
  (gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ??
    0) > 0;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/**
 * The program drawing the panorama, or null when the context can't make it
 * (lost context)
 */
export function createRenderer(gl: WebGLRenderingContext): Renderer | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(
    gl,
    gl.FRAGMENT_SHADER,
    fragmentShader(hasHighPrecision(gl) ? "highp" : "mediump")
  );
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);

  // One triangle covering the viewport (cheaper than two)
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const scale = uniform("u_scale");
  const yaw = uniform("u_yaw");
  const pitch = uniform("u_pitch");
  const split = uniform("u_split");
  gl.uniform1i(uniform("u_left"), 0);
  gl.uniform1i(uniform("u_right"), 1);

  let textures: WebGLTexture[] = [];
  const deleteTextures = () => {
    textures.forEach(texture => gl.deleteTexture(texture));
    textures = [];
  };

  return {
    setImage(parts) {
      deleteTextures();
      textures = parts.map((part, index) => {
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // Not a power of two: no mipmaps, no repeat (WebGL 1)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, part);
        return texture;
      });
      gl.uniform1i(split, parts.length > 1 ? 1 : 0);
      if (gl.getError() !== gl.NO_ERROR) {
        deleteTextures();
        return false;
      }
      return true;
    },
    draw(view) {
      const width = gl.drawingBufferWidth;
      const height = gl.drawingBufferHeight;
      const tangent = Math.tan(toRadians(view.hfov) / 2);
      gl.viewport(0, 0, width, height);
      gl.uniform2f(scale, tangent, (tangent * height) / width);
      gl.uniform1f(yaw, toRadians(view.yaw));
      gl.uniform1f(pitch, toRadians(view.pitch));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      deleteTextures();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
