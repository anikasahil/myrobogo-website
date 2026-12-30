/* MyRoboGo landing page: a 3D street at dusk. Everything moving is worked out from one time value, t (seconds). */
import * as T from './three.js';

const $ = id => document.getElementById(id);
const canvas = $('scene'), hero = canvas.parentNode, buttons = [...document.querySelectorAll('#steps button')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, screen.width || 9999) < 760;

/* the robot and the market sign use the page's lettering, so wait briefly for it */
await Promise.race([document.fonts?.load('700 40px Unbounded') ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {});

/* ---------- helpers ---------- */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const scene = new T.Scene();
const mat = (color, roughness = .6, more = {}) => new T.MeshStandardMaterial({ color, roughness, ...more });
const glow = (color, power = 2) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) });
const add = (parent, geo, material, x = 0, y = 0, z = 0, cast = true) => {
  const m = new T.Mesh(geo, material); m.position.set(x, y, z);
  if (!material.isMeshBasicMaterial) { m.castShadow = cast; m.receiveShadow = true; }
  parent.add(m); return m;
};
const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const rbox = (w, h, d, r = .08, s = 4) => new T.RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const rrect = (P, x, y, w, h, r) => { const p = new P(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return p; };
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

const pearl = new T.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: .32, clearcoat: 1, clearcoatRoughness: .08 });
const wall = mat('#ece7e1', .5), dark = mat('#1a2230', .35, { metalness: .3 }), timber = mat('#a8663f', .55), stone = mat('#8f8a8c', .7);
const glass = new T.MeshPhysicalMaterial({ color: '#bfe3ee', roughness: .04, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2.2 });
const strip = glow('#ffc48a', 2.6), cyan = glow('#5ff2e6', 2.4), coral = glow('#ff7d5c', 2.4);

/* ---------- renderer, sky and light ---------- */
const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(32, 1, .3, 420);

const skyMat = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);
    vec3 c=mix(vec3(1.,.40,.17),vec3(.93,.36,.30),smoothstep(0.,.07,y));c=mix(c,vec3(.13,.23,.42),smoothstep(.05,.19,y));c=mix(c,vec3(.012,.045,.13),smoothstep(.15,.36,y));
    float s=max(dot(v,normalize(vec3(.22,.035,-1.))),0.);c+=vec3(1.,.5,.2)*(pow(s,14.)*.35+pow(s,120.)*.6);
    vec2 q=vec2(atan(v.x,-v.z)*5.,v.y*34.);float cl=n(q)*.55+n(q*2.3)*.3+n(q*5.)*.15;
    c=mix(c,vec3(1.,.46,.30),smoothstep(.52,.82,cl)*smoothstep(.03,.1,y)*(1.-smoothstep(.16,.34,y))*.75);
    vec2 g=v.xy/abs(v.z+.0001)*90.;float st=step(.9925,h(floor(g)))*smoothstep(.45,.0,length(fract(g)-.5));c+=st*smoothstep(.2,.45,y)*.9;
    gl_FragColor=vec4(c,1.);}`
});
const sky = new T.Mesh(new T.SphereGeometry(360, 48, 32), skyMat); scene.add(sky);
scene.fog = new T.Fog('#8d4f58', 40, 270);
{ /* reflections on glossy things come from this sky plus two soft lamps */
  const s = new T.Scene(), ball = new T.Mesh(new T.SphereGeometry(50, 32, 16), skyMat); s.add(ball);
  const lamp = (x, y, z, w, h, c, p) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(-9, 13, 16, 13, 7, '#dfeaff', 5); lamp(18, 7, 10, 5, 9, '#ffd2a8', 4); lamp(0, -14, 0, 40, 40, '#3a3340', 1);
  const g = new T.PMREMGenerator(renderer); scene.environment = g.fromScene(s, .03).texture; scene.environmentIntensity = .5; g.dispose();
}
scene.add(new T.HemisphereLight('#8fb4e6', '#5a3a48', .55));
const key = new T.DirectionalLight('#e6e4ff', 1.15); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 50 }); key.shadow.bias = -.0004; key.shadow.normalBias = .03; key.shadow.radius = 5; scene.add(key, key.target);
const rim = new T.DirectionalLight('#ff7a45', 1.5); rim.position.set(8, 7, -30); scene.add(rim);

/* ---------- ground: polished paving that mirrors the street ---------- */
const mirror = new T.Reflector(new T.PlaneGeometry(400, 60), { textureWidth: small ? 512 : 1024, textureHeight: small ? 512 : 768, multisample: 0, clipBias: .001 });
mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0; mirror.renderOrder = -10; mirror.material.colorWrite = false; mirror.material.depthWrite = false; scene.add(mirror); mirror.updateMatrixWorld();
const polished = (color, rough, amount, tile) => {
  const m = mat(color, rough);
  m.onBeforeCompile = s => {
    s.uniforms.uM = { value: mirror.getRenderTarget().texture }; s.uniforms.uT = mirror.material.uniforms.textureMatrix; s.uniforms.uI = { value: mirror.matrixWorld.clone().invert() };
    s.vertexShader = 'uniform mat4 uT,uI;varying vec4 vM;varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvec4 wq=modelMatrix*vec4(transformed,1.);vW=wq.xyz;vM=uT*uI*wq;');
    s.fragmentShader = `uniform sampler2D uM;varying vec4 vM;varying vec3 vW;
      float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tl=vW.xz/vec2(${tile.toFixed(2)},${(tile * .62).toFixed(2)});tl.x+=mod(floor(tl.y),2.)*.5;vec2 fw=fwidth(tl)*1.2;vec2 ed=abs(fract(tl)-.5);float gap=max(smoothstep(.493-fw.x,.5,ed.x),smoothstep(.489-fw.y,.5,ed.y));
        float tone=hh(floor(tl));diffuseColor.rgb*=(.9+.16*tone)*(1.-.5*gap)*(.92+.16*nn(vW.xz*3.));`)
      .replace('#include <opaque_fragment>', `vec2 mu=vM.xy/vM.w;mu+=(vec2(nn(vW.xz*7.),nn(vW.xz*7.+9.))-.5)*.006;vec3 rf=vec3(0.);float ws=0.;
        for(int i=0;i<9;i++){float a=float(i)*2.4,r=sqrt(float(i)/9.);vec2 o=vec2(cos(a),sin(a)*2.2)*r*.0055;float w=1.-r*.6;rf+=min(texture2D(uM,mu+o).rgb,vec3(4.))*w;ws+=w;}rf/=ws;
        float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);float wet=smoothstep(.3,.75,nn(vW.xz*.55))*.35+.75;
        outgoingLight+=rf*(.10+.9*fr)*${amount.toFixed(2)}*wet*(1.-gap*.7);\n#include <opaque_fragment>`);
  };
  return m;
};
const flat = (w, d, m, x, y, z) => { const p = add(scene, new T.PlaneGeometry(w, d), m, x, y, z, false); p.rotation.x = -Math.PI / 2; return p; };
/* the mirrored picture must not contain the paving itself, so the paving sits on a layer only the main camera sees */
camera.layers.enable(1);
flat(400, 7.4, polished('#4d4d5c', .85, .8, 1.7), 20, 0, -1.1).layers.set(1);
flat(400, 12, polished('#181e2c', .8, .85, 60), 20, -.001, 8.6).layers.set(1);
flat(500, 240, mat('#3d3040', 1), 20, -.03, -124.8);
for (const z of [2.6, -4.75]) add(scene, new T.BoxGeometry(400, .035, .07), z > 0 ? cyan : strip, 20, .012, z);
{ const m = glow('#ffffff', .5), g = new T.BoxGeometry(1.7, .012, .09); for (let i = 0; i < 40; i++) add(scene, g, m, -40 + i * 3.4, .004, 7.2); }

