import * as THREE from 'three';
import type { Steps } from '../passos';
import type { Field, PathPt } from './campo';
import { clamp, glsl, mix, smooth, type Noise } from './ruido';

export type Shared = { uNz: { value: THREE.Texture }; uR: { value: number }; uHaze: { value: THREE.Color }; uNight: { value: number }; uTime: { value: number } };
type Patch = { key: string; uniforms?: Record<string, { value: unknown }>; vertHead?: string; vert?: string; fragHead?: string; color?: string; normal?: string; after?: string };

/** costura os trechos próprios no material padrão e põe a névoa de distância em tudo */
export function natural<M extends THREE.Material>(mat: M, sh: Shared, p: Patch): M {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, sh, p.uniforms);
    const head = 'uniform sampler2D uNz;uniform float uR,uNight,uTime;uniform vec3 uHaze;varying float vHz;\n';
    s.vertexShader = head + (p.vertHead ?? '') + '\n' + s.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\n vHz=(-mvPosition.z+(modelViewMatrix*vec4(0.,0.,0.,1.)).z)/uR;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vert ?? ''}`);
    s.fragmentShader = head + (p.fragHead ?? '') + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${p.color ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.normal ?? ''}`)
      // sol mais forte que o céu: sombras legíveis mesmo com a luz ambiente alta do site
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=1.5;reflectedLight.indirectDiffuse*=vec3(.5,.54,.62);')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,(gl_FragColor.rgb-totalEmissiveRadiance)*vec3(.52,.57,.72)+totalEmissiveRadiance+vec3(.1,.15,.34)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5),uNight);\n${p.after ?? ''}\n{vec3 q=clamp(gl_FragColor.rgb,0.,1.);float l=dot(q,vec3(.3,.59,.11));q=mix(vec3(l),q,1.1);gl_FragColor.rgb=pow(max(q,0.),vec3(1.12))*1.1;float k=clamp(vHz*.5+.5,0.,1.);gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,k*k*.24);}`);
  };
  mat.customProgramCacheKey = () => 'realista-' + p.key;
  return mat;
}

export type Outline = (ang: number) => number;

/** contorno irregular da maquete: superelipse larga com recortes naturais */
export function outline(ax: number, az: number, n: Noise, wob = 0.05, k = 2.5): Outline {
  return (a) => {
    const c = Math.abs(Math.cos(a)) / ax, s = Math.abs(Math.sin(a)) / az, r = Math.pow(c ** k + s ** k, -1 / k);
    return r * (1 - wob * 0.5 + wob * n.fbm(Math.cos(a) * 2.2 + 7, Math.sin(a) * 2.2 + 3, 3) * 1.6);
  };
}
function warp(u: number, v: number, out: Outline, ax: number, az: number): [number, number] {
  const m = Math.max(Math.abs(u), Math.abs(v)); if (m < 1e-6) return [0, 0];
  const x = u * ax, z = v * az, l = Math.hypot(x, z), R = out(Math.atan2(z, x));
  // perto do centro a grade é regular; na borda encosta no contorno
  const k = mix(1, (m * R) / l, smooth(0.15, 1, m));
  return [x * k, z * k];
}

