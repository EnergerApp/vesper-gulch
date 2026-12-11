import { SIM_H as H, SIM_W as W, type BiomeId, type WeaponVisual } from '../../shared/types.ts'
import { matOf, GRASS } from '../../shared/terrain.ts'
import { CELL, COLS, atlasCanvas } from './sprites.ts'
import { paintTankSheet } from './tanks.ts'

export interface DrawTank {
  x: number
  y: number
  facing: number
  angle: number
  hp: number
  shield: number
  seat: 0 | 1
  recoil: number
}

export interface DrawBody {
  atlas: number
  x: number
  y: number
  rot: number
  scale: number
  glow: number
}

export interface DrawBeam {
  x0: number
  y0: number
  x1: number
  y1: number
  w: number
  color: [number, number, number]
  life: number
}

export interface DrawArc {
  pts: number[]
  color: [number, number, number]
  life: number
}

export interface Well {
  x: number
  y: number
  r: number
  amp: number
  mode: number
  life: number
}

export interface DrawFrame {
  grid: Uint8Array
  dirty: number
  tanks: DrawTank[]
  bodies: DrawBody[]
  preview: { x: number; y: number }[]
  beams: DrawBeam[]
  arcs: DrawArc[]
  biome: BiomeId
  flash: number
  wells: Well[]
  quality: 'full' | 'lean'
  aim: boolean
}

const BIOME: Record<BiomeId, number[]> = {
  dusk: [0.13, 0.12, 0.28, 0.95, 0.48, 0.28, 1, 0.72, 0.38, 0.98, 0.66, 0.5, 0.36, 0.16, 0.22, 0.16, 0.1, 0.14, 0.25, 0.15, 0],
  moon: [0.02, 0.03, 0.09, 0.16, 0.2, 0.36, 0.72, 0.8, 1, 0.55, 0.62, 0.78, 0.1, 0.12, 0.2, 0.06, 0.08, 0.14, 1, 0.05, 0],
  storm: [0.1, 0.12, 0.14, 0.28, 0.32, 0.3, 0.75, 0.8, 0.7, 0.45, 0.5, 0.48, 0.16, 0.18, 0.16, 0.1, 0.12, 0.11, 0.05, 0.2, 1],
  noon: [0.35, 0.58, 0.86, 0.95, 0.78, 0.55, 1, 0.96, 0.75, 1, 0.97, 0.9, 0.55, 0.42, 0.32, 0.32, 0.38, 0.28, 0, 0, 0],
  aurora: [0.02, 0.05, 0.1, 0.08, 0.16, 0.22, 0.55, 1, 0.75, 0.25, 0.45, 0.4, 0.08, 0.12, 0.16, 0.04, 0.08, 0.1, 0.85, 0.9, 0],
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)
  if (!s) throw new Error('shader')
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || 'shader'
    gl.deleteShader(s)
    throw new Error(log)
  }
  return s
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()
  if (!p) throw new Error('program')
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link')
  return p
}

const FS_VS = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`

const SKY_FS = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform float uTime;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uCloud;
uniform vec3 uMesa;
uniform vec3 uMesa2;
uniform float uStars;
uniform float uAurora;
uniform float uStorm;
uniform float uLean;
out vec4 frag;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i+vec2(1,0)), c = hash(i+vec2(0,1)), d = hash(i+vec2(1,1));
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.05; a*=0.5;} return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uView;
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.82, uv.y));
  float wxFar = (uv.x - 0.5) * uView.x / uZoom + uCam.x * 0.18;
  float wxMid = (uv.x - 0.5) * uView.x / uZoom + uCam.x * 0.42;
  vec2 sunUv = vec2(0.74, 0.72);
  if (uStars > 0.5) sunUv = vec2(0.22, 0.78);
  if (uStorm > 0.5) sunUv = vec2(0.5, 0.84);
  float sd = length(uv - sunUv);
  col += uSun * exp(-sd * 28.0) * 1.35;
  col += uSun * exp(-sd * 4.0) * 0.35;
  if (uStars > 0.0) {
    vec2 sp = floor(gl_FragCoord.xy / 2.0);
    float h = hash(sp);
    if (h > 0.992) col += uStars * (0.45 + 0.55 * sin(uTime * 1.5 + h * 40.0));
  }
  if (uAurora > 0.0) {
    float band = sin(uv.x * 8.0 + uTime * 0.35 + fbm(vec2(uv.x * 3.0, uTime * 0.1)) * 3.0);
    float mask = smoothstep(0.35, 0.8, uv.y) * smoothstep(1.0, 0.55, uv.y);
    col += vec3(0.15, 0.85, 0.55) * mask * (0.25 + 0.75 * band * band) * uAurora;
    col += vec3(0.45, 0.2, 0.85) * mask * (0.2 + 0.4 * sin(uv.x * 14.0 - uTime * 0.2));
  }
  float cloud = fbm(vec2(wxFar * 0.004 + uTime * 0.012, uv.y * 2.4));
  col = mix(col, uCloud, smoothstep(0.48, 0.8, cloud) * 0.62 * smoothstep(0.05, 0.75, uv.y));
  if (uLean < 0.5) {
    float cloud2 = fbm(vec2(wxMid * 0.006 - uTime * 0.02, uv.y * 4.0 + 3.0));
    col = mix(col, uCloud * 1.15, smoothstep(0.58, 0.86, cloud2) * 0.35 * uv.y);
  }
  float haze = smoothstep(0.15, 0.55, uv.y);
  col = mix(col, uHorizon, (1.0 - haze) * 0.35);
  float farH = 0.5 + 0.06 * sin(wxFar * 0.0035) + 0.03 * sin(wxFar * 0.009 + 1.2) + 0.015 * sin(wxFar * 0.02);
  if (uv.y < farH) col = mix(uMesa, col, smoothstep(farH - 0.04, farH, uv.y));
  float midH = 0.38 + 0.055 * sin(wxMid * 0.006 + 0.4) + 0.025 * sin(wxMid * 0.016);
  if (uv.y < midH) col = mix(uMesa2, col, smoothstep(midH - 0.025, midH, uv.y));
  if (uStorm > 0.5) {
    float flash = smoothstep(0.92, 1.0, sin(uTime * 0.7) * sin(uTime * 0.17));
    col += vec3(0.6, 0.7, 0.85) * flash * 0.35;
  }
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.015;
  frag = vec4(col, 1.0);
}`

const WORLD_VS = `#version 300 es
layout(location=0) in vec2 aWorld;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uShake;
out vec2 vWorld;
void main(){
  vWorld = aWorld;
  vec2 p = (aWorld - uCam) * uZoom + uView * 0.5 + uShake;
  vec2 clip = (p / uView) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
}`

