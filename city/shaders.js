/*
 * What the city is made of. All GLSL, no textures: glass, rooms, water, sky and
 * the stars are worked out per pixel. Colors here are light, not paint. The last
 * pass turns them into what a camera would show.
 */
(function (root) {
  'use strict';
  const HEAD = 'precision highp float;\nprecision highp int;\n';

  const NOISE = `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;

  // The sky's color at a height above the horizon. day: 0 dusk, 1 deep night, 2 first light
  const SKY = `
  uniform float uDay;
  vec3 skyAt(float h){
    h = max(h, 0.);
    vec3 duskLow = vec3(.56, .17, .085), duskMid = vec3(.052, .044, .125), duskTop = vec3(.0045, .0095, .034);
    vec3 nightLow = vec3(.022, .040, .088), nightMid = vec3(.0065, .013, .036), nightTop = vec3(.0016, .0034, .012);
    vec3 dawnLow = vec3(.95, .5, .3), dawnMid = vec3(.3, .28, .44), dawnTop = vec3(.045, .09, .2);
    float a = 1. - smoothstep(-.02, .24, h), b = 1. - smoothstep(.04, .60, h);
    vec3 dusk = mix(mix(duskTop, duskMid, b), duskLow, a * a);
    vec3 night = mix(mix(nightTop, nightMid, b), nightLow, a * a);
    vec3 dawn = mix(mix(dawnTop, dawnMid, b), dawnLow, a * a);
    return uDay < 1. ? mix(dusk, night, uDay) : mix(night, dawn, uDay - 1.);
  }`;

  const S = {};

  // ---------- sky ----------
  S.sky = {
    vertex: HEAD + `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy; gl_Position = vec4(position.xy, .99999, 1.); }`,
    fragment: HEAD + NOISE + SKY + `
    in vec2 vUv; out vec4 color;
    uniform float uHorizon, uMirror, uTime, uAspect, uGlow;
    void main(){
      float y = uMirror > .5 ? uHorizon - vUv.y : vUv.y - uHorizon;
      float h = y * .5;
      vec3 c = skyAt(h);
      // thin high cloud, lit from below by the city
      vec2 q = vec2(vUv.x * uAspect * 1.2 + uTime * .004, h * 5.);
      float cloud = smoothstep(.45, .85, fbm(q * vec2(1.1, 2.4))) * smoothstep(.02, .16, h) * (1. - smoothstep(.3, .8, h));
      c += cloud * mix(vec3(.040, .020, .030), vec3(.004, .007, .014), clamp(uDay, 0., 1.)) * (uDay > 1. ? 1. + 3. * (uDay - 1.) : 1.);
      c += uGlow * mix(vec3(.05, .022, .014), vec3(.012, .016, .030), clamp(uDay, 0., 1.)) * exp(-h * 5.) * exp(-vUv.x * vUv.x * 1.3);
      color = vec4(c, 1.);
    }`
  };

  // ---------- buildings ----------
  S.wall = {
    vertex: HEAD + `
    in vec3 position; in vec3 normal; in vec2 aCell; in vec4 aKind; in float aSink;
    uniform mat4 viewMatrix, projectionMatrix; uniform float uMirror, uSink;
    out vec2 vCell; out vec3 vN, vP; out vec4 vKind;
    void main(){
      vCell = aCell; vN = normal; vKind = aKind;
      vec3 p = position;
      p.y -= uSink * (aSink + 6.);
      vP = p;
      if (uMirror > .5) p.y = -p.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    fragment: HEAD + NOISE + SKY + `
    in vec2 vCell; in vec3 vN, vP; in vec4 vKind; out vec4 color;
    uniform vec3 uEye; uniform float uGlow, uTime, uSignOn; uniform sampler2D uSign; uniform vec4 uFrame; // first camera: eye height, distance, width, height seen
    void main(){
      if (vP.y < 0.) discard;
      vec3 v = normalize(vP - uEye);
      float type = vKind.x, tone = vKind.y, haze = vKind.z, part = vKind.w; // part: 0 wall, 1 ledge, 2 bare wall, 3 lit crown, 4 glass crown
      bool front = vN.z > .9, roof = vN.y > .7, bare = part > .5;
      float kind = min(4., floor(type * 5.));
      // limestone, steel, pale concrete, glass, brick
      vec3 stone = kind < .5 ? vec3(.40, .34, .29) : kind < 1.5 ? vec3(.13, .16, .22) : kind < 2.5 ? vec3(.38, .40, .45) : kind < 3.5 ? vec3(.07, .10, .15) : vec3(.31, .17, .13);
      stone *= .55 + .75 * tone;
      vec2 f = fract(vCell), px = fwidth(vCell);
      float far = clamp(max(px.x, px.y) * 1.4 - .15, 0., 1.);
      vec2 shape = kind < .5 ? vec2(.64, .84) : kind < 1.5 ? vec2(.50, 1.06) : kind < 2.5 ? vec2(.86, .62) : kind < 3.5 ? vec2(.74) : vec2(.58, .70);
      vec2 in_ = (1. - shape * vec2(1., 1. / 1.36)) * .5;
      vec2 edge = smoothstep(in_ - px, in_ + px, f) * (1. - smoothstep(1. - in_ - px, 1. - in_ + px, f));
      float pane = roof || bare ? 0. : mix(edge.x * edge.y, .42, far);
      // what each face is made of, at the scale of bays and floors
      float bay = kind < .5 ? 4. : kind < 1.5 ? 1. : kind < 3.5 ? 6. : 3., floors = kind < .5 ? 9. : kind < 1.5 ? 24. : kind < 2.5 ? 1. : kind < 3.5 ? 12. : 6.;
      float cx = abs(fract(vCell.x / bay + .5) - .5) * bay, cy = abs(fract(vCell.y / floors + .5) - .5) * floors;
      if (bare && !roof && part < 2.5) { cy = abs(fract(vP.y / 12. + .5) - .5) * 12.; }
      float pier = (1. - smoothstep(.10, .16 + px.x, cx)) * min(1., .24 / px.x), belt = (1. - smoothstep(.10, .17 + px.y, cy)) * min(1., .24 / px.y);
      if (bare || roof) pier = 0.; if (roof || part > 2.5) belt = 0.;
      vec3 face = stone * (.72 + .28 * noise(vP.xy * vec2(.35, .12) + type * 40.)) * (1. + pier * (kind == 1. ? 1.0 : .55) + belt * (kind == 2. ? .5 : .75));
      face *= mix(1., .80, smoothstep(.55, 1., f.y) * (1. - far) * float(!bare));
      // the sky's light: what is left of the sun from the left, the moon from the right
      float dusk = 1. - clamp(uDay, 0., 1.), dawn = clamp(uDay - 1., 0., 1.);
      vec3 sun = skyAt(.0), L = normalize(vec3(mix(-.86, .9, dawn), .10, .32)), M = normalize(vec3(.62, .55, .45));
      vec3 light = mix(vec3(.020, .027, .052), vec3(.022, .022, .040), dusk) + dawn * vec3(.16, .15, .19);
      light *= roof ? 1.5 : 1.;
      light += sun * (.115 * dusk + .30 * dawn) * max(dot(vN, L), 0.) + vec3(.030, .040, .070) * max(dot(vN, M), 0.) * (1. - .5 * dusk) * (1. - dawn);
      light += vec3(.17, .165, .17) * exp(-vP.y * .17) * uGlow * (front ? 1. : .5);      // lamps along the street
      vec3 c = face * light;
      // glass holds a dim picture of the sky behind us
      vec3 glass = vec3(.0016, .0030, .0070);
      if (pane > 0. || part > 3.5) {
        vec3 rr = reflect(v, normalize(vN + vec3(hash(floor(vCell)) - .5, hash(floor(vCell) + 9.) - .5, 0.) * (kind == 3. ? .035 : .02)));
        float up = clamp(rr.y * .9 + vP.y * .0048, 0., 1.);
        float fres = .06 + .94 * pow(1. - abs(dot(v, vN)), 4.);
        float cloud = fbm(vec2(vP.x * .035 + rr.x * 2. + type * 9., vP.y * .050 + rr.y * 2.));
        vec3 seen = skyAt(.06 + up * .55) * (.55 + 1.1 * cloud) + skyAt(.03) * smoothstep(.56, .74, cloud) * .10;
        glass += seen * (front ? (kind == 3. ? .30 : .14) : .5 + fres);
      }
      c = mix(c, glass, part > 3.5 ? .8 : pane);
      // crowns are washed from below, in moonlight white
      if (part > 2.5) c += vec3(.20, .225, .27) * (part > 3.5 ? .05 : .13) * exp(-vCell.y * .34) * (roof ? .3 : 1.) * (1. - dawn) * (.4 + tone);
      if (part > .5 && part < 1.5) c += skyAt(.05) * (front ? .030 : .10);
      // the light of the letters falls on the walls around their windows
      if (uSignOn > 0.) {
        float s = uFrame.y / (uFrame.y - vP.z);
        vec2 q = vec2(vP.x * s / uFrame.z + .5, (vP.y - uFrame.x) * s / uFrame.w + .5);
        float m = texture(uSign, q).r * step(.6, vN.z);
        c += vec3(1., .72, .42) * m * uSignOn * .17 * (1. - .8 * pane * (1. - far));
      }
      // distance
      vec3 air = skyAt(.34) * .42 + skyAt(.06) * .035 + vec3(.0010, .0024, .0075);
      c = mix(c, air, haze);
      color = vec4(c, 1.);
    }`
  };

  // ---------- windows: one for each person ----------
  S.pane = {
    vertex: HEAD + `
    in vec3 position; in vec3 iPos; in vec3 iTo; in vec4 iSeed; in vec4 iLight; in vec2 iShape;
    uniform mat4 viewMatrix, projectionMatrix; uniform float uMirror, uMove, uSink, uBig; uniform vec2 uCell;
    out vec2 vUv, vSize; out vec3 vLocal; out vec4 vSeed, vLight; out float vHaze; out float vMove;
    void main(){
      vUv = position.xy; vSeed = iSeed; vLight = iLight;
      float late = iSeed.y * .45, m = clamp((uMove - late) / .55, 0., 1.);
      m = m * m * (3. - 2. * m);
      vec3 from = iPos, to = iTo;
      vec3 p = mix(from, to, m);
      p.z += sin(m * 3.14159) * (18. + 30. * iSeed.z);
      p.y += sin(m * 3.14159) * (4. + 14. * iSeed.w);
      vMove = m;
      vec2 size = mix(iShape, uCell * uBig, m); vSize = size;
      p.xy += position.xy * size;
      vLocal = p;
      vHaze = clamp(-from.z / 66., 0., 1.) * .40 * (1. - m);
      if (uMirror > .5) p.y = -p.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    fragment: HEAD + NOISE + SKY + `
    in vec2 vUv, vSize; in vec3 vLocal; in vec4 vSeed, vLight; in float vHaze, vMove; out vec4 color;
    uniform vec3 uEye; uniform float uTime, uPower; uniform vec2 uCell;
    float person(vec2 q, float s){
      // head and shoulders, seen from across the street
      float head = length((q - vec2(0., .28)) * vec2(1.12, 1.)) - .085;
      vec2 b = q - vec2(0., -.12); b.x = abs(b.x);
      float body = length(max(b - vec2(.07, .17), 0.)) - .085;
      return min(head, body);
    }
    void main(){
      float gold = vLight.x, red = vLight.y, white = vLight.z, low = vLight.w;
      vec3 warm = vec3(1., .50, .10), alarm = vec3(1., .060, .050), lamp = vec3(1., .72, .42), cool = vec3(.30, .48, .78);
      vec3 light = warm * gold + alarm * red + lamp * white;
      float lit = gold + red + white;
      vec2 px = fwidth(vUv);
      float near = 1. - smoothstep(.05, .22, max(px.x, px.y));
      float room = 1.;
      if (near > 0.) {
        // a small lit room behind the glass, drawn by following the line of sight in
        vec3 d = normalize(vLocal - uEye);
        vec2 half_ = vSize * .5; vec2 at = vUv * vSize;
        float deep = 1.1;
        vec2 tside = (sign(d.xy) * half_ - at) / (abs(d.xy) + 1e-5) * sign(d.xy) * sign(d.xy);
        tside = (half_ - at * sign(d.xy)) / (abs(d.xy) + 1e-5);
        float tback = deep / max(-d.z, 1e-3);
        float t = min(tback, min(tside.x, tside.y));
        vec3 hit = vec3(at, 0.) + d * t;
        float wall = t == tback ? 1. : t == tside.y ? (d.y > 0. ? 1.15 : .5) : .72;
        float lampAt = length(hit - vec3((vSeed.z - .5) * vSize.x * .6, half_.y * .7, -deep * .6));
        float inside = wall * (.55 + .75 / (1. + 5. * lampAt * lampAt));
        // the person
        float tp = (.30 + .25 * vSeed.w) / max(-d.z, 1e-3);
        vec2 q = (at + d.xy * tp) / vSize.y + vec2((vSeed.y - .5) * .28, .12);
        float shape = person(q, vSeed.w);
        float who = 1. - smoothstep(-.006, .012 + px.y, shape);
        inside = mix(inside, .045, who * step(.02, lit + low * 0.));
        // the frame, and a blind on some
        float blind = vUv.y > .5 - .35 * step(.62, vSeed.x) * vSeed.z ? .55 + .25 * step(.5, fract(vUv.y * 26.)) : 1.;
        float bar = smoothstep(.0, .012 + px.x, abs(vUv.x + (vSeed.w > .5 ? .18 : -.16)) - .012);
        float rim = smoothstep(.5, .5 - .03 - px.x, abs(vUv.x)) * smoothstep(.5, .5 - .025 - px.y, abs(vUv.y));
        room = mix(1., inside * blind * mix(.25, 1., bar) * rim * 1.25, near);
      }
      float flick = 1. + .05 * sin(uTime * (1. + vSeed.x * 2.) + vSeed.y * 40.);
      vec3 c = light * room * flick * uPower * (.62 + .76 * vSeed.z * vSeed.z + .16 * vSeed.x);
      // everyone who was fine: a dark pane with a little of the night in it
      vec3 idle = cool * low * (.10 + .55 * vSeed.x * vSeed.x * vSeed.x);
      idle += skyAt(.14 + .2 * vSeed.y) * .07;
      c += idle * mix(1., .6 + .5 * room, near) * (1. - clamp(lit, 0., 1.));
      c = mix(c, skyAt(.34) * .42 + skyAt(.06) * .035 + vec3(.0010, .0024, .0075), vHaze * (1. - clamp(lit, 0., .75)));
      color = vec4(c, 1.);
    }`
  };

  // ---------- stars: one for each result ----------
  S.star = {
    vertex: HEAD + `
    in vec2 position; in float aGone; in float aSeed;
    uniform float uMirror, uHorizon, uBorn, uSweep, uFlat, uShow, uPx, uTime, uFew, uLum;
    uniform vec4 uArch;   // center x, center y, radius x, radius y
    uniform vec4 uAngles; // from, to, band width, unused
    uniform vec4 uLine;   // flat view: left, right, y, height
    uniform vec2 uSpan, uZoom; // helped at the two ends of the arch, and of the flat view
    out vec3 vColor; out float vCore;
    void main(){
      float helped = position.x, dev = position.y;
      float s = (helped - uSpan.x) / max(uSpan.y - uSpan.x, 1e-3);
      float a = mix(uAngles.x, uAngles.y, s);
      float r = 1. + dev * uAngles.z;
      vec2 arch = uArch.xy + vec2(-cos(a) * uArch.z, sin(a) * uArch.w) * r;
      vec2 flatp = vec2(mix(uLine.x, uLine.y, (helped - uZoom.x) / (uZoom.y - uZoom.x)), uLine.z + dev * uLine.w);
      vec2 p = mix(arch, flatp, uFlat);
      float born = smoothstep(0., .08, uBorn * 1.1 - s - .02 * aSeed);
      float front = uSweep * 1.15 - s;                     // the clue passes over the field
      float flash = aGone > .5 ? exp(-abs(front) * 90.) : 0.;
      float alive = aGone > .5 ? 1. - smoothstep(0., .02, front) : 1.;
      float twinkle = .8 + .2 * sin(uTime * (.6 + aSeed * 2.) + aSeed * 80.);
      float size = mix(.75, 1.9, aSeed * aSeed * aSeed);
      float keep = aGone > .5 ? 0. : uFew;
      vec3 cool = vec3(.52, .70, 1.), warm = vec3(1., .74, .40);
      vec3 c = mix(cool, warm, smoothstep(0., .75, s));
      c = mix(c, vec3(1., .66, .26), keep);
      float bright = (.20 + .9 * aSeed * aSeed * aSeed) * mix(uLum, 1., keep) * born * alive * twinkle * uShow;
      vColor = c * (bright * (1. + keep * 5.) + flash * uShow * 1.6);
      vCore = 1.;
      if (uMirror > .5) p.y = 2. * uHorizon - p.y;
      if (bright + flash < .002 || abs(p.x) > 1.1 || p.y > 1.1) p = vec2(9.);
      gl_Position = vec4(p, .9999, 1.);
      gl_PointSize = max(1.2, uPx * size * (1. + keep * 1.9 + flash));
    }`,
    fragment: HEAD + `
    in vec3 vColor; in float vCore; out vec4 color;
    void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); float k = exp(-d * 2.6) * step(d, 1.); color = vec4(vColor * k, 1.); }`
  };

  // ---------- water ----------
  S.water = {
    vertex: HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec4 vC;
    void main(){ vP = position; gl_Position = vC = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragment: HEAD + NOISE + SKY + `
    in vec3 vP; in vec4 vC; out vec4 color;
    uniform sampler2D uReflect; uniform vec3 uEye; uniform float uTime, uWide; uniform vec3 uTouch; uniform vec4 uBoat[4];
    void main(){
      vec2 uv = vC.xy / vC.w * .5 + .5;
      float away = length(vP.xz - uEye.xz);
      vec2 w = vP.xz * vec2(.16, .055);
      float n1 = noise(w * 1.7 + vec2(uTime * .25, uTime * .5)) - .5;
      float n2 = noise(w * vec2(4.6, 5.2) - vec2(uTime * .32, -uTime * .8)) - .5;
      float n3 = noise(vP.xz * vec2(1.6, .55) + vec2(uTime * .5, uTime * 1.4)) - .5;
      float rough = smoothstep(0., 90., vP.z + 12.);
      vec2 push = vec2(n1 * .0065 + n2 * .0050 + n3 * .0035, n1 * .045 + n2 * .034 + n3 * .020) * (.25 + rough);
      // rings where the pointer meets the water, and a wake behind each boat
      float d = length((vP.xz - uTouch.xy) * vec2(1., .55)), ring = sin(d * 1.5 - uTime * 5.) * exp(-d * .16) * uTouch.z;
      push += vec2(ring * .0020, ring * .020);
      float foam = 0.;
      for (int i = 0; i < 4; i++) {
        vec4 b = uBoat[i]; vec2 o = vec2((vP.x - b.x) * -sign(b.y), abs(vP.z - b.z));
        float back = o.x + 4.; if (back > 0. && back < 70.) foam += exp(-pow((o.y - back * .20) / (.5 + back * .035), 2.)) * exp(-back * .045) + .5 * exp(-o.y * o.y * .8) * exp(-back * .09);
      }
      // light smears downward on rippled water
      vec3 c = vec3(0.); float sum = 0.;
      for (int i = 0; i < 11; i++) {
        float k = (float(i) - 5.) / 5.;
        float a = exp(-k * k * 1.6);
        c += texture(uReflect, clamp(uv + push + vec2(k * .0010, k * .060 * (.15 + rough)), vec2(.001), vec2(.999))).rgb * a; sum += a;
      }
      c /= sum;
      vec3 v = normalize(vP - uEye);
      float fres = .25 + .75 * pow(1. - clamp(-v.y, 0., 1.), 5.);
      vec3 deep = vec3(.004, .010, .020) + skyAt(.25) * .05;
      c = mix(deep * .3, c, fres * .62);
      c += smoothstep(.34, .5, n2 + n3 * .6) * skyAt(.08) * .10 * rough;
      c += foam * (.35 + n3 + n2) * (skyAt(.1) * .5 + vec3(.012, .015, .022));
      color = vec4(c, 1.);
    }`
  };

  // ---------- camera: bloom, tone, grain ----------
  const FULL = HEAD + `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
  S.down = { vertex: FULL, fragment: HEAD + `
    in vec2 vUv; out vec4 color; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uFirst;
    vec3 t(vec2 o){ vec3 c = min(texture(uFrom, vUv + o * uStep).rgb, vec3(24.)); return uFirst > .5 ? c / (1. + .10 * max(c.r, max(c.g, c.b))) : c; }
    void main(){
      vec3 a = t(vec2(0.)) * 4.;
      a += t(vec2(-1., -1.)) + t(vec2(1., -1.)) + t(vec2(-1., 1.)) + t(vec2(1., 1.));
      a += 2. * (t(vec2(-1., 0.)) + t(vec2(1., 0.)) + t(vec2(0., -1.)) + t(vec2(0., 1.)));
      a /= 16.;
      if (uFirst > .5) { float l = max(a.r, max(a.g, a.b)); a *= smoothstep(.10, .9, l); }
      color = vec4(a, 1.);
    }` };
  S.up = { vertex: FULL, fragment: HEAD + `
    in vec2 vUv; out vec4 color; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uGain;
    void main(){
      vec3 a = texture(uFrom, vUv).rgb * 4.;
      a += texture(uFrom, vUv + uStep * vec2(-1., -1.)).rgb + texture(uFrom, vUv + uStep * vec2(1., -1.)).rgb + texture(uFrom, vUv + uStep * vec2(-1., 1.)).rgb + texture(uFrom, vUv + uStep * vec2(1., 1.)).rgb;
      a += 2. * (texture(uFrom, vUv + uStep * vec2(-1., 0.)).rgb + texture(uFrom, vUv + uStep * vec2(1., 0.)).rgb + texture(uFrom, vUv + uStep * vec2(0., -1.)).rgb + texture(uFrom, vUv + uStep * vec2(0., 1.)).rgb);
      color = vec4(a / 16. * uGain, 1.);
    }` };
  S.film = { vertex: FULL, fragment: HEAD + NOISE + `
    in vec2 vUv; out vec4 color; uniform sampler2D uFrom, uBloom; uniform float uTime, uBloomGain, uDim, uAspect;
    vec3 tone(vec3 x){ // brightness is compressed, hue is mostly kept, so gold stays gold
      x *= 1.35; float m = max(x.r, max(x.g, x.b)) + 1e-5;
      float t = clamp((m * (2.51 * m + .03)) / (m * (2.43 * m + .59) + .14), 0., 1.);
      vec3 hue = x / m * t; vec3 each = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
      return mix(hue, each, .42); }
    void main(){
      vec3 c = texture(uFrom, vUv).rgb + texture(uBloom, vUv).rgb * uBloomGain;
      vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55;
      c = tone(c * uDim);
      c = pow(c, vec3(1. / 2.2));
      c += (hash(vUv * 917. + fract(uTime) * 13.) - .5) * .018;
      color = vec4(c, 1.);
    }` };

  S.NOISE = NOISE; S.SKY = SKY;
  root.CityShaders = S;
})(window);