export function* terrainMesh(f: Field, out: Outline, ax: number, az: number, NU: number, NV: number, deep: number): Steps<{ geo: THREE.BufferGeometry; full: number; coarse: number }> {
  const pos: number[] = [], nor: number[] = [], sk: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NV; j++) { if (j % 24 === 23) yield; for (let i = 0; i <= NU; i++) {
    const [x, z] = warp((i / NU) * 2 - 1, (j / NV) * 2 - 1, out, ax, az), e = 0.05, y = f.at(x, z);
    const dx = f.at(x + e, z) - f.at(x - e, z), dz = f.at(x, z + e) - f.at(x, z - e), l = 1 / Math.hypot(dx, 2 * e, dz);
    pos.push(x, y, z); nor.push(-dx * l, 2 * e * l, -dz * l); sk.push(0);
  } }
  yield;
  const W = NU + 1, id = (i: number, j: number) => j * W + i;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
    if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
  }
  yield;
  // corte lateral da terra
  const ring: number[] = [];
  for (let i = 0; i < NU; i++) ring.push(id(i, 0)); for (let j = 0; j < NV; j++) ring.push(id(NU, j)); for (let i = NU; i > 0; i--) ring.push(id(i, NV)); for (let j = NV; j > 0; j--) ring.push(id(0, j));
  const s0 = pos.length / 3, n = ring.length;
  ring.forEach((v, k) => {
    const p = ring[(k + n - 1) % n], q = ring[(k + 1) % n], tx = pos[q * 3] - pos[p * 3], tz = pos[q * 3 + 2] - pos[p * 3 + 2], l = 1 / Math.hypot(tx, tz);
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = -tz * l * -1, nz = tx * l * -1, bot = -deep + (Math.sin(k * 0.9) * 0.012 + Math.sin(k * 0.31) * 0.035) * Math.min(1, deep / 0.7);
    const mid = (y + bot) / 2, bulge = 0.012 * Math.sin(k * 1.1), r = Math.hypot(x, z), shrink = 0.07;
    pos.push(x, y, z, x + nx * bulge, mid, z + nz * bulge, x - (x / r) * shrink, bot, z - (z / r) * shrink);
    for (let i = 0; i < 3; i++) nor.push(nx, 0.12, nz);
    sk.push(0.001, y - mid + 0.001, y - bot + 0.001);
  });
  for (let k = 0; k < n; k++) { const a = s0 + k * 3, b = s0 + ((k + 1) % n) * 3; for (let r = 0; r < 2; r++) idx.push(a + r, b + r, a + r + 1, b + r, b + r + 1, a + r + 1); }
  const full = idx.length, st = 3;
  for (let j = 0; j + st <= NV; j += st) for (let i = 0; i + st <= NU; i += st) { const a = id(i, j), b = id(i + st, j), c = id(i, j + st), d = id(i + st, j + st); if (Math.max(pos[a * 3 + 1], pos[d * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]) > 0.5) idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aSk', new THREE.Float32BufferAttribute(sk, 1));
  geo.setIndex(idx);
  return { geo, full, coarse: idx.length - full };
}