/* the buyer's porch: four steps up, a terrace, four steps down. floor(x) is the height the robot walks on */
const RISE = .15, TREAD = .42, N = 4, PORCH = [20, 27], UP = RISE * N;
const floor = x => x < PORCH[0] ? Math.max(0, N - Math.floor((PORCH[0] - x) / TREAD) - 1) * RISE : x > PORCH[1] ? Math.max(0, N - Math.floor((x - PORCH[1]) / TREAD) - 1) * RISE : UP;

/* ---------- route light that runs ahead of the robot ---------- */
const route = add(scene, new T.PlaneGeometry(1, .16), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, len: { value: 1 }, on: { value: 0 }, lift: { value: 0 } },
  vertexShader: 'varying vec2 u;varying float wx;void main(){u=uv;wx=(modelMatrix*vec4(position,1.)).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 u;varying float wx;uniform float t,len,on,lift;void main(){if((lift>.5)!=(wx>20.05&&wx<26.95))discard;float x=u.x*len;float d=smoothstep(.35,.45,abs(fract(x*1.6-t*1.4)-.5));d=1.-d;float e=smoothstep(.5,.25,abs(u.y-.5));gl_FragColor=vec4(vec3(1.,.47,.25)*2.6,d*e*on*smoothstep(0.,.8,x)*(.45+.55*u.x));}' }), 0, .03, 0);
route.rotation.x = -Math.PI / 2; route.castShadow = false;
const routeUp = new T.Mesh(route.geometry, route.material.clone()); routeUp.material.uniforms = { ...route.material.uniforms, lift: { value: 1 } }; routeUp.rotation.x = -Math.PI / 2; scene.add(routeUp);
const rings = [11, 23, 36].map(x => { const r = add(scene, new T.RingGeometry(.93, 1, 64), new T.MeshBasicMaterial({ color: new T.Color('#5ff2e6').multiplyScalar(2), transparent: true, depthWrite: false }), x, floor(x) + .035, 0); r.rotation.x = -Math.PI / 2; return r; });

/* ---------- planting ---------- */
const leaf = (() => { const s = new T.Shape(); s.moveTo(0, -.5); s.quadraticCurveTo(.34, 0, 0, .5); s.quadraticCurveTo(-.34, 0, 0, -.5); const g = new T.ShapeGeometry(s, 3); g.scale(.2, .2, .2); return g; })();
const leafMat = mat('#ffffff', .55, { side: T.DoubleSide }), leaves = []; const O = new T.Object3D(), tint = new T.Color();
const puff = (x, y, z, r, n, a, b, sy = 1) => { for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, f = rnd() * 6.283, k = r * (.72 + .3 * Math.cbrt(rnd())), s = Math.sqrt(1 - u * u); O.position.set(x + s * Math.cos(f) * k, y + u * k * sy, z + s * Math.sin(f) * k); O.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); O.scale.setScalar(.8 + rnd() * .8); O.updateMatrix(); leaves.push([O.matrix.clone(), tint.set(a).lerp(new T.Color(b), rnd() * (.4 + .6 * (u + 1) / 2)).clone()]); } };
const bark = mat('#5f4536', .9), many = small ? .55 : 1;
const branch = (p, a, b, r) => { const v = new T.Vector3().subVectors(b, a), m = add(p, new T.CylinderGeometry(r * .65, r, v.length(), 10), bark); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); };
const V = (x, y, z) => new T.Vector3(x, y, z);
const tree = (x, z, h) => { branch(scene, V(x, 0, z), V(x + .1, h * .5, z), .13); for (const [a, b, c, r] of [[-.8, .95, .1, 1.05], [.75, 1, -.2, 1.05], [0, 1.22, .15, 1.1], [.1, .9, .6, .8]]) { branch(scene, V(x + .1, h * .48, z), V(x + a * .8, h * b * .95, z + c), .07); puff(x + a, h * b, z + c, r, 620 * many, '#2f7a58', '#b4e394', .72); add(scene, new T.IcosahedronGeometry(r * .7, 2), mat('#1b4637', 1), x + a, h * b, z + c).scale.y = .72; } };
const cactusMat = mat('#3f8f72', .6);
const ribbed = (r, h) => { const g = new T.CapsuleGeometry(r, h, 12, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .11 * Math.cos(a * 11); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
const cactus = (x, z, h) => { const g = group(scene, x, .4, z); add(g, ribbed(.24, h), cactusMat, 0, h / 2, 0); for (const [s, y, l] of [[-1, .42, .8], [1, .58, .6]]) { const arm = new T.CatmullRomCurve3([V(0, 0, 0), V(s * .4, .02, 0), V(s * .56, .2, 0), V(s * .58, .3, 0)]); add(g, new T.TubeGeometry(arm, 16, .14, 14), cactusMat, 0, h * y, 0); add(g, ribbed(.145, l), cactusMat, s * .58, h * y + .3 + l / 2, 0); } for (let i = 0; i < 5; i++) add(g, new T.SphereGeometry(.05, 10, 8), mat('#ff6f8e', .6), Math.cos(i * 1.3) * .1, h + .23, Math.sin(i * 1.3) * .1); };
const agaveGeo = (() => { const g = new T.ConeGeometry(.09, .95, 8, 6); g.translate(0, .47, 0); g.scale(1, 1, .4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getY(i) ** 2 * .28); g.computeVertexNormals(); return g; })();
const agaves = []; const agave = (x, y, z, s) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, k = i / 26; O.position.set(x, y, z); O.rotation.set(0, a, 0); O.rotateX(.18 + k * 1.05); O.scale.setScalar(s * (.72 + .35 * k)); O.updateMatrix(); agaves.push(O.matrix.clone()); } };
const planter = (x, z, w) => { add(scene, rbox(w, .46, 1.1, .16), wall, x, .27, z); add(scene, rbox(w - .16, .05, 1, .02), strip, x, .035, z); add(scene, rbox(w - .2, .06, .9, .03), bark, x, .49, z); };
const hedge = (x, z, w) => { planter(x, z, w); for (let i = -w / 2 + .4; i <= w / 2 - .3; i += .42) puff(x + i, .72, z, .36, 85 * many, '#27644a', '#a6d583', .8); };
const pot = (x, z, w) => { planter(x, z, w); agave(x - w * .24, .5, z, .85); cactus(x + w * .12, z, 1.7 + rnd() * .5); agave(x + w * .36, .5, z + .1, .7); };