const TERRAIN_FS = `#version 300 es
precision highp float;
uniform sampler2D uMat;
uniform vec3 uSun;
uniform float uTime;
uniform float uLean;
in vec2 vWorld;
out vec4 frag;
int sampleMat(ivec2 c){
  if (c.y < 0) return 0;
  if (c.y >= ${H}) return 3;
  int x = c.x;
  if (x < 0) x = 0;
  if (x >= ${W}) x = ${W - 1};
  return int(texelFetch(uMat, ivec2(x, c.y), 0).r * 255.0 + 0.5);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i+vec2(1,0)), c = hash(i+vec2(0,1)), d = hash(i+vec2(1,1));
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
void main(){
  ivec2 c = ivec2(floor(vWorld));
  int packed = sampleMat(c);
  int m = packed & 15;
  int dec = (packed >> 4) & 15;
  if (m == 0) discard;
  int L = sampleMat(c + ivec2(-1, 0)) & 15;
  int R = sampleMat(c + ivec2(1, 0)) & 15;
  int U = sampleMat(c + ivec2(0, -1)) & 15;
  int D = sampleMat(c + ivec2(0, 1)) & 15;
  vec3 n = normalize(vec3(float(L - R), float(D - U), 2.4));
  float n1 = noise(vWorld * 0.22);
  float n2 = uLean > 0.5 ? 0.0 : noise(vWorld * 0.9);
  float pebble = uLean > 0.5 ? 0.0 : step(0.82, noise(vWorld * 1.7));
  vec3 col = vec3(0.5, 0.32, 0.18);
  float depth = U == 0 ? 0.0 : 6.0;
  if (uLean < 0.5 && U != 0) {
    depth = 4.0;
    for (int k = 1; k <= 10; k++) {
      int s = k * 4;
      if ((sampleMat(c + ivec2(0, -s)) & 15) == 0) { depth = float(s); break; }
      depth = float(s);
    }
  }
  float strata = depth + (n1 - 0.5) * 7.0;
  if (m == 4 || (m == 1 && strata < 3.0)) {
    col = mix(vec3(0.28, 0.42, 0.16), vec3(0.55, 0.48, 0.22), n1);
  } else if (m == 2 || (strata > 8.0 && strata < 18.0)) {
    col = mix(vec3(0.48, 0.26, 0.16), vec3(0.72, 0.42, 0.26), smoothstep(8.0, 16.0, strata));
  } else if (m == 3 || strata > 20.0) {
    float band = sin(vWorld.y * 0.35 + n1 * 3.0);
    col = mix(vec3(0.32, 0.33, 0.36), vec3(0.62, 0.58, 0.5), smoothstep(-0.2, 0.8, band));
    col = mix(mix(vec3(0.45, 0.3, 0.16), vec3(0.62, 0.42, 0.24), n1), col, smoothstep(18.0, 26.0, strata));
  } else if (m == 5) col = vec3(0.72, 0.9, 0.98);
  else if (m == 6) col = vec3(0.32, 0.22, 0.14);
  else if (m == 7) col = mix(vec3(0.72, 0.62, 0.38), vec3(0.84, 0.74, 0.5), n1);
  else if (m == 8) col = vec3(0.24, 0.4, 0.16);
  else col = mix(vec3(0.45, 0.3, 0.16), vec3(0.62, 0.42, 0.24), n1);
  if (pebble > 0.5 && m != 5) col = mix(col, vec3(0.55, 0.52, 0.48), 0.65);
  col += (n2 - 0.5) * 0.08;
  if (dec == 1 || dec == 6) col = mix(col, vec3(0.12, 0.07, 0.05), dec == 1 ? 0.72 : 0.4);
  if (dec == 2) col = mix(col, vec3(0.82, 0.94, 1.0), 0.5);
  if (dec == 3) col = mix(col, vec3(0.45, 0.72, 0.18), 0.45);
  if (dec == 4) col *= vec3(0.8, 0.75, 0.7);
  if (dec == 5) col = mix(col, vec3(0.4, 0.62, 0.22), 0.4);
  float ao = 1.0;
  if (U != 0) ao *= 0.9;
  if (U == 0) {
    col += vec3(0.08, 0.07, 0.03);
    if (m == 4 || m == 1 || m == 7) col = mix(col, vec3(0.35, 0.55, 0.2), 0.35);
    ao *= 1.0;
  } else ao *= 0.82 + 0.18 * smoothstep(8.0, 1.0, depth);
  if (D == 0) col *= 0.55;
  if ((dec == 1 || dec == 6) && U == 0) col = mix(col, vec3(0.05, 0.04, 0.03), 0.55);
  vec3 nrm = normalize(n + vec3(n2 - 0.5, n1 - 0.5, 0.0) * (uLean > 0.5 ? 0.15 : 0.55));
  float ndl2 = clamp(dot(nrm, normalize(uSun)), 0.0, 1.0);
  float spec = pow(ndl2, 18.0) * (m == 3 || m == 5 ? 0.35 : 0.08);
  col *= ao * (0.48 + 0.62 * ndl2);
  col += spec;
  frag = vec4(col, 1.0);
}`

const INST_VS = `#version 300 es
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iGeom;
layout(location=2) in vec4 iColor;
layout(location=3) in vec4 iExtra;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uShake;
uniform float uTime;
out vec2 vLocal;
out vec4 vColor;
out vec4 vExtra;
void main(){
  vec2 corner = aCorner;
  float shape = iExtra.x;
  if (shape > 13.5 && shape < 14.5) {
    corner.x += corner.y * sin(uTime * 1.7 + iGeom.x * 0.05) * 0.22;
  }
  float rot = iGeom.w;
  float co = cos(rot), si = sin(rot);
  vec2 r = vec2(corner.x * co + corner.y * si, -corner.x * si + corner.y * co) * iGeom.z;
  vec2 world = iGeom.xy + r;
  vec2 p = (world - uCam) * uZoom + uView * 0.5 + uShake;
  vec2 clip = (p / uView) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vLocal = aCorner;
  vColor = iColor;
  vExtra = iExtra;
}`