export type Look = { snow: number; rock: number; dry: number };
export function terrainMaterial(f: Field, sh: Shared, over: THREE.Texture, glow: THREE.Texture, look: Look, own: (t: THREE.Texture) => void): THREE.Material {
  const nm = new THREE.DataTexture(f.normals, f.nx, f.nz); nm.magFilter = THREE.LinearFilter; nm.minFilter = THREE.LinearMipmapLinearFilter; nm.generateMipmaps = true; nm.anisotropy = 4; nm.needsUpdate = true; own(nm);
  const c = glsl, E = [f.hx, f.hz].map((v) => v.toFixed(3)).join(',');
  return natural(new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 }), sh, {
    key: `chao-${look.snow}-${look.dry}-${E}`,
    uniforms: { uNm: { value: nm }, uOv: { value: over }, uGl: { value: glow } },
    vertHead: 'attribute float aSk;varying vec3 vP;varying float vSk;', vert: 'vP=position;vSk=aSk;',
    fragHead: 'uniform sampler2D uNm,uOv,uGl;uniform mat3 normalMatrix;varying vec3 vP;varying float vSk;vec3 oN;vec3 gGlow;\n',
    color: `{
      vec2 hf=vec2(${E}); vec2 fuv=vP.xz/hf*.5+.5; vec4 nm=texture2D(uNm,fuv);
      vec4 a=texture2D(uNz,vP.xz*.23), b=texture2D(uNz,vP.xz*.95+.3), d=texture2D(uNz,vP.xz*3.7);
      vec2 g=nm.rg*2.-1.; g+=(b.ba-.5)*.28+(d.ba-.5)*.3; oN=normalize(vec3(g.x,sqrt(max(.04,1.-dot(g,g))),g.y));
      float slope=1.-sqrt(max(0.,1.-dot(nm.rg*2.-1.,nm.rg*2.-1.)));
      vec4 rx=texture2D(uNz,vec2(vP.z,vP.y*1.6)*1.1), rz=texture2D(uNz,vec2(vP.x,vP.y*1.6)*1.1), rk=mix(rz,rx,smoothstep(.35,.65,abs(g.x)/(abs(g.x)+abs(g.y)+.001)));
      vec3 grass=mix(${c(0x557a33)},${c(0x93a84c)},smoothstep(.25,.75,a.r+(b.r-.5)*.5));
      grass=mix(grass,${c(0xab9f63)},smoothstep(.58,.86,b.r*.6+a.r*.5)*${look.dry.toFixed(2)});
      grass*=.82+.36*d.g;
      grass=mix(grass,mix(${c(0x3a4a26)},${c(0x5b5a35)},d.r),nm.a*.8);
      float strat=.5+.5*sin(vP.y*21.+rk.r*7.+a.r*6.);
      vec3 rock=mix(${c(0x6b665f)},${c(0xa39a8c)},rk.r); rock=mix(rock,${c(0x8a7a66)},strat*.3); rock*=.72+.5*rk.g;
      rock=mix(mix(${c(0x7d6a4a)},${c(0xa08a62)},b.r)*(.8+.4*d.g),rock,smoothstep(.28,.55,vP.y));
      vec3 scree=mix(${c(0x8b8475)},${c(0x9d9a78)},b.r)*(.8+.4*d.g);
      float high=smoothstep(.75,1.25,vP.y+(a.r-.5)*.5);
      vec3 col=mix(grass,scree,high*.75);
      col=mix(col,rock,smoothstep(.13,.25,slope+(b.r-.5)*.16));
      float shore=1.-smoothstep(.05,.15,vP.y+(b.r-.5)*.07);
      col=mix(col,mix(${c(0xcdb98c)},${c(0xe2d2a8)},b.r)*(.88+.24*d.g),shore*(1.-smoothstep(.16,.3,slope)));
      col=mix(col,${c(0x8f7f5c)},(1.-smoothstep(-.02,.03,vP.y))*.75);
      float snow=smoothstep(-.12,.14,vP.y-${look.snow.toFixed(2)}+(b.r-.5)*.55+(a.r-.5)*.3-slope*1.15);
      col=mix(col,mix(${c(0xdfe7ef)},${c(0xfcfdff)},d.g),snow);
      vec2 ouv=fuv+(d.ba-.5)*.0035+(b.ba-.5)*.002; vec4 ov=texture2D(uOv,ouv);
      if(ov.a>.004){vec3 oc=pow(ov.rgb/ov.a,vec3(2.2))*(.86+.28*d.g); col=mix(col,oc,ov.a*step(vSk,.0005));}
      col*=mix(.52,1.12,smoothstep(.12,.72,nm.b));
      gGlow=texture2D(uGl,fuv).rgb*uNight;
      if(vSk>.0005){
        float y=vSk+(b.r-.5)*.03; vec4 q=mix(rz,rx,step(.6,abs(normalize(vNormal).x)));
        q=texture2D(uNz,vec2((vP.x+vP.z)*.9,vP.y*2.4)); vec4 q2=texture2D(uNz,vec2((vP.x-vP.z)*2.6,vP.y*6.));
        vec3 e=mix(${c(0x4a3626)},${c(0x7a5a3c)},smoothstep(.04,.16,y+q.r*.06)); e=mix(e,${c(0x8d7a63)},smoothstep(.22,.42,y+(q.r-.5)*.3));
        e=mix(e,mix(${c(0x5f5b57)},${c(0x857e75)},q.r),smoothstep(.45,.75,y+(q.r-.5)*.3));
        e*=.78+.44*q2.g; e*=.93+.09*sin(vP.y*34.+q.r*14.); col=e; oN=vec3(0.); gGlow=vec3(0.);
      }
      diffuseColor.rgb=col;
    }`,
    normal: 'if(dot(oN,oN)>.1) normal=normalize(normalMatrix*oN);',
    after: 'gl_FragColor.rgb+=gGlow*(.25+diffuseColor.rgb*2.2);',
  });
}