/* ---------- homes ---------- */
const shell = (p, x, y, z, w, h, d, r = .42, m = pearl, th = .2) => { const s = rrect(T.Shape, x - w / 2, y, w, h, r); s.holes.push(rrect(T.Path, x - w / 2 + th, y + th * .7, w - th * 2, h - th * 1.7, Math.max(.05, r - th))); const g = new T.ExtrudeGeometry(s, { depth: d, bevelThickness: .05, bevelSize: .05, bevelSegments: 4, curveSegments: 20 }); return add(p, g, m, 0, 0, z - d); };
const room = (seedColor, w, h) => paint(512, 256, (c, W, H) => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe2b4'); g.addColorStop(.5, '#f3b57c'); g.addColorStop(1, '#9c5a3c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#b9733f'; for (let i = 0; i < 26; i++) c.fillRect(i * 20, 0, 1.500, H * .82);
  c.fillStyle = seedColor; c.fillRect(W * .1, H * .22, W * .2, H * .34); c.fillStyle = '#fff3dd'; c.beginPath(); c.arc(W * .2, H * .39, H * .1, 0, 7); c.fill();
  for (let r = 0; r < 3; r++) { c.fillStyle = '#6d412b'; c.fillRect(W * .58, H * (.3 + r * .16), W * .34, 5); for (let b = 0; b < 15; b++) { c.fillStyle = pick(['#1f7f86', '#ffcf6b', '#f4efe6', '#e2674d', '#31465f', seedColor]); const bh = H * (.06 + rnd() * .06); c.fillRect(W * .59 + b * 11, H * (.3 + r * .16) - bh, 8, bh); } }
  const s = c.createRadialGradient(W / 2, -10, 10, W / 2, 0, W * .55); s.addColorStop(0, '#fff6dfcc'); s.addColorStop(1, '#fff6df00'); c.fillStyle = s; c.fillRect(0, 0, W, H);
});
const interior = (p, x, y, z, w, h, d, color) => {
  add(p, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: room(color), color: new T.Color(1.15, 1.05, .95) }), x, y + h / 2, z - d + .1);
  add(p, new T.BoxGeometry(w, .04, d), timber, x, y + .02, z - d / 2);
  for (const s of [-1, 1]) add(p, new T.BoxGeometry(.03, h, d), mat('#e8b88d', .8, { emissive: '#8a4d2a', emissiveIntensity: .8 }), x + s * (w / 2 - .02), y + h / 2, z - d / 2);
  add(p, new T.BoxGeometry(w, .03, d), mat('#ffe7c9', .8, { emissive: '#c98a55', emissiveIntensity: .7 }), x, y + h - .02, z - d / 2);
};
const sofa = (p, x, y, z, c) => { const m = mat(c, .85); add(p, rbox(1.8, .34, .75, .12), m, x, y + .3, z); add(p, rbox(1.8, .6, .24, .11), m, x, y + .55, z - .32); for (const s of [-1, 1]) add(p, rbox(.24, .48, .75, .1), m, x + s * .86, y + .36, z); add(p, rbox(.42, .36, .16, .08), mat('#ffd27c', .8), x - .5, y + .6, z - .12).rotation.set(-.2, 0, .1); };
const pendant = (p, x, y, z, r = .15) => { add(p, new T.CylinderGeometry(.008, .008, .5), dark, x, y + .25 + r, z); add(p, new T.SphereGeometry(r, 24, 16), glow('#ffd9a0', 2.6), x, y, z); };
const pane = (p, x, y, z, w, h, n) => { add(p, new T.PlaneGeometry(w, h), glass, x, y + h / 2, z).castShadow = false; for (let i = 1; i < n; i++) add(p, new T.BoxGeometry(.045, h, .06), dark, x - w / 2 + i * w / n, y + h / 2, z); };
const doorway = (p, x, z, color) => { add(p, rbox(1.24, 2.35, .16, .1), dark, x, 1.32, z); add(p, rbox(1.06, 2.18, .16, .09), mat(color, .38), x, 1.27, z + .05); add(p, rbox(.05, 1.1, .05, .02), strip, x + .38, 1.3, z + .16); add(p, rbox(.3, 1.5, .02, .1), glow('#ffd9a0', 1.5), x - .22, 1.4, z + .135); };
const warm = (x, y, z, power, far = 9) => { const l = new T.PointLight('#ffb06a', power, far, 1.7); l.position.set(x, y, z); scene.add(l); };
const roofGarden = (p, x, y, z, w) => { add(p, rbox(w, .22, .7, .1), wall, x, y + .1, z); const wx = p.position.x, wy = p.position.y, wz = p.position.z; for (let i = -w / 2 + .3; i < w / 2; i += .45) puff(wx + x + i, wy + y + .36, wz + z, .3, 48 * many, '#2d6b4d', '#b7dd8c', .8); };
const solar = (p, x, y, z, n) => { const c = new T.MeshPhysicalMaterial({ color: '#12305c', roughness: .12, clearcoat: 1, metalness: .4 }); for (let i = 0; i < n; i++) { const s = add(p, rbox(1.1, .05, 1.2, .02), c, x + i * 1.2, y + .35, z); s.rotation.x = .5; } };

const home = (x, accent, flip, art, up = 0) => {
  const g = group(scene, x, up, -5.4), s = flip ? -1 : 1;
  shell(g, 0, 0, 0, 7.2, 3.15, 5, .5); interior(g, s * -1.1, .16, -.35, 4.5, 2.75, 4, art); pane(g, s * -1.1, .16, -.3, 4.5, 2.75, 4);
  add(g, new T.BoxGeometry(2.4, 2.8, .2), timber, s * 2.25, 1.56, -.35); for (let i = 0; i < 15; i++) add(g, new T.BoxGeometry(.05, 2.75, .05), mat('#7d4629', .6), s * 2.25 - 1.12 + i * .16, 1.56, -.22);
  doorway(g, s * 2.3, -.18, accent); sofa(g, s * -2, .2, -1.7, accent); pendant(g, s * -.2, 2.1, -1.4); pendant(g, s * .25, 1.85, -1.2, .11);
  shell(g, s * -1.2, 3.2, .75, 5, 2.55, 4.6, .55); interior(g, s * -1.2, 3.36, .4, 4.55, 2.15, 3.6, '#31465f'); pane(g, s * -1.2, 3.36, .45, 4.55, 2.15, 3); pendant(g, s * -2.1, 4.75, -.6, .19);
  add(g, rbox(4.5, .035, .05, .01), strip, s * -1.2, 3.13, .72); add(g, rbox(6.4, .035, .05, .01), strip, 0, .1, .06);
  roofGarden(g, s * 2.5, 3.2, -.5, 1.9); solar(g, s * -1.2 - 1.8, 5.75, -1.8, 4);
  warm(x - s * 1, up + 2, -3.9, 13); warm(x + s * 2.3, up + 2.6, -4.2, 5, 5);
};
home(10.6, '#1f8f92', false, '#e2674d'); 
home(23.4, '#e2674d', true, '#1f8f92', UP);
{
  const slab = mat('#6d6a78', .92), z = -2.1, d = 6.4;
  add(scene, rbox(PORCH[1] - PORCH[0], UP, d, .03), slab, (PORCH[0] + PORCH[1]) / 2, UP / 2, z); add(scene, new T.BoxGeometry(7.2, UP, 5), wall, 23.4, UP / 2 - .01, -7.8);
  for (const s of [-1, 1]) { const e = s < 0 ? PORCH[0] : PORCH[1];
    for (let i = 0; i < N; i++) { const h = RISE * (N - i); if (i) add(scene, rbox(TREAD + .04, h, 3.4, .025), slab, e + s * (i - .5) * TREAD, h / 2, -.6); add(scene, new T.BoxGeometry(.03, .022, 3.3), strip, e + s * (i * TREAD + .012), h - .05, -.6); if (i) add(scene, new T.BoxGeometry(TREAD - .04, .02, .02), strip, e + s * (i - .5) * TREAD, h - .05, 1.108); }
    const top = V(e - s * .5, UP + .85, -2.2), foot = V(e + s * (N * TREAD + .1), .85, -2.2), rail = new T.CatmullRomCurve3([V(e - s * 1.3, UP + .85, -2.2), top, V(e, UP + .8, -2.2), foot, V(foot.x + s * .3, .8, -2.2), V(foot.x + s * .32, .02, -2.2)], false, 'catmullrom', .2);
    add(scene, new T.TubeGeometry(rail, 60, .028, 10), pearl); for (const k of [.12, .42]) { const q = rail.getPoint(k); add(scene, new T.CylinderGeometry(.018, .018, q.y - floor(q.x), 10), pearl, q.x, (q.y + floor(q.x)) / 2, -2.2); } }
  add(scene, new T.BoxGeometry(PORCH[1] - PORCH[0], .025, .03), strip, (PORCH[0] + PORCH[1]) / 2, UP - .07, 1.105);
}