const INST_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vColor;
in vec4 vExtra;
out vec4 frag;
float sdBox(vec2 p, vec2 b){
  vec2 q = abs(p) - b;
  return length(max(q,0.0)) + min(max(q.x,q.y),0.0);
}
float sdRound(vec2 p, vec2 b, float r){ return sdBox(p, b - r) - r; }
void main(){
  float shape = vExtra.x;
  vec2 p = vLocal;
  float d = 1.0;
  vec3 col = vColor.rgb;
  float glow = 0.0;
  if (shape < 0.5) {
    d = length(p) - 0.85;
    float a = smoothstep(0.0, -0.45, d) * vColor.a;
    frag = vec4(col, a);
    return;
  } else if (shape < 1.5) {
    d = length(p) * 2.0;
    glow = exp(-d * d * 3.2) * vColor.a;
    frag = vec4(col * (0.35 + glow * 3.0), glow);
    return;
  } else if (shape < 2.5) {
    d = length(p) - 0.35;
    frag = vec4(col * 1.6, smoothstep(0.05, -0.05, d) * vColor.a);
    return;
  } else if (shape < 3.5) {
    d = max(abs(p.x) * 1.6 + p.y * 0.4, -p.y) - 0.55;
    frag = vec4(col, smoothstep(0.04, -0.02, d) * vColor.a);
    return;
  } else if (shape < 4.5) {
    d = sdRound(p, vec2(0.85, 0.18), 0.16);
    frag = vec4(col * 1.4, smoothstep(0.02, -0.05, d) * vColor.a);
    return;
  } else if (shape < 5.5) {
    d = sdRound(p, vec2(0.55, 0.42), 0.08);
    frag = vec4(col * (0.75 + 0.25 * (1.0 - vLocal.y)), smoothstep(0.03, -0.02, d) * vColor.a);
    return;
  } else if (shape < 6.5) {
    float dd = length(p) * 2.0;
    float ring = abs(dd - 0.62);
    float a = smoothstep(0.14, 0.0, ring) * vColor.a;
    if (a < 0.02) discard;
    frag = vec4(col * 1.6, a);
    return;
  } else if (shape < 10.5) {
    float face = vExtra.w;
    vec2 q = vec2(p.x * face, p.y);
    float body = sdRound(q - vec2(0.02, 0.02), vec2(0.72, 0.28), 0.14);
    float nose = sdRound(q - vec2(0.48, 0.1), vec2(0.22, 0.14), 0.06);
    d = min(body, nose);
    col = mix(col * 0.55, col * 1.15, smoothstep(0.4, -0.5, q.y));
  } else if (shape < 11.5) {
    float face = vExtra.w;
    vec2 q = vec2(p.x * face, p.y);
    float body = sdRound(q - vec2(0.0, 0.08), vec2(0.62, 0.36), 0.08);
    float cab = sdRound(q - vec2(-0.08, 0.32), vec2(0.28, 0.16), 0.06);
    d = min(body, cab);
    col = mix(col * 0.6, col * 1.1, smoothstep(0.45, -0.4, q.y));
  } else if (shape < 12.5) {
    d = sdRound(p - vec2(0.15, 0.0), vec2(0.72, 0.12), 0.1);
    col *= 0.85;
  } else if (shape < 13.5) {
    d = length(p) - 0.85;
    float spoke = smoothstep(0.16, 0.04, abs(p.y));
    col *= 0.35 + 0.4 * smoothstep(-0.2, 0.6, p.x);
    col = mix(col, col * 0.35, spoke);
  } else if (shape < 14.5) {
    float lean = p.x + sin(p.y * 5.0 + vExtra.z) * 0.08;
    float blade = abs(lean) * 3.2 + max(p.y, -0.2) * 0.15;
    float side = abs(lean - 0.22) * 4.5;
    d = min(blade, side) - 0.08;
    d = max(d, -p.y - 0.92);
    col = mix(vec3(0.12, 0.24, 0.1), vec3(0.62, 0.78, 0.32), smoothstep(0.3, -0.85, p.y));
  } else {
    d = sdRound(vec2(p.x, p.y + 0.2), vec2(0.08, 0.55), 0.06);
    glow = smoothstep(0.2, -0.4, d);
    col = mix(col, vec3(1.0, 0.85, 0.45), 0.4);
  }
  if (d > 0.04) discard;
  float edge = smoothstep(-0.08, 0.02, d);
  col = mix(col, col * 0.25, edge);
  frag = vec4(col + glow, vColor.a);
}`

const SPRITE_VS = `#version 300 es
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iGeom;
layout(location=2) in vec2 iCell;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uShake;
out vec2 vUv;
out float vAlpha;
void main(){
  float rot = iGeom.w;
  float co = cos(rot), si = sin(rot);
  vec2 r = vec2(aCorner.x * co + aCorner.y * si, -aCorner.x * si + aCorner.y * co) * iGeom.z;
  vec2 world = iGeom.xy + r;
  vec2 p = (world - uCam) * uZoom + uView * 0.5 + uShake;
  vec2 clip = (p / uView) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = (aCorner * 0.5 + 0.5);
  vUv.y = 1.0 - vUv.y;
  vAlpha = iCell.y;
  vUv = (vec2(mod(iCell.x, ${COLS}.0), floor(iCell.x / ${COLS}.0)) + vUv) * vec2(${CELL}.0) / vec2(${COLS * CELL}.0, ${Math.ceil(300 / COLS) * CELL}.0);
}`

const SPRITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
in float vAlpha;
out vec4 frag;
void main(){
  vec4 c = texture(uAtlas, vUv);
  if (c.a < 0.04) discard;
  frag = vec4(c.rgb, c.a * vAlpha);
}`

const TANK_VS = `#version 300 es
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iGeom;
layout(location=2) in vec4 iExtra;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uShake;
out vec2 vUv;
out vec2 vLocal;
out float vPart;
out float vDamage;
void main(){
  float rot = iGeom.w;
  float co = cos(rot), si = sin(rot);
  vec2 local = vec2(aCorner.x * iGeom.z * iExtra.z, aCorner.y * iExtra.x);
  vec2 r = vec2(local.x * co + local.y * si, -local.x * si + local.y * co);
  vec2 world = iGeom.xy + r;
  vec2 p = (world - uCam) * uZoom + uView * 0.5 + uShake;
  vec2 clip = (p / uView) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vLocal = aCorner;
  vec2 uv01 = aCorner * 0.5 + 0.5;
  if (iExtra.z < 0.0) uv01.x = 1.0 - uv01.x;
  vUv = uv01;
  vPart = iExtra.y;
  vDamage = iExtra.w;
}`

const TANK_FS = `#version 300 es
precision highp float;
uniform sampler2D uSheet;
in vec2 vUv;
in vec2 vLocal;
in float vPart;
in float vDamage;
out vec4 frag;
void main(){
  float part = floor(vPart + 0.5);
  if (part > 5.5 && part < 6.5) {
    float d = length(vLocal * vec2(1.0, 0.62));
    frag = vec4(0.02, 0.012, 0.01, smoothstep(1.0, 0.25, d) * 0.55);
    return;
  }
  if (part > 6.5) {
    float d = length(vLocal);
    if (d > 0.46) discard;
    float spoke = smoothstep(0.07, 0.02, abs(vLocal.y)) * step(d, 0.32);
    vec3 col = mix(vec3(0.1, 0.08, 0.07), vec3(0.55, 0.5, 0.44), smoothstep(0.34, 0.2, d));
    col = mix(col, vec3(0.72, 0.66, 0.58), smoothstep(0.16, 0.05, d));
    col = mix(col, vec3(0.04, 0.03, 0.03), spoke);
    frag = vec4(col, 1.0);
    return;
  }
  if (part > 4.5) {
    float slot = smoothstep(0.12, 0.02, abs(fract(vUv.x * 9.0 + vDamage) - 0.18));
    float a = slot * smoothstep(0.5, 0.2, abs(vLocal.y));
    frag = vec4(0.04, 0.03, 0.025, a);
    return;
  }
  vec4 rect;
  if (part < 0.5) rect = vec4(0.0, 8.0/320.0, 248.0/512.0, 140.0/320.0);
  else if (part < 1.5) rect = vec4(256.0/512.0, 8.0/320.0, 248.0/512.0, 140.0/320.0);
  else if (part < 2.5) rect = vec4(8.0/512.0, 168.0/320.0, 130.0/512.0, 110.0/320.0);
  else if (part < 3.5) rect = vec4(150.0/512.0, 168.0/320.0, 130.0/512.0, 110.0/320.0);
  else rect = vec4(300.0/512.0, 198.0/320.0, 190.0/512.0, 42.0/320.0);
  vec2 uv = rect.xy + vUv * rect.zw;
  vec4 c = texture(uSheet, uv);
  if (c.a < 0.04) discard;
  float ao = mix(0.62, 1.08, smoothstep(0.55, -0.45, vLocal.y));
  vec3 col = c.rgb * ao;
  col = mix(col, vec3(0.07, 0.04, 0.03), clamp(vDamage, 0.0, 1.0) * 0.7);
  col += vec3(1.0, 0.92, 0.8) * pow(clamp(0.35 - vLocal.y, 0.0, 1.0), 2.0) * 0.22 * (1.0 - vDamage);
  frag = vec4(col, c.a);
}`