/** mar, rios e cachoeira numa malha só. aW: x fluxo, y espuma, z face do corte, w opacidade */
export function waterMesh(f: Field, out: Outline, ax: number, az: number, rivers: PathPt[][], sea: boolean, deep: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], aw: number[] = [], nor: number[] = [], idx: number[] = [];
  const add = (x: number, y: number, z: number, u: number, v: number, w: number[], n: number[] = [0, 1, 0]) => { pos.push(x, y, z); uv.push(u, v); aw.push(...w); nor.push(...n); return pos.length / 3 - 1; };
  if (sea) {
    const N = 26, base = pos.length / 3;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const [x, z] = warp((i / N) * 2 - 1, (j / N) * 2 - 1, out, ax, az); add(x, 0, z, x, z, [0, 0, 0, 1]); }
    const low = (i: number) => f.at(pos[i * 3], pos[i * 3 + 2]) < 0.04;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = base + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if (low(a) || low(b) || low(c) || low(d)) idx.push(a, c, b, b, c, d); }
    const M = 220; let last = -1;
    for (let k = 0; k <= M; k++) {
      const a = (k / M) * Math.PI * 2, r = out(a) * 1.0015, x = Math.cos(a) * r, z = Math.sin(a) * r, g = f.at(x, z);
      if (g > 0.0) { last = -1; continue; }
      const n = [Math.cos(a), 0, Math.sin(a)], t = add(x, 0, z, a * 5, 0, [0, 0, 1, 1], n), b = add(x, Math.max(g, -deep), z, a * 5, Math.min(deep, -g), [0, 0, 1, 1], n);
      if (last >= 0) idx.push(last, t, last + 1, t, b, last + 1);
      last = t;
    }
  }
  for (const whole of rivers) {
    // o rio termina exatamente na borda da maquete
    const path = whole.filter((p) => Math.hypot(p.x, p.z) < out(Math.atan2(p.z, p.x)) + 0.05), snap = (x: number, z: number): [number, number] => { const l = Math.hypot(x, z), R = out(Math.atan2(z, x)); return l > R - 0.03 ? [(x / l) * R * 1.001, (z / l) * R * 1.001] : [x, z]; };
    let pa = -1;
    path.forEach((p, k) => {
      const a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
      const fall = clamp((a.y - b.y) / l), push = fall * 0.07, W = p.w * 1.3 + 0.03, tail = p.y < 0.02 ? clamp((path[path.length - 1].s - p.s) / 0.5) : 1, inn = whole[0] === path[0] && Math.hypot(p.x, p.z) < out(Math.atan2(p.z, p.x)) - 0.3 ? clamp(p.s / 0.12) : 1;
      const foam = smooth(0.25, 0.8, fall) + 0.25 * smooth(0.1, 0.3, fall);
      const n = [(tx / l) * fall, 1 - fall * 0.8, (tz / l) * fall];
      const pts = [-1, -0.5, 0, 0.5, 1].map((q) => snap(p.x + nx * W * q + (tx / l) * push, p.z + nz * W * q + (tz / l) * push)), y = p.y + 0.004 + fall * 0.03;
      const row = pts.map(([x, z], i) => add(x, y, z, (i / 2 - 1) * W, p.s, [1, foam, 0, tail * inn], n));
      if (p.y > 0.03 && (k === 0 || k === path.length - 1) && Math.hypot(pts[2][0], pts[2][1]) > out(Math.atan2(pts[2][1], pts[2][0])) - 0.02) { const o = Math.hypot(pts[2][0], pts[2][1]), nn = [pts[2][0] / o, 0, pts[2][1] / o]; let last = -1; for (const [x, z] of pts) { const g = Math.min(y, f.at(x, z)), a0 = add(x, y, z, 0, 0, [0, 0, 1, 1], nn); add(x, g, z, 0, y - g, [0, 0, 1, 1], nn); if (last >= 0) idx.push(last, last + 1, a0, a0, last + 1, a0 + 1); last = a0; } }
      if (pa >= 0) for (let i = 0; i < 4; i++) idx.push(pa + i, pa + i + 1, row[i], pa + i + 1, row[i + 1], row[i]);
      pa = row[0];
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4));
  geo.setIndex(idx);
  return geo;
}