/* the host's home, with the robot's garage */
const garageDoor = (() => {
  const g = group(scene, 0, 0, -5.4);
  shell(g, 0, 0, 0, 3.6, 3.05, 5, .45); interior(g, 0, .02, -.15, 3.2, 2.75, 4.6, '#1f8f92');
  add(g, new T.PlaneGeometry(3.15, 2.7), new T.MeshBasicMaterial({ map: paint(512, 440, (c, W, H) => { const k = c.createLinearGradient(0, 0, 0, H); k.addColorStop(0, '#5c7488'); k.addColorStop(1, '#27394c'); c.fillStyle = k; c.fillRect(0, 0, W, H); c.strokeStyle = '#7f98aa'; c.lineWidth = 2; for (let i = 0; i < 9; i++) c.strokeRect(i * 60 - 10, -5, 60, H + 10); c.fillStyle = '#5ff2e6'; c.beginPath(); c.roundRect(212, 96, 88, 150, 22); c.fill(); c.fillStyle = '#16303f'; c.beginPath(); c.moveTo(266, 116); c.lineTo(232, 180); c.lineTo(254, 180); c.lineTo(246, 226); c.lineTo(281, 160); c.lineTo(258, 160); c.closePath(); c.fill(); }) }), 0, 1.4, -4.4);
  for (const x of [-1, 0, 1]) add(g, rbox(.09, .04, 3.6, .02), glow('#d8f6ff', 2.4), x, 2.68, -2.2);
  const pad = add(g, new T.TorusGeometry(1, .035, 10, 64), cyan, 0, .06, -1.7); pad.rotation.x = Math.PI / 2;
  const l = new T.PointLight('#bff3ff', 9, 7, 1.6); l.position.set(0, 2.2, -7); scene.add(l);
  shell(g, -5.1, 0, .3, 6.2, 3.3, 5, .5); interior(g, -5.1, .16, -.05, 5.7, 2.85, 4, '#ffb347'); pane(g, -5.1, .16, 0, 5.7, 2.85, 4); sofa(g, -5.6, .2, -1.6, '#d9803f'); pendant(g, -4, 2.2, -1.1);
  shell(g, -3.2, 3.35, .8, 6.6, 2.5, 4.6, .55); interior(g, -3.2, 3.51, .45, 6.1, 2.1, 3.6, '#31465f'); pane(g, -3.2, 3.51, .5, 6.1, 2.1, 4); pendant(g, -4.4, 4.9, -.5, .18); pendant(g, -1.8, 4.8, -.6, .14);
  add(g, rbox(6, .035, .05, .01), strip, -3.2, 3.28, .76); add(g, rbox(3, .035, .05, .01), cyan, 0, 2.99, .04); roofGarden(g, 1, 3.12, -.6, 1.4); solar(g, -5.6, 5.85, -1.8, 5); warm(-5, 2, -3.7, 13);
  const door = group(g, 0, .12, -.28), slats = []; for (let i = 0; i < 6; i++) { const s = group(door); add(s, rbox(3.2, .43, .07, .03), pearl, 0, .22, 0); if (i === 3) add(s, rbox(1.3, .04, .02, .01), cyan, 0, .22, .045); slats.push(s); }
  return k => slats.forEach((s, i) => { const y = i * .45 + k * 2.75, over = Math.max(0, y - 2.3); s.position.set(0, Math.min(y, 2.36 + over * .02), -Math.min(over, 3)); s.rotation.x = -Math.min(1, over / .4) * Math.PI / 2; });
})();

{ /* the market */
  const g = group(scene, 37, 0, -5.6);
  shell(g, 0, 0, 0, 11, 4.3, 6, .9, pearl, .28); interior(g, 0, .2, -.4, 10.3, 3.7, 5, '#5aa35c'); pane(g, -1.6, .2, -.3, 7, 3.6, 5); for (const x of [2.7, 4.2]) pane(g, x, .2, -.3, 1.4, 3.6, 1);
  add(g, rbox(6.4, .16, 2.4, .07), pearl, 0, 4.36, 1).castShadow = true; add(g, rbox(6.1, .035, .05, .01), strip, 0, 4.26, 2.15);
  const sign = paint(1024, 200, (c, W, H) => { c.clearRect(0, 0, W, H); c.font = '700 150px Unbounded,Figtree,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('Market', W / 2, H / 2 + 6); });
  add(g, rbox(4.4, .86, .1, .05), mat('#14233a', .35), 0, 3.4, .02); add(g, rbox(4.1, .03, .03, .01), strip, 0, 3.02, .09);
  add(g, new T.PlaneGeometry(3.7, .72), new T.MeshBasicMaterial({ map: sign, transparent: true, color: new T.Color('#ffe6c4').multiplyScalar(1.9) }), 0, 3.43, .085);
  const fruit = new T.SphereGeometry(.085, 12, 10), kinds = ['#ff8a2b', '#d8352a', '#7fbf4d', '#ffd23e', '#6a2f6d', '#e8584a'];
  for (let s = 0; s < 3; s++) { const st = group(g, -3.7 + s * 2.05, 0, .75); add(st, rbox(1.8, .62, .95, .1), timber, 0, .36, 0); add(st, rbox(1.6, .03, .8, .01), strip, 0, .03, 0); for (let b = 0; b < 2; b++) { const im = new T.InstancedMesh(fruit, mat(kinds[s * 2 + b], .35), 60); for (let i = 0; i < 60; i++) { O.position.set(-.76 + b * .84 + (i % 5) * .165 + rnd() * .03, .72 + (i >= 25 ? .11 : 0) + (i >= 45 ? .1 : 0), -.33 + (Math.floor(i / 5) % 5) * .165 + rnd() * .03); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); im.setMatrixAt(i, O.matrix); } im.castShadow = true; st.add(im); } }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 22; i++) add(g, rbox(.2, .3 + rnd() * .16, .2, .04), mat(pick(['#1f8f92', '#ffcf6b', '#f4efe6', '#e2674d', '#5aa35c']), .5), -4.6 + i * .43, .95 + r * .75, -3.4, false);
  for (let r = 0; r < 3; r++) add(g, rbox(9.6, .05, .5, .02), timber, 0, .74 + r * .75, -3.4, false);
  for (const x of [-4, -2.6, 2.6, 4]) pendant(g, x, 3.2, -1.6, .2); warm(35, 2.6, -3.9, 20, 11); warm(39.500, 2.4, -3.9, 14, 9);
}