const BEAM_VS = `#version 300 es
layout(location=0) in vec2 aWorld;
layout(location=1) in vec2 aUv;
layout(location=2) in vec3 aColor;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uZoom;
uniform vec2 uShake;
out vec2 vUv;
out vec3 vColor;
void main(){
  vec2 p = (aWorld - uCam) * uZoom + uView * 0.5 + uShake;
  vec2 clip = (p / uView) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = aUv;
  vColor = aColor;
}`

const BEAM_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vColor;
uniform float uTime;
out vec4 frag;
void main(){
  float core = exp(-pow(vUv.y, 2.0) * 7.0);
  float pulse = 0.72 + 0.28 * sin(vUv.x * 28.0 - uTime * 22.0);
  float a = core * pulse;
  frag = vec4(vColor * (0.6 + core) * 1.5, a);
}`

const BRIGHT_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uOut;
out vec4 frag;
void main(){
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 c = texture(uScene, uv).rgb;
  frag = vec4(max(c - vec3(0.72), 0.0), 1.0);
}`

const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 frag;
void main(){
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(uTex, 0));
  vec3 c = texture(uTex, uv).rgb * 0.227;
  c += texture(uTex, uv + uDir * 1.4).rgb * 0.194;
  c += texture(uTex, uv - uDir * 1.4).rgb * 0.194;
  c += texture(uTex, uv + uDir * 3.2).rgb * 0.122;
  c += texture(uTex, uv - uDir * 3.2).rgb * 0.122;
  c += texture(uTex, uv + uDir * 5.4).rgb * 0.07;
  c += texture(uTex, uv - uDir * 5.4).rgb * 0.07;
  frag = vec4(c, 1.0);
}`

const COMP_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uView;
uniform float uTime;
uniform float uFlash;
uniform float uBloomAmt;
uniform vec4 uWells[6];
uniform float uModes[6];
out vec4 frag;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / uView;
  vec2 dUv = uv;
  for (int i = 0; i < 6; i++) {
    vec4 w = uWells[i];
    if (w.z <= 0.0) continue;
    vec2 d = uv - w.xy;
    float dist = length(d);
    float k = smoothstep(w.z, 0.0, dist) * w.w;
    if (uModes[i] < 0.5) dUv += vec2(sin(uv.y * 80.0 + uTime * 8.0), cos(uv.x * 70.0 - uTime * 6.0)) * k;
    else if (uModes[i] < 1.5) dUv -= normalize(d + 1e-4) * k;
    else dUv += (hash(gl_FragCoord.xy + uTime) - 0.5) * k * 2.0;
  }
  vec3 c = texture(uScene, dUv).rgb;
  c += texture(uBloom, uv).rgb * uBloomAmt;
  c = c / (vec3(1.0) + c * 0.65);
  c = pow(max(c, 0.0), vec3(0.92));
  float v = smoothstep(1.05, 0.35, length((uv - 0.5) * vec2(1.15, 1.0)));
  c *= mix(0.72, 1.0, v);
  c += vec3(1.0, 0.78, 0.5) * uFlash;
  c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.02;
  frag = vec4(c, 1.0);
}`

interface P {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  rot: number
  spin: number
  grav: number
  r: number
  g: number
  b: number
  a: number
  shape: number
  bounce: number
}

const MAX_P = 5500