export function waterMaterial(f: Field, sh: Shared, own: (t: THREE.Texture) => void): THREE.Material {
  const half = new Uint16Array(f.h.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(f.h[i]);
  const ht = new THREE.DataTexture(half, f.nx, f.nz, THREE.RedFormat, THREE.HalfFloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true; own(ht);
  const c = glsl, E = [f.hx, f.hz].map((v) => v.toFixed(3)).join(',');
  return natural(new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }), sh, {
    key: 'agua-' + E, uniforms: { uHt: { value: ht } },
    vertHead: 'attribute vec4 aW;varying vec4 vW;varying vec3 vP;varying vec2 vU;', vert: 'vW=aW;vP=position;vU=uv;',
    fragHead: 'uniform sampler2D uHt;uniform mat3 normalMatrix;varying vec4 vW;varying vec3 vP;varying vec2 vU;vec3 oN;float gA,gF;\n',
    color: `{
      float dep=vP.y-texture2D(uHt,vP.xz/vec2(${E})*.5+.5).r;
      vec2 fl=vW.x>.5?vec2(vU.x*1.2,vU.y*.9-uTime*.16):vP.xz*.55+vec2(uTime*.012,uTime*.008);
      vec4 a=texture2D(uNz,fl*1.6), b=texture2D(uNz,(vW.x>.5?fl*2.3+vec2(.4,-uTime*.05):vP.zx*1.7-vec2(uTime*.02,uTime*.015)));
      vec2 g=(a.ba+b.ba-1.)*(vW.x>.5?.5:.42); oN=normalize(vec3(g.x,1.,g.y));
      float shallow=exp(-max(dep,0.)*${'7.5'});
      vec3 col=mix(${c(0x1c4a5e)},${c(0x3f8c8a)},smoothstep(0.,.9,shallow)); col=mix(col,${c(0x7fbdae)},smoothstep(.72,1.,shallow)*.7);
      col*=.86+.3*a.r;
      float wave=sin(dep*70.-uTime*1.3+b.r*9.);
      gF=(1.-smoothstep(.0,.028+.018*b.r,dep))*.75+smoothstep(.55,1.,wave)*(1.-smoothstep(.02,.1,dep))*.35;
      gF+=smoothstep(.7,.9,b.r)*smoothstep(.62,.8,a.r)*.12;
      vec4 st=texture2D(uNz,vec2(vU.x*4.5,vP.y*.35+vU.y*.3+uTime*.45)); float fio=smoothstep(.3,.62,st.r); gF=max(gF,vW.y*(.3+.8*fio)); if(vW.y>.4) col=mix(col,vec3(.42,.6,.68),.6);
      gF=clamp(gF,0.,1.); gA=mix(.93,.5,shallow)*vW.w; 
      if(vW.z>.5){col=mix(${c(0x3f8c8a)},${c(0x14384c)},smoothstep(0.,.5,vU.y));gF=smoothstep(.022,.0,vU.y)*.6;gA=.9;oN=vec3(0.);}
      else gA*=smoothstep(-.004,.012,dep);
      col=mix(col,${c(0xf4fafb)},gF); gA=max(gA,gF*vW.w*step(-.004,dep)); if(vW.y>.4) gA*=1.-smoothstep(.09,.155,abs(vU.x)+(st.g-.5)*.07);
      diffuseColor.rgb=col; diffuseColor.a=gA;
    }`,
    normal: 'if(dot(oN,oN)>.1) normal=normalize(normalMatrix*oN);',
    after: `if(vW.z<.5){vec3 V=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,V),0.,1.),3.);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(${c(0xbfd8e6)},${c(0x3b2f63)},uNight),fr*.75*(1.-gF));}`,
  });
}