/* gaps between buildings */
hedge(3.7, -4.35, 2.6); pot(5.6, -4.2, 2); pot(16.2, -4.3, 2.8); hedge(18.4, -4.6, 1.8); hedge(28.6, -4.35, 2.4); pot(30.7, -4.2, 1.8); pot(-9.7, -4.2, 2.6); hedge(44, -4.3, 3);
tree(4.4, -8.5, 4.4); tree(17, -7.6, 4.8); tree(29.4, -8, 4.9); tree(-10.5, -8, 4.6); tree(45, -8, 5); if (!small) { tree(5, -13, 5.4); tree(18.5, -13, 5.6); tree(30.5, -14, 5.4); }
{ const im = new T.InstancedMesh(leaf, leafMat, leaves.length); leaves.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
{ const im = new T.InstancedMesh(agaveGeo, mat('#6fae9d', .5), agaves.length); agaves.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.frustumCulled = false; scene.add(im); }
for (const x of [-3.5, 5, 17.4, 29.8, 42.5]) { add(scene, new T.CylinderGeometry(.045, .07, 4.2, 14), dark, x, 2.1, -3.6); const arm = add(scene, new T.TorusGeometry(.55, .035, 10, 40, Math.PI), dark, x + .55, 4.2, -3.6); arm.castShadow = true; add(scene, new T.SphereGeometry(.13, 20, 14), glow('#ffe0b0', 3.2), x + 1.1, 4.15, -3.6); }

/* ---------- distance: city, sky train, mountains ---------- */
{
  const lit = paint(128, 512, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); for (let y = 0; y < 64; y++) for (let x = 0; x < 12; x++) if (rnd() > .52) { c.fillStyle = pick(['#ffd9a0', '#ffbf78', '#cfeaff', '#ffe9c8']); c.globalAlpha = .35 + rnd() * .65; c.fillRect(x * 10.700 + 2, y * 8 + 2, 7, 3.500); } });
  const skin = mat('#33475f', .35, { metalness: .3, emissiveMap: lit, emissive: '#ffffff', emissiveIntensity: .75 });
  for (let i = 0; i < 46; i++) {
    const x = -95 + i * 5.2 + rnd() * 3, z = -72 - rnd() * 70, h = 9 + rnd() * 15 + 17 * Math.exp(-(((x - 34) / 26) ** 2)), r = 2 + rnd() * 2.2, kind = i % 4;
    const geo = kind === 0 ? new T.CylinderGeometry(r * .55, r, h, 28) : kind === 1 ? new T.LatheGeometry(Array.from({ length: 16 }, (_, k) => new T.Vector2(r * (.55 + .5 * Math.sin(.5 + k / 15 * 2.3)), k / 15 * h - h / 2)), 28) : rbox(r * 1.7, h, r * 1.7, .6, 3);
    add(scene, geo, skin, x, h / 2, z, false).rotation.y = rnd(); if (kind < 2) { add(scene, new T.CylinderGeometry(.05, .12, 5, 6), dark, x, h + 2.4, z, false); add(scene, new T.SphereGeometry(.22, 8, 6), coral, x, h + 4.9, z); }
  }
  const ridge = (z, h, c, k) => { const s = new T.Shape(); s.moveTo(-260, -2); for (let x = -260; x <= 300; x += 5) s.lineTo(x, h * (.35 + .32 * Math.abs(Math.sin(x * .021 * k + k)) + .2 * Math.abs(Math.sin(x * .057 * k)) + .07 * Math.sin(x * .19))); s.lineTo(300, -2); add(scene, new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: c, fog: false }), 0, 0, z); };
  ridge(-260, 40, '#8a4a55', 1); ridge(-215, 25, '#54364e', 1.7);
  add(scene, rbox(300, .35, .9, .15), wall, 20, 7.4, -30, false); for (let x = -80; x < 130; x += 14) add(scene, new T.CylinderGeometry(.22, .4, 7.4, 16), wall, x, 3.7, -30, false);
}
const train = group(scene, 0, 8.35, -30); for (let i = 0; i < 4; i++) { const c = add(train, new T.CapsuleGeometry(.72, 5, 10, 24), pearl, i * 6.7, 0, 0, false); c.rotation.z = Math.PI / 2; add(train, rbox(5.2, .5, 1.3, .2), glow('#ffd9a0', 1.7), i * 6.7, .14, .12); }