export class Renderer {
  readonly canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  ready = true
  cam = { x: W / 2, y: H * 0.48, z: 1.2 }
  target = { x: W / 2, y: H * 0.48, z: 1.2 }
  userZoom = 1
  userPanX = 0
  userPanY = 0
  shake = 0
  flash = 0
  time = 0
  dpr = 1
  private particles: P[] = []
  private grass: { x: number; y: number; h: number }[] = []
  private rocks: { x: number; y: number; s: number }[] = []
  private grassTick = -1
  private lean = false
  private track = [0, 0]
  private lastX = [Number.NaN, Number.NaN]
  private tankTex: WebGLTexture
  private tankBuf: WebGLBuffer
  private uploaded = -1
  private atlas: WebGLTexture
  private matTex: WebGLTexture
  /** Ping-pong copies so a driver cannot read a buffer the sim is still writing. */
  private uploadBufs: [Uint8Array, Uint8Array]
  private uploadFlip = 0
  private matIsRed = true
  private heights = new Int16Array(W)
  private terrainVao: WebGLVertexArrayObject
  private targetW = 0
  private targetH = 0
  private programs: Record<string, WebGLProgram>
  private quad: WebGLBuffer
  private worldBuf: WebGLBuffer
  private instBuf: WebGLBuffer
  private spriteBuf: WebGLBuffer
  private beamBuf: WebGLBuffer
  private scene: { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null
  private halfA: { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null
  private halfB: { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null
  private floatOK = true
  fps = 0
  private frames = 0
  private fpsT = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    // Size the drawing buffer before creating the context. Changing it later resets WebGL.
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const cssW = canvas.clientWidth || window.innerWidth
    const cssH = canvas.clientHeight || window.innerHeight
    canvas.width = Math.max(2, Math.floor(cssW * this.dpr))
    canvas.height = Math.max(2, Math.floor(cssH * this.dpr))
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false })
    if (!gl) throw new Error('WebGL2 is required')
    this.gl = gl
    this.programs = {
      sky: program(gl, FS_VS, SKY_FS),
      terrain: program(gl, WORLD_VS, TERRAIN_FS),
      inst: program(gl, INST_VS, INST_FS),
      sprite: program(gl, SPRITE_VS, SPRITE_FS),
      tank: program(gl, TANK_VS, TANK_FS),
      beam: program(gl, BEAM_VS, BEAM_FS),
      bright: program(gl, FS_VS, BRIGHT_FS),
      blur: program(gl, FS_VS, BLUR_FS),
      comp: program(gl, FS_VS, COMP_FS),
    }
    this.quad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5]), gl.STATIC_DRAW)
    this.worldBuf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuf)
    const skirt = 420
    const below = H + 1600
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -skirt, -80, W + skirt, -80, -skirt, below,
      -skirt, below, W + skirt, -80, W + skirt, below,
    ]), gl.STATIC_DRAW)
    this.instBuf = gl.createBuffer()!
    this.spriteBuf = gl.createBuffer()!
    this.tankBuf = gl.createBuffer()!
    this.tankTex = gl.createTexture()!
    const sheet = paintTankSheet()
    gl.bindTexture(gl.TEXTURE_2D, this.tankTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
    this.beamBuf = gl.createBuffer()!
    this.matTex = gl.createTexture()!
    this.uploadBufs = [new Uint8Array(W * H), new Uint8Array(W * H)]
    this.prepareUnpack()
    gl.bindTexture(gl.TEXTURE_2D, this.matTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.getError()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, null)
    this.matIsRed = gl.getError() === gl.NO_ERROR
    if (!this.matIsRed) {
      gl.bindTexture(gl.TEXTURE_2D, this.matTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      this.uploadBufs = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)]
    }
    this.terrainVao = gl.createVertexArray()!
    gl.bindVertexArray(this.terrainVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldBuf)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
    const atlas = atlasCanvas()
    this.atlas = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.atlas)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
    this.resize()
  }

  resize() {
    const cssW = this.canvas.clientWidth || window.innerWidth
    const cssH = this.canvas.clientHeight || window.innerHeight
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.max(2, Math.floor(cssW * this.dpr))
    const h = Math.max(2, Math.floor(cssH * this.dpr))
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    if (this.targetW === w && this.targetH === h && this.scene) return
    this.targetW = w
    this.targetH = h
    this.allocTargets(w, h)
  }

  private allocTargets(w: number, h: number) {
    const gl = this.gl
    const make = (ww: number, hh: number, floatTex: boolean) => {
      const tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (floatTex) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ww, hh, 0, gl.RGBA, gl.HALF_FLOAT, null)
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ww, hh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      const fbo = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      return { fbo, tex, w: ww, h: hh, ok }
    }
    const scene = make(w, h, true)
    this.floatOK = scene.ok
    this.scene = scene.ok ? scene : make(w, h, false)
    const hw = Math.max(2, w >> 1)
    const hh = Math.max(2, h >> 1)
    this.halfA = make(hw, hh, false)
    this.halfB = make(hw, hh, false)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  shakeBy(n: number) {
    this.shake = Math.min(42, this.shake + n)
  }

  burst(impact: string, x: number, y: number, primary: [number, number, number], radius: number, distort: WeaponVisual['distort']) {
    const R = Math.max(16, radius)
    const [r, g, b] = primary.map((v) => v / 255) as [number, number, number]
    const fire = /fire|scorch|meteor|napalm/.test(impact)
    const ice = /ice|frost/.test(impact)
    const elec = /thunder|beam|magnet/.test(impact)
    const acid = /acid|splash/.test(impact)
    const dirt = /crater|dirt|quake|dig|mud|build|vine|cluster/.test(impact)
    const big = R >= 22 || /meteor|quake|thunder|crater|implode|firebloom|dirtfan/.test(impact)
    const n = Math.min(120, Math.round(22 + R * (big ? 1.15 : 0.8)))
    const y0 = y - 6
    this.spawn({ x, y: y0, vx: 0, vy: 0, life: big ? 0.45 : 0.32, size: R * (big ? 8.5 : 6.2), rot: 0, spin: 0, grav: 0, r: 1, g: 0.97, b: 0.82, a: 1, shape: 1, bounce: 0 })
    this.spawn({ x, y: y0, vx: 0, vy: 0, life: 0.7, size: R * 4.2, rot: 0, spin: 0, grav: 0, r, g, b, a: 0.9, shape: 1, bounce: 0 })
    this.spawn({ x, y: y0, vx: 0, vy: 0, life: 0.8, size: R * 0.9, rot: 0, spin: 0, grav: 0, r: 1, g: 0.95, b: 0.8, a: 0.95, shape: 6, bounce: 0 })
    if (big) this.spawn({ x, y: y0, vx: 0, vy: 0, life: 1.05, size: R * 1.3, rot: 0, spin: 0, grav: 0, r, g, b, a: 0.7, shape: 6, bounce: 0 })
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.15 + Math.random() * Math.PI * 1.15
      const sp = 28 + Math.random() * (36 + R * 1.3)
      const chunk = i % 4 !== 0
      this.spawn({
        x: x + (Math.random() - 0.5) * 6,
        y: y0,
        vx: Math.cos(a) * sp,
        vy: -Math.abs(Math.sin(a)) * sp - 20,
        life: 0.85 + Math.random() * 0.7,
        size: chunk ? 1.6 + Math.random() * 2.4 : 1.4 + Math.random() * 2,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 8,
        grav: chunk ? 460 : ice ? 200 : fire ? -12 : 60,
        r: chunk ? (dirt || big ? 0.55 : r * 0.75) : r,
        g: chunk ? (dirt || big ? 0.34 : g * 0.7) : g,
        b: chunk ? (dirt || big ? 0.18 : b * 0.55) : b,
        a: 1,
        shape: chunk ? 5 : ice ? 3 : elec ? 4 : 2,
        bounce: chunk ? 1 : 0,
      })
    }
    const smokes = big ? 22 : 12
    for (let i = 0; i < smokes; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * R * 0.9,
        y: y0,
        vx: (Math.random() - 0.5) * 16,
        vy: -12 - Math.random() * (big ? 36 : 20),
        life: 1.4 + Math.random() * 1.2,
        size: 16 + Math.random() * (14 + R * 0.45),
        rot: 0, spin: (Math.random() - 0.5), grav: -8,
        r: dirt ? 0.42 : r * 0.55,
        g: dirt ? 0.3 : g * 0.45,
        b: dirt ? 0.2 : b * 0.4,
        a: 0.38,
        shape: 0, bounce: 0,
      })
    }
    if (fire || big) {
      for (let i = 0; i < (big ? 36 : 16); i++) {
        const a = Math.random() * Math.PI * 2
        this.spawn({
          x, y,
          vx: Math.cos(a) * (20 + Math.random() * R * 2),
          vy: -30 - Math.random() * 90,
          life: 1.2 + Math.random() * 1.3,
          size: 1.6 + Math.random() * 2.4,
          rot: 0, spin: 0, grav: fire ? -8 : 40,
          r: Math.min(1, r + 0.35), g: Math.min(1, g * 0.7 + 0.2), b: b * 0.35,
          a: 0.95, shape: 2, bounce: 0,
        })
      }
    }
    if (ice) {
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2
        this.spawn({
          x, y, vx: Math.cos(a) * (80 + R * 3), vy: Math.sin(a) * 40 - 60,
          life: 0.8 + Math.random() * 0.6, size: 3 + Math.random() * 5,
          rot: a, spin: (Math.random() - 0.5) * 10, grav: 260,
          r: 0.75, g: 0.92, b: 1, a: 1, shape: 3, bounce: 1,
        })
      }
    }
    if (elec) {
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2
        this.spawn({
          x, y, vx: Math.cos(a) * (40 + R * 2), vy: Math.sin(a) * (40 + R),
          life: 0.18 + Math.random() * 0.22, size: 2 + Math.random() * 3,
          rot: a, spin: 0, grav: 0,
          r: 0.75, g: 0.9, b: 1, a: 1, shape: 4, bounce: 0,
        })
      }
    }
    if (acid) {
      for (let i = 0; i < 20; i++) {
        this.spawn({
          x: x + (Math.random() - 0.5) * R, y,
          vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40,
          life: 1 + Math.random(), size: 3 + Math.random() * 4,
          rot: 0, spin: 0, grav: 60,
          r: 0.45, g: 0.9, b: 0.25, a: 0.8, shape: 0, bounce: 1,
        })
      }
    }
    const mode = distort === 'heat' ? 0 : distort === 'lens' ? 1 : distort === 'jitter' ? 2 : fire ? 0 : -1
    if (mode >= 0) {
      this.extraWells.push({
        x, y,
        r: Math.min(0.22, (R * 1.6) / H),
        amp: Math.min(0.02, 0.006 + R / 6000),
        mode,
        life: big ? 0.7 : 0.45,
      })
    }
    this.flash = Math.min(0.72, 0.16 + R / 70 + (big ? 0.12 : 0))
    this.shakeBy((big ? 8 : 4) + R * 0.42)
  }

  extraWells: Well[] = []

  trail(kind: string, x: number, y: number, color: [number, number, number]) {
    const [r, g, b] = color.map((v) => v / 255) as [number, number, number]
    const map: Record<string, number> = {
      smoke: 0, dust: 0, sand: 0, fire: 1, embers: 2, sparks: 2, ice: 3, shards: 3,
      arc: 4, vortex: 1, petals: 3, acid: 0, ribbon: 4, echo: 1, helix: 1, bubbles: 0,
      runes: 2, slime: 0, soul: 1, pixel: 5, ribbons: 4,
    }
    const shape = map[kind] ?? 0
    this.spawn({
      x, y,
      vx: (Math.random() - 0.5) * 18,
      vy: kind === 'fire' || kind === 'embers' ? -20 - Math.random() * 20 : (Math.random() - 0.5) * 12,
      life: kind === 'fire' ? 0.35 : 0.45,
      size: kind === 'smoke' || kind === 'dust' ? 3.5 : 2.2,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 4,
      grav: kind === 'ice' || kind === 'shards' ? 80 : kind === 'fire' ? -15 : 0,
      r, g, b, a: 0.85,
      shape, bounce: 0,
    })
  }

  private spawn(p: Omit<P, 'max'>) {
    if (this.particles.length > MAX_P) this.particles.splice(0, 400)
    this.particles.push({ ...p, max: p.life })
  }

  update(dt: number) {
    this.time += dt
    this.fpsT += dt
    this.frames++
    if (this.fpsT >= 0.5) {
      this.fps = this.frames / this.fpsT
      this.frames = 0
      this.fpsT = 0
    }
    const k = 1 - Math.exp(-4.5 * dt)
    this.cam.x += (this.target.x - this.cam.x) * k
    this.cam.y += (this.target.y - this.cam.y) * k
    this.cam.z += (this.target.z - this.cam.z) * k
    this.shake *= Math.exp(-3.1 * dt)
    this.flash *= Math.exp(-2.4 * dt)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      if (p.shape === 6) {
        p.size += 90 * dt
      } else {
        p.vy += p.grav * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const xi = Math.max(0, Math.min(W - 1, p.x | 0))
        const ground = this.heights[xi] || 0
        if (p.bounce && ground > 8 && p.y > ground - 3) {
          p.y = ground - 3
          p.vy = -Math.abs(p.vy) * 0.32
          p.vx *= 0.62
          p.bounce--
        }
      }
      p.rot += p.spin * dt
    }
    for (const w of this.extraWells) w.life -= dt
    this.extraWells = this.extraWells.filter((w) => w.life > 0)
    if (Math.random() < 0.4) {
      this.spawn({
        x: this.cam.x + (Math.random() - 0.5) * (this.canvas.width / this.cam.z),
        y: this.cam.y - 80 + Math.random() * 40,
        vx: 8 + Math.random() * 10,
        vy: 6,
        life: 2.5,
        size: 1.2,
        rot: 0, spin: 0, grav: 2,
        r: 0.9, g: 0.8, b: 0.6, a: 0.25,
        shape: 0, bounce: 0,
      })
    }
  }

  worldToScreen(x: number, y: number) {
    const sx = (x - this.cam.x) * this.cam.z + this.canvas.width / 2
    const sy = (y - this.cam.y) * this.cam.z + this.canvas.height / 2
    return { x: sx / this.dpr, y: sy / this.dpr }
  }

  screenToWorld(px: number, py: number) {
    const x = px * this.dpr
    const y = py * this.dpr
    return {
      x: (x - this.canvas.width / 2) / this.cam.z + this.cam.x,
      y: (y - this.canvas.height / 2) / this.cam.z + this.cam.y,
    }
  }

  private prepareUnpack() {
    const gl = this.gl
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0)
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  }

  private upload(grid: Uint8Array, dirty: number) {
    if (dirty === this.uploaded) return
    this.uploaded = dirty
    const gl = this.gl
    // Copy first. SwiftShader has been seen reading the source while the sim
    // keeps writing it, which tears a vertical strip out of the hill.
    const buf = this.uploadBufs[this.uploadFlip]
    this.uploadFlip ^= 1
    if (this.matIsRed) buf.set(grid.subarray(0, W * H))
    else {
      for (let i = 0; i < W * H; i++) {
        buf[i * 4] = grid[i]
        buf[i * 4 + 3] = 255
      }
    }
    this.prepareUnpack()
    gl.bindTexture(gl.TEXTURE_2D, this.matTex)
    if (this.matIsRed) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RED, gl.UNSIGNED_BYTE, buf)
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    for (let x = 0; x < W; x++) {
      let y = 0
      while (y < H - 2 && (grid[y * W + x] & 15) === 0) y++
      this.heights[x] = y
    }
    if (dirty !== this.grassTick) {
      this.grassTick = dirty
      this.grass = []
      this.rocks = []
      const step = this.lean ? 8 : 3
      for (let x = 2; x < W - 2; x += step) {
        for (let y = 0; y < H - 2; y++) {
          const mat = matOf(grid[y * W + x])
          if (mat === GRASS || (!this.lean && (mat === 1 || mat === 7) && y > 4)) {
            this.grass.push({ x, y: y - 1, h: 4 + (x % 7) })
            if (!this.lean && x % 47 === 2) this.rocks.push({ x, y: y - 2, s: 3.5 + (x % 5) })
            break
          }
          if (mat !== 0) break
        }
      }
    }
  }

  draw(frame: DrawFrame) {
    const gl = this.gl
    const lean = frame.quality !== 'full'
    if (lean !== this.lean) {
      this.lean = lean
      this.grassTick = -1
    }
    for (const t of frame.tanks) {
      if (t.hp < 48 && Math.random() < (t.hp < 25 ? 0.55 : 0.22)) {
        this.spawn({
          x: t.x + (Math.random() - 0.5) * 8,
          y: t.y - 10,
          vx: (Math.random() - 0.5) * 8,
          vy: -16 - Math.random() * 10,
          life: 0.8,
          size: 3.5 + Math.random() * 2,
          rot: 0, spin: 0.4, grav: -6,
          r: 0.25, g: 0.18, b: 0.14, a: 0.45,
          shape: 0, bounce: 0,
        })
      }
    }
    this.upload(frame.grid, frame.dirty)
    const w = this.canvas.width
    const h = this.canvas.height
    const shakeX = (Math.random() - 0.5) * this.shake
    const shakeY = (Math.random() - 0.5) * this.shake
    const zoom = this.cam.z
    const sun = frame.biome === 'moon' || frame.biome === 'aurora' ? [ -0.4, -0.6, 0.8 ] : [0.45, -0.55, 0.75]
    const target = this.floatOK && frame.quality === 'full' && this.scene ? this.scene.fbo : null
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, w, h)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.clearColor(0.1, 0.07, 0.14, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.sky(frame.biome, w, h, zoom)
    this.terrain(w, h, zoom, shakeX, shakeY, sun)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    this.instances(frame, w, h, zoom, shakeX, shakeY, false)
    this.tanks(frame, w, h, zoom, shakeX, shakeY)
    this.sprites(frame, w, h, zoom, shakeX, shakeY)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    this.instances(frame, w, h, zoom, shakeX, shakeY, true)
    this.beams(frame, w, h, zoom, shakeX, shakeY)
    if (target && this.scene && this.halfA && this.halfB && frame.quality === 'full') {
      this.bloomAndPresent(frame, w, h)
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      if (target) {
        // already drew into the backbuffer
      }
    }
  }

  private sky(biome: BiomeId, w: number, h: number, zoom: number) {
    const gl = this.gl
    const p = this.programs.sky
    const c = BIOME[biome]
    gl.useProgram(p)
    const u = (n: string) => gl.getUniformLocation(p, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform1f(u('uTime'), this.time)
    gl.uniform3f(u('uZenith'), c[0], c[1], c[2])
    gl.uniform3f(u('uHorizon'), c[3], c[4], c[5])
    gl.uniform3f(u('uSun'), c[6], c[7], c[8])
    gl.uniform3f(u('uCloud'), c[9], c[10], c[11])
    gl.uniform3f(u('uMesa'), c[12], c[13], c[14])
    gl.uniform3f(u('uMesa2'), c[15], c[16], c[17])
    gl.uniform1f(u('uStars'), c[18])
    gl.uniform1f(u('uAurora'), c[19])
    gl.uniform1f(u('uStorm'), c[20])
    gl.uniform1f(u('uLean'), this.lean ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private terrain(w: number, h: number, zoom: number, sx: number, sy: number, sun: number[]) {
    const gl = this.gl
    const p = this.programs.terrain
    gl.useProgram(p)
    gl.bindVertexArray(this.terrainVao)
    const u = (n: string) => gl.getUniformLocation(p, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform2f(u('uShake'), sx, sy)
    gl.uniform3f(u('uSun'), sun[0], sun[1], sun[2])
    gl.uniform1f(u('uTime'), this.time)
    gl.uniform1f(u('uLean'), this.lean ? 1 : 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.matTex)
    gl.uniform1i(u('uMat'), 0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    gl.bindVertexArray(null)
  }

  private instances(frame: DrawFrame, w: number, h: number, zoom: number, sx: number, sy: number, additive: boolean) {
    const data: number[] = []
    const push = (x: number, y: number, size: number, rot: number, r: number, g: number, b: number, a: number, shape: number, life: number, seed: number, facing: number) => {
      data.push(x, y, size, rot, r, g, b, a, shape, life, seed, facing)
    }
    if (!additive) {
      for (const r of this.rocks) push(r.x, r.y, r.s, 0, 0.42, 0.4, 0.36, 1, 5, 1, r.x, 1)
      for (const g of this.grass) push(g.x, g.y, g.h, 0, 0.32, 0.55, 0.2, 1, 14, 1, g.x, 1)
      for (const t of frame.tanks) {
        if (t.shield > 0) push(t.x, t.y, 28, this.time, 0.6, 0.85, 1, 0.35, 1, 1, 0, 1)
      }
      for (const p of frame.preview) push(p.x, p.y, 3.6, 0, 1, 0.9, 0.45, 0.95, 2, 1, 0, 1)
      for (const p of this.particles) {
        if (p.shape === 0 || p.shape === 3 || p.shape === 5) {
          const a = p.a * Math.max(0, p.life / p.max)
          push(p.x, p.y, p.size, p.rot, p.r, p.g, p.b, a, p.shape, p.life, 0, 1)
        }
      }
    } else {
      for (const p of this.particles) {
        if (p.shape === 1 || p.shape === 2 || p.shape === 4 || p.shape === 6) {
          const a = p.a * Math.max(0, p.life / p.max)
          push(p.x, p.y, p.size, p.rot, p.r, p.g, p.b, a, p.shape, p.life, 0, 1)
        }
      }
      for (const t of frame.tanks) {
        push(t.x - t.facing * 8, t.y - 4, 3.2, 0, 1, 0.72, 0.3, 0.9, 1, 1, 0, 1)
      }
      for (const p of frame.preview) push(p.x, p.y, 6.5, 0, 1, 0.78, 0.35, 0.55, 1, 1, 0, 1)
    }
    if (!data.length) return
    const gl = this.gl
    gl.bindVertexArray(null)
    const prog = this.programs.inst
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
    const stride = 12 * 4
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0)
    gl.vertexAttribDivisor(1, 1)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16)
    gl.vertexAttribDivisor(2, 1)
    gl.enableVertexAttribArray(3)
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 32)
    gl.vertexAttribDivisor(3, 1)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform2f(u('uShake'), sx, sy)
    gl.uniform1f(u('uTime'), this.time)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, data.length / 12)
    gl.vertexAttribDivisor(1, 0)
    gl.vertexAttribDivisor(2, 0)
    gl.vertexAttribDivisor(3, 0)
  }

  private tanks(frame: DrawFrame, w: number, h: number, zoom: number, sx: number, sy: number) {
    if (!frame.tanks.length) return
    const data: number[] = []
    const push = (x: number, y: number, width: number, rot: number, height: number, part: number, facing: number, damage: number) => {
      data.push(x, y, width, rot, height, part, facing, damage)
    }
    for (const t of frame.tanks) {
      if (!Number.isFinite(this.lastX[t.seat])) this.lastX[t.seat] = t.x
      this.track[t.seat] += (t.x - this.lastX[t.seat]) * 0.15
      this.lastX[t.seat] = t.x
      const phase = this.track[t.seat]
      const hurt = Math.max(0, Math.min(1, 1 - t.hp / 100))
      const face = t.facing < 0 ? -1 : 1
      push(t.x, t.y + 18, 46, 0, 12, 6, 1, 0)
      push(t.x, t.y + 8, 64, 0, 32, t.seat, face, hurt)
      push(t.x, t.y + 16, 56, 0, 6, 5, face, phase)
      for (let i = 0; i < 5; i++) {
        push(t.x + face * (-18 + i * 9), t.y + 17, 8.2, phase + i * 0.4, 8.2, 7, 1, hurt)
      }
      push(t.x + face * 8, t.y - 6, 26, 0, 16, 2 + t.seat, face, hurt)
      const reach = 18 - t.recoil * 0.5
      const bx = t.x + face * 10 + Math.cos(t.angle) * reach
      const by = t.y - 8 - Math.sin(t.angle) * reach
      push(bx, by, 32, t.angle, 6.2, 4, 1, hurt)
    }
    const gl = this.gl
    gl.bindVertexArray(null)
    const prog = this.programs.tank
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tankBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
    const stride = 8 * 4
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0)
    gl.vertexAttribDivisor(1, 1)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16)
    gl.vertexAttribDivisor(2, 1)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform2f(u('uShake'), sx, sy)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tankTex)
    gl.uniform1i(u('uSheet'), 0)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, data.length / 8)
    gl.vertexAttribDivisor(1, 0)
    gl.vertexAttribDivisor(2, 0)
  }

  private sprites(frame: DrawFrame, w: number, h: number, zoom: number, sx: number, sy: number) {
    if (!frame.bodies.length) return
    const data: number[] = []
    for (const b of frame.bodies) {
      if (b.atlas < 0) continue
      data.push(b.x, b.y, 18 * b.scale, b.rot, b.atlas, 1)
    }
    if (!data.length) return
    const gl = this.gl
    gl.bindVertexArray(null)
    const prog = this.programs.sprite
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0)
    gl.vertexAttribDivisor(1, 1)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16)
    gl.vertexAttribDivisor(2, 1)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform2f(u('uShake'), sx, sy)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.atlas)
    gl.uniform1i(u('uAtlas'), 0)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, data.length / 6)
    gl.vertexAttribDivisor(1, 0)
    gl.vertexAttribDivisor(2, 0)
  }

  private beams(frame: DrawFrame, w: number, h: number, zoom: number, sx: number, sy: number) {
    const verts: number[] = []
    const pushQuad = (x0: number, y0: number, x1: number, y1: number, width: number, color: [number, number, number]) => {
      const dx = x1 - x0
      const dy = y1 - y0
      const len = Math.hypot(dx, dy) || 1
      const nx = (-dy / len) * width
      const ny = (dx / len) * width
      const c = color.map((v) => v / 255)
      const corners = [
        [x0 + nx, y0 + ny, 0, -1],
        [x1 + nx, y1 + ny, 1, -1],
        [x0 - nx, y0 - ny, 0, 1],
        [x0 - nx, y0 - ny, 0, 1],
        [x1 + nx, y1 + ny, 1, -1],
        [x1 - nx, y1 - ny, 1, 1],
      ]
      for (const v of corners) verts.push(v[0], v[1], v[2], v[3], c[0], c[1], c[2])
    }
    for (const b of frame.beams) pushQuad(b.x0, b.y0, b.x1, b.y1, b.w, b.color)
    for (const a of frame.arcs) {
      for (let i = 2; i < a.pts.length; i += 2) {
        pushQuad(a.pts[i - 2], a.pts[i - 1], a.pts[i], a.pts[i + 1], 3.2, a.color)
      }
    }
    if (!verts.length) return
    const gl = this.gl
    gl.bindVertexArray(null)
    const prog = this.programs.beam
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.beamBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 8)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    gl.uniform2f(u('uView'), w, h)
    gl.uniform2f(u('uCam'), this.cam.x, this.cam.y)
    gl.uniform1f(u('uZoom'), zoom)
    gl.uniform2f(u('uShake'), sx, sy)
    gl.uniform1f(u('uTime'), this.time)
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 7)
  }

  private bloomAndPresent(frame: DrawFrame, w: number, h: number) {
    const gl = this.gl
    if (!this.scene || !this.halfA || !this.halfB) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.halfA.fbo)
    gl.viewport(0, 0, this.halfA.w, this.halfA.h)
    gl.disable(gl.BLEND)
    gl.useProgram(this.programs.bright)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.scene.tex)
    gl.uniform1i(gl.getUniformLocation(this.programs.bright, 'uScene'), 0)
    gl.uniform2f(gl.getUniformLocation(this.programs.bright, 'uOut'), this.halfA.w, this.halfA.h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const blur = (src: WebGLTexture, dst: WebGLFramebuffer, dw: number, dh: number, dir: [number, number]) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst)
      gl.viewport(0, 0, dw, dh)
      gl.useProgram(this.programs.blur)
      gl.bindTexture(gl.TEXTURE_2D, src)
      gl.uniform1i(gl.getUniformLocation(this.programs.blur, 'uTex'), 0)
      gl.uniform2f(gl.getUniformLocation(this.programs.blur, 'uDir'), dir[0], dir[1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    blur(this.halfA.tex, this.halfB.fbo, this.halfB.w, this.halfB.h, [1 / this.halfA.w, 0])
    blur(this.halfB.tex, this.halfA.fbo, this.halfA.w, this.halfA.h, [0, 1 / this.halfB.h])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.useProgram(this.programs.comp)
    const p = this.programs.comp
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.scene.tex)
    gl.uniform1i(gl.getUniformLocation(p, 'uScene'), 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.halfA.tex)
    gl.uniform1i(gl.getUniformLocation(p, 'uBloom'), 1)
    gl.uniform2f(gl.getUniformLocation(p, 'uView'), w, h)
    gl.uniform1f(gl.getUniformLocation(p, 'uTime'), this.time)
    gl.uniform1f(gl.getUniformLocation(p, 'uFlash'), Math.max(this.flash, frame.flash))
    gl.uniform1f(gl.getUniformLocation(p, 'uBloomAmt'), 1.15)
    const wells = [...frame.wells, ...this.extraWells].slice(0, 6)
    const packed = new Float32Array(24)
    const modes = new Float32Array(6)
    for (let i = 0; i < wells.length; i++) {
      const uv = this.worldToUv(wells[i].x, wells[i].y, w, h)
      packed[i * 4] = uv[0]
      packed[i * 4 + 1] = uv[1]
      packed[i * 4 + 2] = wells[i].r
      packed[i * 4 + 3] = wells[i].amp * Math.min(1, wells[i].life * 2)
      modes[i] = wells[i].mode
    }
    gl.uniform4fv(gl.getUniformLocation(p, 'uWells'), packed)
    gl.uniform1fv(gl.getUniformLocation(p, 'uModes'), modes)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private worldToUv(x: number, y: number, w: number, h: number): [number, number] {
    const sx = (x - this.cam.x) * this.cam.z + w / 2
    const sy = (y - this.cam.y) * this.cam.z + h / 2
    return [sx / w, 1 - sy / h]
  }
}
