import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, render, screen } from '@testing-library/react';
import { WebGLWaterBlanket } from '../../WebGLWaterBlanket';

const originalGetContext = HTMLCanvasElement.prototype.getContext;
const originalMatchMedia = window.matchMedia;

function fakeWebGLContext() {
  let shaderId = 0;
  let programId = 0;
  let bufferId = 0;
  return {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
    TRIANGLES: 0x0004,
    createShader: jest.fn(() => ({ id: ++shaderId })),
    shaderSource: jest.fn(),
    compileShader: jest.fn(),
    getShaderParameter: jest.fn(() => true),
    deleteShader: jest.fn(),
    createProgram: jest.fn(() => ({ id: ++programId })),
    attachShader: jest.fn(),
    linkProgram: jest.fn(),
    getProgramParameter: jest.fn(() => true),
    deleteProgram: jest.fn(),
    createBuffer: jest.fn(() => ({ id: ++bufferId })),
    deleteBuffer: jest.fn(),
    getAttribLocation: jest.fn(() => 0),
    getUniformLocation: jest.fn(() => ({})),
    useProgram: jest.fn(),
    bindBuffer: jest.fn(),
    bufferData: jest.fn(),
    enableVertexAttribArray: jest.fn(),
    disableVertexAttribArray: jest.fn(),
    vertexAttribPointer: jest.fn(),
    uniform2f: jest.fn(),
    uniform1f: jest.fn(),
    viewport: jest.fn(),
    drawArrays: jest.fn(),
  } as unknown as WebGLRenderingContext;
}

afterEach(() => {
  cleanup();
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: originalGetContext,
  });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: originalMatchMedia,
  });
  jest.restoreAllMocks();
});

describe('WebGL water blanket', () => {
  it('keeps capability UNKNOWN and leaves the CSS fallback available when WebGL is unavailable', async () => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: jest.fn(() => null),
    });

    render(<WebGLWaterBlanket />);

    expect(await screen.findByTestId('webgl-water-blanket')).toHaveAttribute('data-renderer-status', 'UNKNOWN');
  });

  it('observes a mounted WebGL canvas and schedules bounded animation', async () => {
    const gl = fakeWebGLContext();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: jest.fn(() => gl),
    });
    const requestFrame = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 41);

    render(<WebGLWaterBlanket />);

    expect(await screen.findByTestId('webgl-water-blanket')).toHaveAttribute('data-renderer-status', 'OBSERVED');
    expect(gl.drawArrays).toHaveBeenCalledWith(gl.TRIANGLES, 0, 6);
    expect(requestFrame.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('renders one static frame and does not schedule animation under reduced motion', async () => {
    const gl = fakeWebGLContext();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: jest.fn(() => gl),
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn(() => ({ matches: true, media: '(prefers-reduced-motion: reduce)' })),
    });
    const requestFrame = jest.spyOn(window, 'requestAnimationFrame');

    render(<WebGLWaterBlanket />);

    expect(await screen.findByTestId('webgl-water-blanket')).toHaveAttribute('data-reduced-motion', 'true');
    expect(requestFrame).not.toHaveBeenCalled();
    expect(gl.drawArrays).toHaveBeenCalledTimes(1);
  });

  it('cancels the animation and releases WebGL resources on unmount', async () => {
    const gl = fakeWebGLContext();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: jest.fn(() => gl),
    });
    const cancelFrame = jest.spyOn(window, 'cancelAnimationFrame');
    const view = render(<WebGLWaterBlanket />);
    await screen.findByTestId('webgl-water-blanket');

    act(() => view.unmount());

    expect(cancelFrame).toHaveBeenCalledWith(expect.any(Number));
    expect(gl.deleteBuffer).toHaveBeenCalledTimes(1);
    expect(gl.deleteProgram).toHaveBeenCalledTimes(1);
  });

  it('fails closed to UNKNOWN when the browser loses the WebGL context', async () => {
    const gl = fakeWebGLContext();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: jest.fn(() => gl),
    });
    const view = render(<WebGLWaterBlanket />);
    const canvas = await screen.findByTestId('webgl-water-blanket');
    const contextLost = new Event('webglcontextlost', { cancelable: true });

    act(() => canvas.dispatchEvent(contextLost));

    expect(contextLost.defaultPrevented).toBe(true);
    expect(canvas).toHaveAttribute('data-renderer-status', 'UNKNOWN');
    view.unmount();
  });
});