/* ---------- robot ---------- */
const robot = group(scene), body = group(robot), pod = group(body, 0, 0, 0), legs = [], black = new T.MeshPhysicalMaterial({ color: '#080b12', roughness: .08, clearcoat: 1 }), sun = new T.MeshPhysicalMaterial({ color: '#ffb52e', roughness: .3, clearcoat: 1, clearcoatRoughness: .1 });
const side = (() => { const s = new T.Shape(); s.moveTo(-.72, .3); s.lineTo(.66, .3); s.quadraticCurveTo(.84, .3, .84, .48); s.quadraticCurveTo(.84, .84, .52, .93); s.lineTo(-.62, .93); s.quadraticCurveTo(-.84, .93, -.84, .72); s.lineTo(-.84, .44); s.quadraticCurveTo(-.84, .3, -.72, .3); return s; })();
const hull = (w, k, m) => { const g = new T.ExtrudeGeometry(side, { depth: w - .2, bevelThickness: .1, bevelSize: .1, bevelOffset: -.1, bevelSegments: 8, curveSegments: 24 }); g.translate(0, 0, -(w - .2) / 2); return add(pod, g, m); };
hull(.98, 1, pearl);
add(pod, rbox(1.5, .14, 1.02, .06), sun, -.02, .42, 0); add(pod, rbox(1.36, .025, .8, .01), glow('#ffb35c', 2.2), 0, .285, 0);
{ const v = add(pod, rbox(.3, .42, .84, .14, 8), black, .71, .65, 0); v.rotation.z = .3; }
const eyes = group(pod, .872, .665, 0); eyes.rotation.z = .3; for (const z of [-.17, .17]) add(eyes, rbox(.02, .17, .095, .045), glow('#7dfff0', 3), 0, 0, z);
for (const z of [-.36, .36]) add(pod, rbox(.03, .05, .16, .02), glow('#fff2d8', 2.6), .85, .42, z);
for (const z of [-.505, .505]) { const s = add(pod, new T.PlaneGeometry(.92, .3), new T.MeshBasicMaterial({ transparent: true, map: paint(512, 166, (c, W, H) => { c.font = '700 80px Unbounded,Figtree,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b2436'; c.fillText($('name').textContent, W / 2, H / 2, W - 16); }) }), -.14, .68, z); if (z < 0) s.rotation.y = Math.PI; }
add(pod, rbox(.96, .02, .74, .01), dark, -.2, .935, 0); const wellLight = add(pod, rbox(.86, .02, .64, .01), glow('#ffcf94', 1.6), -.2, .945, 0);
const lid = group(pod, -.7, .94, 0); add(lid, rbox(1.02, .1, .84, .05), pearl, .5, .045, 0); add(lid, rbox(.32, .02, .07, .01), cyan, .78, .1, 0);
add(pod, new T.CylinderGeometry(.012, .016, .75, 10), dark, -.77, 1.25, -.36); add(pod, new T.SphereGeometry(.045, 16, 12), coral, -.77, 1.65, -.36);
pod.scale.set(.86, 1, .92);
/* chassis under the cargo pod */
add(body, rbox(1.32, .2, .4, .09), dark, 0, .2, 0); add(body, rbox(.62, .13, .43, .05), pearl, 0, .2, 0); add(body, rbox(.5, .03, .44, .01), cyan, 0, .2, 0); for (const x of [-.36, .36]) add(body, rbox(.16, .12, .34, .04), black, x, .3, 0);
/* four legs: hip, knee and a powered wheel for a foot */
const THIGH = .36, SHIN = .38, WHEEL = .19, tyreMat = mat('#141922', .8);
{
  const limb = (len, w0, w1, depth) => { const s = new T.Shape(); s.absarc(0, 0, w0, Math.PI / 2, Math.PI * 1.5); s.lineTo(len, -w1); s.absarc(len, 0, w1, -Math.PI / 2, Math.PI / 2); s.lineTo(0, w0); const g = new T.ExtrudeGeometry(s, { depth: depth - .03, bevelThickness: .015, bevelSize: .015, bevelOffset: -.015, bevelSegments: 4, curveSegments: 20 }); g.translate(0, 0, -(depth - .03) / 2); return g; };
  const thighGeo = limb(THIGH, .098, .072, .1), shinGeo = limb(SHIN, .062, .042, .07), motor = new T.CylinderGeometry(.092, .092, .17, 32), knee = new T.CylinderGeometry(.068, .068, .2, 28), cap = new T.CylinderGeometry(.05, .05, .02, 24), tyre = new T.TorusGeometry(.133, .057, 14, 40), hub = new T.CylinderGeometry(.115, .115, .1, 32), ring = new T.TorusGeometry(.082, .01, 8, 32); for (const g of [motor, knee, cap, hub]) g.rotateX(Math.PI / 2);
  for (const fx of [-1, 1]) for (const side of [-1, 1]) {
    const thigh = group(robot), shin = group(robot), w = group(robot);
    add(thigh, thighGeo, pearl); add(thigh, motor, dark, 0, 0, -side * .09); add(thigh, cap, sun, 0, 0, side * .06); add(thigh, knee, dark, THIGH, 0, side * .02); add(thigh, cap, black, THIGH, 0, side * .125);
    add(shin, shinGeo, black); add(shin, rbox(SHIN * .55, .018, .076, .006), sun, SHIN * .48, 0, 0);
    add(w, tyre, tyreMat); add(w, hub, pearl); add(w, ring, cyan, 0, 0, side * .052); for (let i = 0; i < 3; i++) { const q = add(w, rbox(.15, .018, .01, .004), dark, 0, 0, side * .052); q.rotation.z = i * Math.PI / 3; }
    legs.push({ fx, side, thigh, shin, w, hip: new T.Vector3(fx * .5, .2, side * .33) });
  }
}
const under = new T.PointLight('#ffb066', 1.6, 2.6, 1.6); robot.add(under);

/* body height, tilt and all four legs are solved from the ground under each wheel */
const smooth = (x, w = .75) => { let s = 0; for (let i = -6; i <= 6; i++) s += floor(x + i / 6 * w); return s / 13; };
const wheelTop = x => { let y = 0; for (let i = -6; i <= 6; i++) { const d = i / 6 * WHEEL * .98; y = Math.max(y, floor(x + d) + Math.sqrt(WHEEL * WHEEL - d * d)); } return Math.max(y, floor(x) + WHEEL); };
const onSteps = x => { const n = Math.min(Math.abs(x - (PORCH[0] - TREAD * 1.5)), Math.abs(x - (PORCH[1] + TREAD * 1.5))); return Math.min(1, Math.max(0, (2.05 - n) / .7)); };
const walk = (x, z, yaw, roll, speed, crouch) => {
  const c = Math.cos(yaw), sn = Math.sin(yaw), climb = onSteps(x) * Math.abs(c), front = smooth(x + c * .55, .5), rear = smooth(x - c * .55, .5), ground = (front + rear) / 2;
  const tilt = Math.atan2(front - rear, 1.1) * .85 - speed * .018, bobbing = climb * Math.sin(roll * 11) * .018 + Math.sin(roll * 5) * .005;
  robot.position.set(x, 0, z); robot.rotation.y = yaw; body.position.y = ground + .5 + climb * .03 - crouch + bobbing; body.rotation.z = tilt; body.rotation.x = climb * Math.sin(roll * 5.5) * .022;
  under.position.y = ground + .3;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  for (const L of legs) {
    const lx = L.fx * (.57 + crouch * .25), lz = L.side * .43, wx = x + c * lx + sn * lz;
    const step = climb * Math.max(0, Math.sin(roll * 5.5 + (L.fx * L.side > 0 ? 0 : Math.PI))) * .11, wy = Math.max(wheelTop(wx), smooth(wx, .2) + WHEEL * .97) + step;
    const hx = L.hip.x * ct - L.hip.y * st, hy = body.position.y + L.hip.x * st + L.hip.y * ct, dx = lx - hx, dy = wy - hy, d = Math.min(THIGH + SHIN - .004, Math.hypot(dx, dy)), base = Math.atan2(dy, dx);
    const bend = Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)))), a = base - bend, kx = hx + THIGH * Math.cos(a), ky = hy + THIGH * Math.sin(a), b = Math.atan2(wy - ky, lx - kx);
    L.thigh.position.set(hx, hy, L.side * .33); L.thigh.rotation.z = a; L.shin.position.set(kx, ky, L.side * .385); L.shin.rotation.z = b;
    L.w.position.set(kx + SHIN * Math.cos(b), ky + SHIN * Math.sin(b), lz + L.side * .045); L.w.rotation.z = -roll / WHEEL;
  }
};

