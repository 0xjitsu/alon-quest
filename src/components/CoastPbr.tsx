"use client";

import { useEffect, useRef } from "react";

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_restored;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec3 env(vec3 r) {
  float sky = clamp(r.y * 0.5 + 0.5, 0.0, 1.0);
  return mix(vec3(0.05, 0.12, 0.2), vec3(0.55, 0.72, 0.82), sky);
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float horizon = 0.62;
  vec3 color;
  if (uv.y > horizon) {
    color = mix(vec3(0.04, 0.09, 0.18), vec3(0.18, 0.38, 0.52), (uv.y - horizon) / (1.0 - horizon));
    float moon = smoothstep(0.045, 0.03, distance(uv, vec2(0.82, 0.84)));
    color += moon * vec3(0.95, 0.9, 0.75);
  } else if (uv.y > 0.28) {
    vec2 p = vec2(uv.x * 8.0, uv.y * 10.0 + u_time * 0.15);
    float h = noise(p) * 0.55 + noise(p * 2.3) * 0.25;
    vec3 n = normalize(vec3(h - noise(p + vec2(0.04, 0.0)), 0.35, h - noise(p + vec2(0.0, 0.04))));
    vec3 view = normalize(vec3(uv - 0.5, 1.0));
    vec3 light = normalize(vec3(-0.3, 0.8, 0.4));
    float diff = max(dot(n, light), 0.0);
    float rough = 0.18;
    float spec = pow(max(dot(reflect(-light, n), view), 0.0), mix(48.0, 8.0, rough));
    vec3 albedo = mix(vec3(0.04, 0.22, 0.32), vec3(0.12, 0.42, 0.48), h);
    color = albedo * (0.25 + 0.75 * diff) + env(reflect(-view, n)) * 0.35 + spec * vec3(0.8, 0.9, 1.0);
  } else {
    vec2 p = uv * vec2(14.0, 8.0);
    float grain = noise(p);
    vec3 albedo = mix(vec3(0.72, 0.6, 0.4), vec3(0.86, 0.76, 0.55), grain);
    float rough = 0.72;
    vec3 n = normalize(vec3(grain - 0.5, 1.0, noise(p + 2.0) - 0.5));
    vec3 light = normalize(vec3(-0.2, 0.7, 0.5));
    float diff = max(dot(n, light), 0.0);
    color = albedo * (0.35 + 0.65 * diff) * (1.0 - rough * 0.15);
    float shell = smoothstep(0.08, 0.02, distance(uv, vec2(0.22, 0.16)));
    color = mix(color, vec3(0.93, 0.9, 0.82) + env(vec3(0.0, 0.4, 1.0)) * 0.2, shell);
    float grass = smoothstep(0.46, 0.5, uv.y) * step(uv.y, 0.58) * step(0.55, noise(vec2(uv.x * 30.0, u_time)));
    color = mix(color, vec3(0.18, 0.48 + 0.2 * u_restored, 0.28), grass * 0.85);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export function CoastPbr({ restored = false }: { restored?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uRestored = gl.getUniformLocation(program, "u_restored");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let running = true;
    const draw = (time: number) => {
      if (!running) return;
      const width = Math.min(390, canvas.clientWidth || 390);
      const height = Math.round(width * 0.56);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform2f(uRes, width, height);
      gl.uniform1f(uTime, reduce ? 0 : time / 1000);
      gl.uniform1f(uRestored, restored ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduce) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      running = false;
      cancelAnimationFrame(frame);
    };
  }, [restored]);

  return <canvas ref={ref} className="map" aria-label="Lit coastal scene with water, sand, shell, and seagrass" />;
}
