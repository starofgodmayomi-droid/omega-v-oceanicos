import { useEffect, useRef, useState } from 'react';

export type WaterRendererStatus = 'OBSERVED' | 'UNKNOWN';

type WebGLWaterBlanketProps = {
  className?: string;
};

type WaterUniforms = {
  resolution: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
};

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec2 u_resolution;
  uniform float u_time;

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float waveA = sin(p.x * 8.0 + u_time * 0.65 + sin(p.y * 5.0));
    float waveB = sin(p.y * 11.0 - u_time * 0.42 + sin(p.x * 4.0));
    float shimmer = 0.5 + 0.5 * sin(waveA + waveB);
    vec3 deep = vec3(0.012, 0.075, 0.070);
    vec3 current = vec3(0.055, 0.34, 0.28);
    vec3 color = mix(deep, current, 0.12 + shimmer * 0.11);
    color += vec3(0.02, 0.11, 0.09) * smoothstep(0.9, 0.05, length(p));
    gl_FragColor = vec4(color, 0.72);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function WebGLWaterBlanket({ className }: WebGLWaterBlanketProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<WaterRendererStatus>('UNKNOWN');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    } catch {
      setStatus('UNKNOWN');
      return;
    }
    if (!gl) {
      setStatus('UNKNOWN');
      return;
    }

    const program = createProgram(gl);
    if (!program) {
      setStatus('UNKNOWN');
      return;
    }

    const buffer = gl.createBuffer();
    const position = gl.getAttribLocation(program, 'a_position');
    const uniforms: WaterUniforms = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      time: gl.getUniformLocation(program, 'u_time'),
    };
    if (!buffer || position < 0) {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      setStatus('UNKNOWN');
      return;
    }

    const reducedMotion = prefersReducedMotion();
    let animationFrame = 0;
    let disposed = false;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      setStatus('UNKNOWN');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(canvas.clientWidth * pixelRatio));
      const height = Math.max(1, Math.floor(canvas.clientHeight * pixelRatio));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
    };

    const draw = (timeMs: number) => {
      if (disposed) return;
      resize();
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, reducedMotion ? 0 : timeMs / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!reducedMotion) animationFrame = window.requestAnimationFrame(draw);
    };

    setStatus('OBSERVED');
    draw(0);
    if (!reducedMotion) animationFrame = window.requestAnimationFrame(draw);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      gl.disableVertexAttribArray(position);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      data-testid="webgl-water-blanket"
      data-renderer-status={status}
      data-reduced-motion={prefersReducedMotion() ? 'true' : 'false'}
      aria-hidden="true"
    />
  );
}