/* ---------- people ---------- */
const lathe = (pts, m) => { const g = new T.LatheGeometry(new T.SplineCurve(pts.map(p => new T.Vector2(...p))).getPoints(28), 32); g.scale(1, 1, .72); g.computeVertexNormals(); return [g, m]; };
const person = (x, face, up, { skin, hair, coat, legs, trim, long }) => {
  const g = group(scene, x, up, -1.25), S = mat(skin, .6), H = mat(hair, .75), K = mat(coat, .7), L = mat(legs, .75), arms = []; g.rotation.y = face;
  for (const s of [-1, 1]) { add(g, new T.CapsuleGeometry(.078, .56, 8, 18), L, s * .1, .43, 0); add(g, rbox(.15, .1, .29, .05), mat('#f4f1ea', .5), s * .1, .055, .045); add(g, rbox(.152, .025, .292, .01), glow(trim, 1.4), s * .1, .018, .045); }
  add(g, ...lathe([[.0, .72], [.215, .725], [.235, .8], [.2, 1.02], [.212, 1.2], [.19, 1.33], [.1, 1.405], [.07, 1.43]], K)); add(g, new T.TorusGeometry(.085, .028, 10, 28), K, 0, 1.425, 0).rotation.x = Math.PI / 2;
  add(g, new T.CylinderGeometry(.058, .065, .14, 18), S, 0, 1.45, 0); const head = group(g, 0, 1.63, .01); add(head, new T.SphereGeometry(.165, 36, 28), S).scale.set(.94, 1.08, .98);
  for (const s of [-1, 1]) { add(head, new T.SphereGeometry(.017, 12, 10), black, s * .058, .005, .153); add(head, new T.SphereGeometry(.03, 12, 10), S, s * .155, -.01, 0); add(head, rbox(.045, .01, .01, .004), H, s * .058, .05, .155); }
  add(head, new T.SphereGeometry(.019, 12, 10), S, 0, -.028, .165); { const sm = add(head, new T.TorusGeometry(.038, .006, 8, 20, Math.PI * .8), mat('#8a3f35', .7), 0, -.055, .148); sm.rotation.set(-.2, 0, Math.PI * 1.1); }
  const cap = add(head, new T.SphereGeometry(.182, 36, 24, 0, 6.2832, 0, 1.72), H, 0, .022, -.018); cap.rotation.x = -.5; cap.scale.set(.98, 1.05, 1);
  if (long) { const b = add(head, rbox(.34, .42, .19, .09), H, 0, -.14, -.09); b.rotation.x = .06; } else add(head, new T.SphereGeometry(.1, 20, 14), H, .03, .15, .07).scale.set(1.3, .5, .9);
  for (const s of [-1, 1]) { const a = group(g, s * .215, 1.29, 0); add(a, new T.CapsuleGeometry(.057, .4, 8, 16), K, 0, -.22, 0); add(a, new T.SphereGeometry(.052, 16, 12), S, 0, -.51, 0); add(a, new T.TorusGeometry(.056, .009, 8, 24), glow(trim, 1.4), 0, -.42, 0).rotation.x = Math.PI / 2; a.rotation.order = 'ZXY'; arms.push(a); }
  const spot = new T.Vector3();
  return { g, head, pose(k, wave, turn) { g.rotation.y = turn; arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-k, 0, s * (.12 - k * .2)); }); if (wave) arms[1].rotation.set(0, 0, 2.5 + wave * .28); }, hands(k) { return g.localToWorld(spot.set(0, 1.29 - .52 * Math.cos(k), .02 + .52 * Math.sin(k) + .1)).clone(); } };
};
const ana = person(12.45, 0, 0, { skin: '#8d5a3b', hair: '#1d1413', coat: '#1f8f92', legs: '#2b3550', trim: '#5ff2e6', long: true });
const ben = person(24.45, 0, UP, { skin: '#eab48c', hair: '#6e3a22', coat: '#e9e2d6', legs: '#39506b', trim: '#ff9d6b' });
const cy = person(37.45, 0, 0, { skin: '#c48457', hair: '#17110f', coat: '#4f9a63', legs: '#2b3550', trim: '#ffd27c' });

/* ---------- things carried ---------- */
const parcel = group(scene); add(parcel, rbox(.4, .26, .3, .035), mat('#d59b62', .75), 0, .13, 0); add(parcel, rbox(.07, .264, .304, .02), coral, -.05, .13, 0);
const bag = group(scene); add(bag, rbox(.34, .4, .24, .03), mat('#f5ead8', .85), 0, .2, 0); add(bag, new T.CircleGeometry(.075, 28), mat('#4f9a63', .6), 0, .2, .122);
for (const [x, z, r, c] of [[-.09, 0, .085, '#4f9a63'], [.02, .03, .08, '#86c46a'], [.1, -.03, .06, '#e8584a']]) add(bag, new T.IcosahedronGeometry(r, 2), mat(c, .6), x, .43, z);
{ const b = add(bag, new T.CapsuleGeometry(.035, .3, 6, 14), mat('#d8924d', .7), .08, .47, .05); b.rotation.z = -.25; }

/* ---------- finishing: soft glow around lights ---------- */
const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
const composer = new T.EffectComposer(renderer, target), bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .32, .55, 1.05);
composer.addPass(new T.RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new T.OutputPass());

/* ---------- the story ---------- */
const END = 36, PI = Math.PI, mix = (a, b, k) => a + (b - a) * k, unit = v => Math.min(1, Math.max(0, v)), ease = k => k * k * (3 - 2 * k);
const span = (t, a, b) => ease(unit((t - a) / (b - a))), hold = (t, a, b, c, d) => span(t, a, b) - span(t, c, d);
const track = (t, k) => { let i = 1; while (i < k.length - 1 && t > k[i][0]) i++; return mix(k[i - 1][1], k[i][1], span(t, k[i - 1][0], k[i][0])); };
const X = [[3.6, 0], [7, 11], [9.500, 11], [13, 23], [15.500, 23], [19, 36], [21.900, 36], [26, 13.900], [28.500, 13.900], [31.300, 0]], Z = [[1.400, -7.1], [3.500, 0], [32, 0], [33.600, -7.1]];
const YAW = [[3.200, -PI / 2], [4.100, 0], [21.400, 0], [22.500, -PI], [31, -PI], [32, -PI / 2]], LIDS = [[7, 9.300], [13, 15.300], [19, 21.300], [26, 28.300]];
/* camera: distance, height, side offset, how far it looks ahead */
const DIST = [[0, 12.500], [3, 12], [5.500, 14], [7.600, 10], [9.300, 10], [11.200, 11], [12, 10.500], [13.600, 10], [15.400, 10], [16.900, 11.500], [17.800, 14], [19.600, 11.500], [21.500, 11.500], [23.400, 13], [24.900, 12], [26.600, 10], [28.300, 10], [30.500, 13.500], [36, 12.500]];
const HIGH = [[0, 1.900], [5.500, 1.500], [8, 2.300], [11, 1.350], [14, 2.200], [17, 1.350], [20, 2.300], [24, 1.500], [27, 2.200], [36, 1.900]], SIDE = [[0, 3], [3.500, 2], [8, 3.200], [11, -3], [14, -2.400], [17, -3.500], [20, -3], [24, 3.500], [27, 2.600], [31, 1], [36, 3]];
/* the clock runs through the story more slowly while the robot travels, and slower again on the steps */
const CLOCK = [0]; for (let i = 0; i < END * 50; i++) { const a = i / 50, x = track(a, X), v = Math.min(1, Math.abs(track(a + .02, X) - x) * 25); CLOCK.push(CLOCK[i] + .02 / (1 - v * (.2 + .5 * onSteps(x)))); }
const LONG = CLOCK[CLOCK.length - 1], clockAt = v => { const i = Math.min(CLOCK.length - 2, Math.floor(v * 50)); return mix(CLOCK[i], CLOCK[i + 1], v * 50 - i); };
const storyAt = c => { let a = 0, b = CLOCK.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (CLOCK[m] <= c) a = m; else b = m; } return (a + (c - CLOCK[a]) / (CLOCK[b] - CLOCK[a])) / 50; };
let t = 0, playing = true, before = 0, step = -1, wide = 1, ready = false;
const well = new T.Vector3(), look = new T.Vector3();
const fly = (thing, from, to, k) => { thing.position.lerpVectors(from, to, k); thing.position.y += Math.sin(PI * k) * .55; };

