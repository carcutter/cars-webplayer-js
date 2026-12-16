import { beforeEach, describe, expect, it } from "vitest";

import { context, createFakeGl, type FakeGl } from "./gl.fixture";
import { createRenderer, hasHighPrecision } from "./renderer";

describe("hasHighPrecision", () => {
  it("is whether the fragment shader has high precision floats", () => {
    const gl = createFakeGl();
    expect(hasHighPrecision(context(gl))).toBe(true);
    gl.getShaderPrecisionFormat.mockReturnValue({ precision: 0 });
    expect(hasHighPrecision(context(gl))).toBe(false);
    gl.getShaderPrecisionFormat.mockReturnValue(null);
    expect(hasHighPrecision(context(gl))).toBe(false);
  });
});

describe("createRenderer", () => {
  let gl: FakeGl;

  beforeEach(() => {
    gl = createFakeGl();
  });

  const fragmentSource = () =>
    gl.shaderSource.mock.calls[1][1] as unknown as string;

  it("compiles the shaders in the best precision", () => {
    expect(createRenderer(context(gl))).not.toBeNull();
    expect(fragmentSource()).toContain("precision highp float");

    gl = createFakeGl();
    gl.getShaderPrecisionFormat.mockReturnValue({ precision: 0 });
    createRenderer(context(gl));
    expect(fragmentSource()).toContain("precision mediump float");
  });

  it("is null when the context can't make its program", () => {
    gl.createShader.mockReturnValueOnce(null);
    expect(createRenderer(context(gl))).toBeNull();

    gl = createFakeGl();
    gl.createProgram.mockReturnValue(null);
    expect(createRenderer(context(gl))).toBeNull();

    gl = createFakeGl();
    gl.getProgramParameter.mockReturnValue(false);
    expect(createRenderer(context(gl))).toBeNull();
    expect(gl.deleteProgram).toHaveBeenCalled();
  });

  it("uploads the image in one texture, or its halves in two", () => {
    const renderer = createRenderer(context(gl))!;
    const part = {} as TexImageSource;

    expect(renderer.setImage([part])).toBe(true);
    expect(gl.texImage2D).toHaveBeenCalledWith(
      gl.TEXTURE_2D,
      0,
      gl.RGB,
      gl.RGB,
      gl.UNSIGNED_BYTE,
      part
    );
    expect(gl.uniform1i).toHaveBeenLastCalledWith("u_split", 0);

    expect(renderer.setImage([part, part])).toBe(true);
    expect(gl.activeTexture).toHaveBeenLastCalledWith(gl.TEXTURE0 + 1);
    expect(gl.uniform1i).toHaveBeenLastCalledWith("u_split", 1);
    // The textures of the previous image
    expect(gl.deleteTexture).toHaveBeenCalledTimes(1);
  });

  it("drops an image the GPU refuses", () => {
    const renderer = createRenderer(context(gl))!;
    gl.getError.mockReturnValue(gl.OUT_OF_MEMORY);

    expect(renderer.setImage([{} as TexImageSource])).toBe(false);
    expect(gl.deleteTexture).toHaveBeenCalledTimes(1);
  });

  it("draws the view over the whole canvas", () => {
    const renderer = createRenderer(context(gl))!;
    renderer.draw({ yaw: 90, pitch: -45, hfov: 90 });

    expect(gl.viewport).toHaveBeenCalledWith(0, 0, 800, 600);
    const [, x, y] = gl.uniform2f.mock.calls[0] as number[];
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(0.75);
    expect(gl.uniform1f).toHaveBeenCalledWith("u_yaw", Math.PI / 2);
    expect(gl.uniform1f).toHaveBeenCalledWith("u_pitch", -Math.PI / 4);
    expect(gl.drawArrays).toHaveBeenCalledWith(gl.TRIANGLES, 0, 3);
  });

  it("deletes its resources once destroyed", () => {
    const renderer = createRenderer(context(gl))!;
    renderer.setImage([{} as TexImageSource]);
    renderer.destroy();

    expect(gl.deleteTexture).toHaveBeenCalledTimes(1);
    expect(gl.deleteBuffer).toHaveBeenCalled();
    expect(gl.deleteProgram).toHaveBeenCalled();
  });
});
