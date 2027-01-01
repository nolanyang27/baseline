/*
 * Small signs of life around the 10,000 windows: lamps and traffic along the quay, boats,
 * mast lights, a plane, and the mist that hangs between rows of towers.
 * None of it is a window, and none of it is gold or red, so it can't be taken for a person.
 */
(function (root) {
  'use strict';
  const HEAD = 'precision highp float;\nprecision highp int;\n';

  const spark = {
    vertex: HEAD + `
    in vec3 position; in vec4 aLife; // kind, speed, phase, size
    uniform mat4 viewMatrix, projectionMatrix; uniform float uMirror, uTime, uHigh, uWide, uDay, uSink;
    out vec3 vC;
    void main(){
      vec3 p = position; float k = aLife.x, on = 1.;
      if (k > .5 && k < 1.5) p.x = mod(p.x + uTime * aLife.y + uWide * 2., uWide * 4.) - uWide * 2.;     // cars
      if (k > 1.5 && k < 2.5) on = .12 + pow(max(0., sin(uTime * 1.15 + aLife.z * 6.3)), 14.) * 2.2, on *= 1. - uSink;      // mast lights
      if (k > 2.5) { p.x = mod(p.x + uTime * aLife.y, uWide * 5.) - uWide * 2.5; on = .5 + 2. * step(.93, fract(uTime * .8 + aLife.z)); } // a plane
      if (uMirror > .5) p.y = -p.y;
      vec4 v = viewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * v;
      gl_PointSize = clamp(aLife.w * projectionMatrix[1][1] * uHigh * .5 / -v.z, 1.5, 40.);
      vC = mix(vec3(.72, .84, 1.), vec3(1., .93, .84), fract(aLife.z * 7.)) * on * (uDay > 1. ? 1. - .8 * (uDay - 1.) : 1.) * (k > .5 && k < 1.5 ? .8 : .62);
    }`,
    fragment: HEAD + `in vec3 vC; out vec4 color; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); color = vec4(vC * (exp(-d * 11.) * 1.1 + exp(-d * 3.) * .07) * step(d, 1.), 1.); }`
  };

  const mist = (noise, sky) => ({
    vertex: HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform float uMirror; out vec3 vP;
    void main(){ vP = position; vec3 p = position; if (uMirror > .5) p.y = -p.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragment: HEAD + noise + sky + `in vec3 vP; out vec4 color; uniform float uTime, uSink;
    void main(){
      float n = fbm(vec2(vP.x * .022 + uTime * .010 + vP.z, vP.y * .055 - uTime * .004 + vP.z * .3));
      float a = smoothstep(.30, .80, n) * exp(-max(vP.y - 3., 0.) * .050) * smoothstep(-1., 5., vP.y) * (1. - uSink);
      vec3 c = skyAt(.05) * .10 + skyAt(.3) * .22 + vec3(.0016, .0024, .0052);
      color = vec4(c * a, 1.);
    }`
  });

  // Hulls: a dark boat, a cabin and a mast. aGo carries its speed and where it starts.
  const boat = sky => ({
    vertex: HEAD + `in vec3 position; in vec3 normal; in vec3 aGo; uniform mat4 viewMatrix, projectionMatrix; uniform float uMirror, uTime, uWide; out vec3 vN;
    void main(){
      vec3 p = position; float d = sign(aGo.y); p.x *= d;
      p.y += sin(uTime * .9 + aGo.x) * .10 + p.x * sin(uTime * .7 + aGo.x) * .008;
      p.x += mod(aGo.x + uTime * aGo.y + uWide * 1.5, uWide * 3.) - uWide * 1.5; p.z += aGo.z; vN = normal;
      if (uMirror > .5) p.y = -p.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    fragment: HEAD + sky + `in vec3 vN; out vec4 color; void main(){ color = vec4(vec3(.0035, .0045, .0085) + skyAt(.08) * (.015 + .09 * max(vN.y, 0.)), 1.); }`
  });

  function boats(T, plan) {
    const pos = [], nor = [], go = [];
    const tri = (a, b, c, n, g) => { for (const p of [a, b, c]) { pos.push(...p); nor.push(...n); go.push(...g); } };
    const box = (x0, x1, y0, y1, z0, z1, g, lean) => {
      const l = lean || 0, A = [x0, y0, z1], B = [x1 - l, y0, z1], C = [x1, y1, z1], D = [x0, y1, z1], E = [x1, y1, z0], F = [x0, y1, z0];
      tri(A, B, C, [0, 0, 1], g); tri(A, C, D, [0, 0, 1], g); tri(D, C, E, [0, 1, 0], g); tri(D, E, F, [0, 1, 0], g);
    };
    const near = plan.distance, spots = [[-.32, .9, .14], [.30, -.55, .24], [.05, 1.5, .07], [-.9, -.8, .17]], lights = [], out = [];
    spots.forEach(([x, v, z], i) => {
      const g = [x * plan.width, v, z * near], s = i === 1 ? 1.45 : 1;
      box(-4.4 * s, 4.6 * s, -.2, 1.15 * s, -1, 1, g, 1.3 * s); box(-2.9 * s, 1.1 * s, 1.15 * s, 2.5 * s, -.7, .7, g); box(-1.9 * s, .2 * s, 2.5 * s, 3.3 * s, -.5, .5, g); box(-.95 * s, -.8 * s, 3.3 * s, 6 * s, -.05, .05, g);
      out.push({ x: g[0], v, z: g[2], s });
    });
    const b = new T.BufferGeometry();
    b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); b.setAttribute('aGo', new T.Float32BufferAttribute(go, 3));
    return { geometry: b, list: out, lights };
  }

  root.CityLife = {
    // tips: the tops of masts
    make(T, plan, u, raw, glsl, tips, random) {
      const add = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }, out = [];
      u.uWide.value = plan.width;
      const at = [], life = [], put = (x, y, z, k, v, p, s) => { at.push(x, y, z); life.push(k, v, p, s); };
      const w = plan.width;
      for (let x = -w; x < w; x += 7.3) put(x, 3.3, 5.4, 0, 0, random(), 2.0);
      for (let i = 0; i < w / 2.6; i++) { const way = random() < .5 ? 1 : -1; put((random() * 4 - 2) * w, 1.75 + (way > 0 ? .35 : 0), way > 0 ? 3.2 : 4.4, 1, way * (7 + random() * 8), random(), 1.5); }
      for (const t of tips) put(t[0], t[1], t[2], 2, 0, random(), 2.6);
      put(0, plan.tall * .78, -300, 3, 9, .3, 4.);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('aLife', new T.Float32BufferAttribute(life, 4));
      const sparks = new T.Points(g, raw(spark, u, add)); sparks.renderOrder = 6; out.push(sparks);

      const fleet = boats(T, plan);
      const hulls = new T.Mesh(fleet.geometry, raw(boat(glsl.SKY), u, { side: T.DoubleSide })); hulls.renderOrder = 5; out.push(hulls);

      for (const z of [-9, -31, -54, -92]) {
        const q = new T.BufferGeometry(), W = w * (z < -80 ? 1.6 : .8), H = 46;
        q.setAttribute('position', new T.Float32BufferAttribute([-W, -1, z, W, -1, z, W, H, z, -W, -1, z, W, H, z, -W, H, z], 3));
        const m = new T.Mesh(q, raw(mist(glsl.NOISE, glsl.SKY), u, Object.assign({ side: T.DoubleSide }, add))); m.renderOrder = 4.5; out.push(m);
      }
      for (const m of out) m.frustumCulled = false;
      return { all: out, fleet: fleet.list };
    }
  };
})(window);