const place = () => {
  const x = track(t, X), z = track(t, Z), yaw = track(t, YAW), open = Math.max(...LIDS.map(([a, b]) => hold(t, a, a + .6, b - .5, b)));
  const speed = (track(t + .04, X) - track(t - .04, X)) * Math.cos(yaw), roll = (Math.cos(yaw) > 0 ? x : -x) + z + 7.1;
  /* it kneels to be loaded, and folds down to rest in the garage */
  walk(x, z, yaw, roll, speed, Math.max(.2 * Math.max(...LIDS.map(([a, b]) => hold(t, a - .35, a + .35, b - .4, b + .3))), .26 * (1 - span(t, .3, 1.350)), .26 * span(t, 33.700, 34.700)));
  lid.rotation.z = 1.25 * open; wellLight.visible = open > .02; eyes.scale.y = t % 4.300 > 4.150 ? .12 : 1;
  garageDoor(hold(t, .2, 1.300, 4.600, 5.800) + hold(t, 30, 31.400, 33.800, 35));

  const kA = Math.max(hold(t, -2, -1, 8.900, 9.700) * .85 + hold(t, 6, 7, 8.700, 9.300) * .45, hold(t, 25, 26.200, 40, 41) * (1.300 - .35 * span(t, 27.900, 28.700)));
  const kB = hold(t, 12.400, 13.300, 40, 41) * (1.300 - .35 * span(t, 14.900, 15.700)), kC = hold(t, -2, -1, 20.800, 21.600) * .85 + hold(t, 18, 19, 20.700, 21.300) * .45;
  const wave = (a, b) => t > a && t < b ? Math.sin(t * 9) || .01 : 0;
  ana.pose(kA + .04, wave(30, 31.500) && 0, -.75 + 1.500 * span(t, 10, 11.200) * span(t, 23, 24.500) + (.75 * hold(t, 10, 11.200, 23, 24.500))); ben.pose(kB + .04, wave(10.500, 12.200), -.75 * hold(t, 9, 11, 16, 18)); cy.pose(kC + .04, wave(22, 24), -.75 * hold(t, 15, 17, 22, 24));
  [ana, ben, cy].forEach((p, i) => { p.head.rotation.x = Math.sin(t * 1.300 + i) * .03 + .06; p.head.rotation.y = Math.max(-.5, Math.min(.5, (x - p.g.position.x) * .12)) * .8; });
  well.set(-.2, .86, 0); pod.localToWorld(well);
  const hA = ana.hands(kA + .04), hB = ben.hands(kB + .04), hC = cy.hands(kC + .04); for (const h of [hA, hB, hC]) h.y -= .06;
  if (t < 7.700) parcel.position.copy(hA); else if (t < 8.800) fly(parcel, hA, well, span(t, 7.700, 8.800)); else if (t < 13.700) parcel.position.copy(well); else if (t < 14.800) fly(parcel, well, hB, span(t, 13.700, 14.800)); else parcel.position.copy(hB);
  parcel.visible = t < 8.800 || t > 13.600; parcel.rotation.y = t < 11 ? ana.g.rotation.y : ben.g.rotation.y; parcel.scale.setScalar(1);
  if (t < 19.700) bag.position.copy(hC); else if (t < 20.800) fly(bag, hC, well, span(t, 19.700, 20.800)); else if (t < 26.700) bag.position.copy(well); else if (t < 27.800) fly(bag, well, hA, span(t, 26.700, 27.800)); else bag.position.copy(hA);
  bag.visible = t < 20.800 || t > 26.600; bag.rotation.y = t < 23 ? cy.g.rotation.y : ana.g.rotation.y; bag.scale.setScalar(t > 20.300 && t < 27.200 ? .8 : 1);

  /* light on the ground */
  const goal = t < 7 ? 11 : t < 13 ? 23 : t < 19 ? 36 : t < 26 ? 13.900 : 0, gap = goal - x, len = Math.max(.01, Math.abs(gap) - .9);
  route.scale.x = len; route.position.x = x + Math.sign(gap) * (len / 2 + .9); route.rotation.z = gap < 0 ? PI : 0; routeUp.position.copy(route.position).setY(UP + .02); routeUp.rotation.z = route.rotation.z; routeUp.scale.copy(route.scale);
  const u = route.material.uniforms; u.t.value = t; u.len.value = len; u.on.value = Math.abs(gap) > 1.200 ? hold(t, 3.300, 4.300, 31, 31.500) * (1 - hold(t, 21.300, 21.600, 22.100, 22.500)) : 0;
  rings.forEach((r, i) => { const a = [[4, 9.500], [9.500, 15.500], [15.500, 21.500]][i], on = hold(t, a[0], a[0] + .8, a[1], a[1] + .6), p = t * .8 % 1; r.scale.setScalar(1 + p * .35); r.material.opacity = on * (1 - p); });
  train.position.x = -70 + (t * 7.500 + 40) % 190;

  /* camera */
  const lift = smooth(x, 1.6), far = track(t, DIST) * wide * 1.32, ahead = Math.sin(yaw + PI / 2) * (wide > 1.2 ? .3 : 1.100), tx = x + ahead + (wide > 1.2 ? .35 : 0);
  look.set(tx, (wide > 1.2 ? 4.1 : 3.25) + lift * .5, -1.400 + z * .25); camera.position.set(tx + track(t, SIDE), track(t, HIGH) * (.6 + .4 * wide) + lift * .8, far); camera.lookAt(look);
  key.position.set(x - 7, 13, 11); key.target.position.set(x, 0, -2); sky.position.x = camera.position.x;
  let now = 0; buttons.forEach((b, i) => { if (t >= +b.dataset.t) now = i; });
  if (now !== step) { step = now; buttons.forEach((b, i) => i === now ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); }
};
const draw = () => { place(); composer.render(); if (!ready) { ready = true; hero.classList.add('ready'); } };

/* ---------- size, speed and controls ---------- */
let quality = Math.min(devicePixelRatio || 1, small ? 1.750 : 2), slow = 0, fast = 0;
const fit = () => {
  const w = hero.clientWidth || 1, h = hero.clientHeight || 1, a = w / h; camera.aspect = a; wide = a < 1 ? 1.32 : a < 1.5 ? 1.12 : 1; camera.fov = a < 1 ? 34 : 30; camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality); composer.setPixelRatio(quality); renderer.setSize(w, h, false); composer.setSize(w, h); draw();
};
const tick = now => {
  if (!playing) return; const gap = Math.max(0, now - before); before = now; /* a frame's time can be a little before the time playing began */ t = storyAt((clockAt(t) + Math.min(.05, gap / 1000)) % LONG);
  if (gap < 400) { slow = gap > 26 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && quality > .7) { quality = Math.max(.7, quality * .8); slow = 0; fit(); } }
  draw(); requestAnimationFrame(tick);
};
const play = on => { const start = on && !playing; playing = on; $('pause').textContent = on ? 'Pause animation' : 'Play animation'; if (start) { before = performance.now(); requestAnimationFrame(tick); } };
$('pause').addEventListener('click', () => play(!playing));
$('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { t = +b.dataset.t + (playing ? 0 : +b.dataset.still); draw(); } });
if (calm) { play(false); t = 8.200; }
new ResizeObserver(fit).observe(hero); fit(); before = performance.now(); requestAnimationFrame(tick);
