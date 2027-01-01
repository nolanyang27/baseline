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
    uniform vec3 uEye; uniform float uGlow, uTime, uSignOn, uPick, uPickZ; uniform vec4 uPickAt; uniform sampler2D uSign; uniform vec4 uFrame; // first camera: eye height, distance, width, height seen
    void main(){
      if (vP.y < 0. || uPick >= 0. && vP.z > uPickZ + .6 && uEye.z - uPickZ < 16.) discard; // up close, nothing stands in the way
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
      float close = bare ? 0. : 1. - smoothstep(.004, .03, max(px.x, px.y));
      if (close > 0.) {
        // courses of brick or stone, and a ledge under each window
        vec2 b = vCell * (kind == 4. ? vec2(5., 17.) : kind == 0. ? vec2(2., 5.) : vec2(1., 2.)); b.x += .5 * mod(floor(b.y), 2.) * step(.5, abs(kind - 2.) - .5 + .5);
        vec2 g = min(fract(b), 1. - fract(b)) / max(fwidth(b), vec2(1e-4)), joint = kind == 4. ? vec2(.035, .09) : vec2(.012, .03); joint /= max(fwidth(b), vec2(1e-4));
        float line = max(1. - smoothstep(joint.x - .7, joint.x + .7, g.x), 1. - smoothstep(joint.y - .7, joint.y + .7, g.y));
        face *= mix(1., (.78 + .44 * hash(floor(b) + type * 17.)) * (1. - .45 * line) * (.80 + .22 * noise(vCell * 34.) + .20 * noise(vCell * 210.)), close);
        vec2 o = abs(f - .5) - .5 * shape * vec2(1., 1. / 1.36);
        float ring = max(o.x, o.y), sill = step(o.x, .05) * step(0., o.y) * step(o.y, .035) * step(f.y, .5);
        face *= mix(1., mix(1. - .45 * exp(-max(ring, 0.) * 40.), 1.7, sill), close);
      }
      face *= mix(1., .80, smoothstep(.55, 1., f.y) * (1. - far) * float(!bare));
      // the sky's light: what is left of the sun from the left, the moon from the right
      float dusk = 1. - clamp(uDay, 0., 1.), dawn = clamp(uDay - 1., 0., 1.);
      vec3 sun = skyAt(.0), L = normalize(vec3(mix(-.86, .9, dawn), .10, .32)), M = normalize(vec3(.62, .55, .45));
      vec3 light = mix(vec3(.030, .041, .078), vec3(.022, .022, .040), dusk) + dawn * vec3(.16, .15, .19);
      light *= roof ? 1.5 : 1.;
      light += sun * (.115 * dusk + .30 * dawn) * max(dot(vN, L), 0.) + vec3(.030, .040, .070) * max(dot(vN, M), 0.) * (1. - .5 * dusk) * (1. - dawn);
      light += vec3(.17, .165, .17) * exp(-vP.y * .17) * uGlow * (front ? 1. : .5);      // lamps along the street
      vec3 c = face * light;
      if (uPick >= 0. && close > 0.) {
        // the window we came to see lights the wall around it
        vec2 o = max(abs(vP.xy - uPickAt.xy) - uPickAt.zw * .5, 0.);
        c += face * ((uPickZ < -1000. ? 0. : 1.) * vec3(.50, .36, .22) * exp(-length(o) * 2.1) * close + vec3(.030, .036, .060) * close) * step(vP.z, uPickZ + .3) * (1. - pane);
      }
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
        float spill = textureLod(uSign, q, 5.5).r + .6 * textureLod(uSign, q, 7.).r;
        c += vec3(1., .66, .34) * (m * .105 + spill * .040) * uSignOn * (.55 + 1.2 * stone.r) * (1. - .8 * pane * (1. - far));
        c += vec3(1., .60, .30) * textureLod(uSign, q, 5.).r * uSignOn * .05 * step(vN.z, .6);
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
    out vec2 vUv, vSize; out vec3 vLocal; out vec4 vSeed, vLight; out float vHaze; out float vMove; uniform float uPick, uHer; uniform vec4 uHerSeed; out float vPick, vHer;
    void main(){
      vPick = uPick < 0. || abs(float(gl_InstanceID) - uPick) < .5 ? 1. : .0; vHer = abs(float(gl_InstanceID) - uHer) < .5 ? 1. : 0.;
      vUv = position.xy; vSeed = vHer > .5 ? uHerSeed : iSeed; vLight = iLight;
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
    in vec2 vUv, vSize; in vec3 vLocal; in vec4 vSeed, vLight; in float vHaze, vMove, vPick, vHer; out vec4 color;
    uniform vec3 uEye; uniform float uTime, uPower; uniform vec2 uCell;
    float limb(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)) - r; }
    float join(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
    float arm_(vec2 p, vec2 a, vec2 b, vec2 c, float r1, float r2){ return join(limb(p, a, b, r1), limb(p, b, c, r2), .022); }
    // painted one over the other: nearest edge, tone, depth inside the last shape, and what it is
    void add(inout vec4 r, float d, float tone, float what){ if (d < r.x || d < 0.) r = vec4(min(d, r.x), tone, d, what); }
    // Someone at the window. Height, build, hair, clothes and pose all come from one seed.
    // Gives back the distance to them, how light that part is, how deep inside it we are, and what it is:
    // 1 skin, 2 shirt, 3 trousers or skirt, 4 hair, 0 the rest.
    vec4 person(vec2 q, float s, float ill){
      q.y -= sin(uTime * 1.1 + s * 9.) * .0022;
      float a = fract(s * 5.31), b = fract(s * 17.93), c = fract(s * 11.71), e = fract(s * 23.17), k = fract(s * 37.9);
      q.x *= k > .5 ? 1. : -1.;
      float top = .075 + .12 * e, low = .035 + .05 * fract(e * 7.), skin = .185, dark = .020;
      vec4 r = vec4(9., 0., 9., 0.);
      if (ill > .5 && a < .34) {                          // in bed
        float z = .80; q = (q + vec2(0., .035)) / z;
        add(r, limb(q, vec2(-.28, -.14), vec2(-.28, -.44), .012), .03, 0.);
        add(r, max(abs(q.x) - .29, abs(q.y + .375) - .042), .05, 0.);
        add(r, length((q - vec2(-.185, -.300)) * vec2(.62, 1.25)) - .060, .34, 0.);
        add(r, length((q - vec2(-.155, -.262)) * vec2(.92, 1.05)) - .052, skin, 1.);
        add(r, max(length(q - vec2(-.172, -.252)) - .060, -(length(q - vec2(-.135, -.275)) - .052)), dark, 4.);
        float quilt = join(limb(q, vec2(-.06, -.305), vec2(.27, -.330), .048), length((q - vec2(.12, -.290)) * vec2(.8, 1.)) - .052, .05);
        add(r, quilt, top + .04 * step(.5, fract(q.x * 16.)), 2.);
        return vec4(r.x * z, r.y, r.z * z, r.w);
      }
      if (ill > .5 && a < .67) {                          // on a chair, head in hand
        add(r, max(abs(q.x + .165) - .010, abs(q.y + .29) - .22), .025, 0.);
        add(r, max(abs(q.x + .060) - .115, abs(q.y + .385) - .012), .025, 0.);
        float back = limb(q, vec2(-.100, -.33), vec2(-.045, -.10), .066); back = join(back, limb(q, vec2(-.045, -.10), vec2(-.01, -.07), .058), .03);
        add(r, back, top, 2.);
        add(r, limb(q, vec2(-.090, -.345), vec2(.115, -.335), .046), low, 3.);
        add(r, limb(q, vec2(.115, -.335), vec2(.105, -.62), .038), low, 3.);
        add(r, limb(q, vec2(-.01, -.085), vec2(.100, -.245), .026), top * 1.25, 2.);
        add(r, limb(q, vec2(.100, -.245), vec2(.088, -.060), .021), skin, 1.);
        add(r, join(length((q - vec2(.060, .005)) * vec2(1.08, .94)) - .054, limb(q, vec2(.104, .000), vec2(.118, -.012), .005), .018), skin, 1.);
        float hair = length((q - vec2(.048, .022)) * vec2(1., .92)) - .060; hair = max(hair, -(length(q - vec2(.100, -.020)) - .056));
        if (c > .5) hair = min(hair, limb(q, vec2(.005, .0), vec2(-.020, -.080), .026));
        add(r, hair, dark, 4.);
        return r;
      }
      float z = mix(.86, 1.08, a); q.y += .46; q /= z; q.y -= .46;
      float y = q.y, wide = mix(.92, 1.16, b), sway = .010 * sin(s * 40.);
      q.x -= sway * smoothstep(-.4, .2, y);
      if (ill > .5) {                                     // up, wrapped in a blanket
        // rounded shoulders, the edge held closed in front, falling in folds that open toward the hem
        float half_ = mix(.030, .102, smoothstep(.100, .010, y)); half_ = mix(half_, .128 + .006 * sin(y * 40.), smoothstep(-.02, -.50, y)) * wide;
        float wrap = join(max((abs(q.x + .006) - half_) * .92, max(y - .096, -.62 - y)), limb(q, vec2(-.048 * wide, .030), vec2(.040 * wide, .030), .046), .05);
        float fold = .5 + .5 * sin((q.x - .05) * mix(95., 62., smoothstep(0., -.5, y)) + sin(y * 9. + s * 20.) * .8), plaid = .5 * step(.72, fract(q.x * 13. + .2)) + .5 * step(.72, fract(y * 13.));
        add(r, wrap, top * (.72 + .50 * fold) + .045 * plaid, 2.);
        add(r, max(wrap, limb(q, vec2(.040, .070), vec2(.014 + .02 * sin(s * 30.), -.60), .0022)), top * .28, 2.);
        add(r, join(join(length((q - vec2(.020, .166)) * vec2(1.10, .92)) - .052, limb(q, vec2(.062, .164), vec2(.077, .152), .005), .018), limb(q, vec2(.024, .124), vec2(.056, .121), .011), .022), skin, 1.);
        float hair = max(length((q - vec2(.006, .182)) * vec2(1., .90)) - .060, -(length(q - vec2(.062, .140)) - .056)); add(r, hair, dark, 4.);
        add(r, limb(q, vec2(.06, .00), vec2(.105, .055), .020), skin, 1.); add(r, max(abs(q.x - .118) - .017, abs(y - .075) - .021), .30, 0.);
        return vec4(r.x * z, r.y, r.z * z, r.w);
      }
      q.x += .016 * exp(-pow((y + .19) / .13, 2.)) - .010 * smoothstep(.10, .24, y);   // the weight on one leg, the head tipped the other way
      // legs, or a skirt or long coat
      float flare = step(.60, e);
      add(r, limb(q, vec2(-.036 * wide, -.16), vec2(-.042, -.66), .035), flare > .5 ? skin * .6 : low, flare > .5 ? 1. : 3.);
      add(r, limb(q, vec2(.036 * wide, -.16), vec2(.050, -.66), .035), flare > .5 ? skin * .6 : low * .8, flare > .5 ? 1. : 3.);
      if (flare > .5) add(r, max((abs(q.x) - mix(.066, .118, smoothstep(-.10, -.42, y)) * wide) * .95, max(y + .08, -.43 - y)), low, 3.);
      // the body: shoulders, waist, hips
      float half_ = mix(.088, .060, smoothstep(.08, -.06, y)); half_ = mix(half_, .073, smoothstep(-.06, -.17, y)); half_ *= wide; half_ *= 1. - .62 * smoothstep(.085, .142, y);
      add(r, join(max((abs(q.x) - half_) * .9, max(y - .125, -.185 - y)), limb(q, vec2(-.050 * wide, .082), vec2(.050 * wide, .082), .036), .03), top, 2.);
      add(r, limb(q, vec2(0., .17), vec2(0., .12), .024), skin, 1.);
      // the head and hair
      float face_ = join(length((q - vec2(.004, .224)) * vec2(1.16, .94)) - .053, limb(q, vec2(.046, .222), vec2(.061, .210), .005), .018);
      add(r, join(face_, limb(q, vec2(.006, .182), vec2(.040, .178), .011), .022), skin, 1.);
      float cap = max(length((q - vec2(0., .234)) * vec2(1.04, .92)) - .060, -(length(q - vec2(.034, .196)) - .052)), hair = cap;
      if (c > .84) hair = max(length((q - vec2(-.010, .246)) * vec2(.96, 1.)) - .078, -(length((q - vec2(.040, .205)) * vec2(1., .9)) - .050));
      else if (c > .66) hair = min(cap, length(q - vec2(-.020, .306)) - .027);
      else if (c > .46) hair = min(cap, max(length((q - vec2(-.010, .205)) * vec2(1., .80)) - .072, -(length(q - vec2(.030, .195)) - .056)));
      else if (c > .24) hair = min(cap, limb(q, vec2(-.040, .225), vec2(-.060, .050), .028));
      add(r, hair, dark, 4.);
      // the arms say what they're doing
      vec2 L = vec2(-.074 * wide, .080), R = vec2(.074 * wide, .080); float arm = top * 1.22;
      if (b < .25) {                                      // drinking something warm
        add(r, arm_(q, L, vec2(-.108 * wide, -.05), vec2(-.092, -.17), .024, .020), arm, 2.);
        add(r, arm_(q, R, vec2(.125 * wide, -.045), vec2(.060, .060), .024, .019), arm, 2.); add(r, length((q - vec2(.064, .066)) * vec2(1., .85)) - .019, skin, 1.); add(r, max(abs(q.x - .048) - .017, abs(y - .082) - .020), .62, 0.); add(r, length(q - vec2(-.090, -.185)) - .019, skin, 1.);
      } else if (b < .50) {                               // reading a phone
        add(r, arm_(q, L, vec2(-.112 * wide, -.05), vec2(.020, .010), .024, .019), arm, 2.);
        add(r, arm_(q, R, vec2(.116 * wide, -.05), vec2(.045, .012), .024, .019), arm, 2.); if (vHer < .5) add(r, max(abs(q.x - .034) - .014, abs(y - .040) - .026), 1.1, 0.);
        else {                                            // a pack of pills: foil with three rows of seven
          vec2 k_ = q - vec2(.036, .050); k_ = vec2(k_.x * .985 + k_.y * .17, k_.y * .985 - k_.x * .17);
          add(r, max(abs(k_.x) - .046, abs(k_.y) - .025) - .004, .78, 0.);
          vec2 g_ = vec2(k_.x / .0122, k_.y / .0150), n_ = floor(g_ + .5);
          if (abs(n_.x) < 3.5 && abs(n_.y) < 1.5) add(r, length((g_ - n_) * vec2(.0122, .0150)) - .0044, n_.y > .5 || n_.y > -.5 && n_.x < 1.5 ? .16 : 1.5, 0.);
        } add(r, length(q - vec2(.024, .018)) - .017, skin, 1.); add(r, length(q - vec2(.047, .020)) - .015, skin, 1.);
      } else if (b < .75) {                               // reading a book
        add(r, arm_(q, L, vec2(-.110 * wide, -.055), vec2(-.022, -.022), .024, .019), arm, 2.); add(r, arm_(q, R, vec2(.112 * wide, -.055), vec2(.070, -.018), .024, .019), arm, 2.);
        vec2 k_ = q - vec2(.026, .016); add(r, max(abs(k_.x) - .052, abs(k_.y - abs(k_.x) * .24) - .034), .50, 0.); add(r, max(abs(k_.x) - .003, abs(k_.y) - .034), .10, 0.);
        add(r, length(q - vec2(-.026, -.004)) - .015, skin, 1.); add(r, length(q - vec2(.076, -.002)) - .015, skin, 1.);
      } else {                                            // arms folded
        add(r, limb(q, L, vec2(-.106 * wide, -.020), .025), arm, 2.); add(r, limb(q, R, vec2(.106 * wide, -.020), .025), arm, 2.);
        add(r, limb(q, vec2(-.100 * wide, -.018), vec2(.060, .022), .021), arm, 2.); add(r, limb(q, vec2(.100 * wide, -.022), vec2(-.050, .008), .021), arm * 1.2, 2.); add(r, length(q - vec2(-.062, .014)) - .018, skin, 1.);
      }
      return vec4(r.x * z, r.y, r.z * z, r.w);
    }
    // What else is at the window: a cat or a plant, for about half of them
    float pet(vec2 p, float s){
      if (s < .26) {
        float d = length((p - vec2(0., .046)) * vec2(1.25, .82)) - .046; d = join(d, length((p - vec2(.016, .030)) * vec2(.9, 1.3)) - .040, .02);
        d = join(d, length(p - vec2(.022, .116)) - .027, .016);
        d = min(d, min(limb(p, vec2(.008, .132), vec2(.004, .150), .006), limb(p, vec2(.036, .132), vec2(.041, .149), .006)));
        return min(d, min(limb(p, vec2(-.030, .010), vec2(-.074, .016), .008), limb(p, vec2(-.074, .016), vec2(-.084, .050), .007)));
      }
      if (s < .56) {
        float d = max(abs(p.y - .032) - .032, abs(p.x) - .026 - p.y * .20);
        for (float i = 0.; i < 7.; i++) { float a = (i - 3.) * .34; vec2 e = vec2(sin(a), cos(a)) * (.13 + .05 * fract(s * 91. + i * .37)) + vec2(0., .06), m = mix(vec2(0., .06), e, .5) + vec2(sin(a) * .02, .02);
          d = min(d, min(limb(p, vec2(0., .06), m, .0035), limb(p, m, e, .0085 * (1. + .5 * sin(i))))); }
        return d;
      }
      return 9.;
    }
    float box(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
    void main(){
      float gold = vLight.x, red = vLight.y, white = vLight.z, low = vLight.w;
      vec3 warm = vec3(1., .50, .10), alarm = vec3(1., .040, .075), lamp = vec3(1., .72, .42), cool = vec3(.30, .48, .78);
      vec3 light = warm * gold + alarm * red + mix(lamp, mix(vec3(1., .52, .22), vec3(1., .86, .66), vSeed.x), .55) * white * (.72 + .5 * vSeed.y);
      float lit = gold + red + white;
      vec2 px = fwidth(vUv);
      float near = 1. - smoothstep(.05, .22, max(px.x, px.y));
      float inside_ = 0., who = 0.; vec3 dye = vec3(1.);
      if (near > 0.) {
        // a small room behind the glass, drawn by following the line of sight in
        vec3 d = normalize(vLocal - uEye);
        vec2 half_ = vSize * .5, at = vUv * vSize, dir = d.xy / max(-d.z, 1e-3);
        float deep = 1.05, one = 1. / vSize.y, aa = px.y * 1.3 + .0015;
        float ill = step(.02, red) , s1 = vSeed.y, s2 = fract(vSeed.y * 7.3), flip = s2 > .5 ? 1. : -1.;
        vec2 tside = (half_ - at * sign(d.xy)) / (abs(d.xy) + 1e-5);
        float tback = deep / max(-d.z, 1e-3), t = min(tback, min(tside.x, tside.y));
        vec3 hit = vec3(at, 0.) + d * t;
        vec2 q = (at + dir * deep) * one, w = half_ * one;
        // the lamp stands on a table to one side
        vec2 la = vec2(flip * (w.x - .17), -.02); vec3 lampAt = vec3(la / one, -deep * .8);
        vec3 to_ = (hit - lampAt) * one; float fall = 1. / (1. + 7. * dot(to_, to_));
        float rug = 1.;
        float shade = t == tback ? .30 : t == tside.y ? (d.y > 0. ? .34 : .20 + .05 * step(.5, fract(hit.x * one * 9.))) : .24;
        inside_ = shade * (.35 + 1.9 * fall);
        if (t == tback) {
          // wallpaper, a skirting board, a picture and a shelf of books
          inside_ *= 1. + .05 * step(.5, fract(q.x * 14.)) + .25 * smoothstep(aa, -aa, abs(q.y + .44) - .006);
          float pic = box(q, vec2(-flip * w.x * .42, .20), vec2(.10, .075));
          inside_ = mix(inside_, inside_ * (.35 + .5 * noise(q * 16. + s1 * 30.)), smoothstep(aa, -aa, pic + .012));
          inside_ = mix(inside_, .05, smoothstep(aa, -aa, abs(pic + .006) - .006));
          float shelf = box(q, vec2(-flip * w.x * .42, -.045), vec2(.15, .006));
          inside_ = mix(inside_, .05, smoothstep(aa, -aa, shelf));
          float n = floor(q.x * 48.), tall = .035 + .035 * hash(vec2(n, s1 * 90.));
          float book = box(q, vec2(-flip * w.x * .42, -.039 + tall * .5), vec2(.13, tall * .5));
          inside_ = mix(inside_, inside_ * (.25 + .75 * hash(vec2(n * 3., 7.))), smoothstep(aa, -aa, book) * step(.16, hash(vec2(n, 3. + s1))));
        }
        // table and lamp, nearer than the wall
        vec2 m = (at + dir * deep * .8) * one - la;
        float table = min(box(m, vec2(0., -.20), vec2(.13, .008)), min(box(m, vec2(-.11, -.36), vec2(.007, .16)), box(m, vec2(.11, -.36), vec2(.007, .16))));
        table = min(table, min(limb(m, vec2(0., -.19), vec2(0., -.06), .006), box(m, vec2(0., -.187), vec2(.032, .006))));
        inside_ = mix(inside_, .035, smoothstep(aa, -aa, table));
        float cone = max(abs(m.y) - .05, abs(m.x) - (.052 - m.y * .42)); 
        inside_ = mix(inside_, 1.9, smoothstep(aa, -aa, cone));
        inside_ += .10 * exp(-length(m) * 9.);
        if (vHer > .5) {                                  // the news is on: a radio beside the lamp
          vec2 z_ = m - vec2(-.088, -.158); float set_ = box(z_, vec2(0.), vec2(.040, .026)) - .006;
          inside_ = mix(inside_, .13, smoothstep(aa, -aa, min(set_, limb(z_, vec2(.030, .030), vec2(.062, .118), .0022))));
          float net = length(z_ - vec2(-.018, 0.)) - .018; inside_ = mix(inside_, .05 + .05 * step(.5, fract(z_.x * 170.)) , smoothstep(aa, -aa, net));
          inside_ = mix(inside_, 1.5, smoothstep(aa, -aa, box(z_, vec2(.022, .011), vec2(.014, .005))));
        }
        // the person, close to the glass, with the lamp behind them
        vec2 pq = (at + dir * (.20 + .12 * vSeed.w)) * one - vec2(-flip * (.02 + .10 * s1), ill > .5 ? .0 : -.02);
        vec2 toLamp = normalize(la - (at + dir * .2) * one + vec2(0., .10));
        vec4 body = person(pq, vSeed.w, ill), side = person(pq + toLamp * .007, vSeed.w, ill);
        who = smoothstep(aa, -aa, body.x);
        // rounded by the lamp: bright where a shoulder or a cheek turns to it, dark where it turns away
        float turn = clamp((side.z - body.z) / .007, -1., 1.) * smoothstep(-.052, -.006, body.z);
        float fold = .5 + .5 * noise(pq * vec2(46., 15.) + vSeed.w * 50.);
        if (body.w > 3.5) turn = max(turn, 0.) * smoothstep(-.02, .0, body.x);
        float shape = body.y * (.20 + .42 * fall) * (1. + .50 * turn) * (body.w > 1.5 && body.w < 3.5 ? .78 + .44 * fold : 1.);
        shape += (.62 * smoothstep(-.010, .0, body.x) * max(turn, 0.) + (body.w > 3.5 ? .05 * max(turn, 0.) : 0.)) * (.4 + fall);
        // and a soft shadow of them on the wall
        if (t == tback) inside_ *= 1. - .34 * smoothstep(.07, -.03, person(pq * .94 + toLamp * .05, vSeed.w, ill).x) * (1. - who);
        inside_ = mix(inside_, shape, who);
        float pick = fract(vSeed.w * 91.7);
        vec3 cloth = body.w > 2.5 ? mix(vec3(.55, .62, .95), vec3(1., .80, .62), step(.6, pick)) : pick < .25 ? vec3(.42, .62, 1.) : pick < .5 ? vec3(.45, .86, .72) : pick < .75 ? vec3(1., .96, .90) : vec3(.86, .58, .82);
        vec3 tone_ = mix(vec3(.42, .25, .17), vec3(1.12, .84, .68), fract(vSeed.w * 57.3));
        dye = mix(vec3(1.), body.w < .5 ? vec3(1.) : body.w < 1.5 ? tone_ : body.w < 3.5 ? cloth : vec3(1., .78, .62), who);
        float other = smoothstep(aa, -aa, pet((at * one - vec2(-flip * w.x * (.30 + .28 * s1), -.485)) * vec2(flip, 1.), vHer > .5 ? .1 : fract(vSeed.w * 29.3)));
        inside_ = mix(inside_, .035 + .05 * fall, other); dye = mix(dye, vec3(1.), other);
        // curtains, the frame and its bars
        float drape = w.x * (.16 + .20 * vSeed.z), cx = w.x - abs(vUv.x * vSize.x * one); fold = .5 + .5 * sin(cx * 120. + sin(vUv.y * 5. + s1 * 9.) * 1.2);
        float cloth_ = smoothstep(aa, -aa, cx - drape * (1. - .18 * sin(clamp(.5 - vUv.y, 0., 1.) * 3.1))) * step(.35, vSeed.x);
        inside_ = mix(inside_, (.10 + .22 * fold) * (.5 + 1.2 * fall), cloth_); dye = mix(dye, vec3(1.), cloth_);
        vec2 e = vec2(cx, (.5 - abs(vUv.y)));
        float bar = min(min(e.x, e.y) - .016, abs(vUv.x * vSize.x * one - (vSeed.w > .5 ? 1. : -1.) * w.x * .36) - .006);
        float wood = smoothstep(aa, -aa, bar); inside_ = mix(inside_, .045, wood); dye = mix(dye, vec3(1.), wood);
      }
      float flick = 1. + .05 * sin(uTime * (1. + vSeed.x * 2.) + vSeed.y * 40.);
      vec3 c = light * flick * uPower * (.62 + .76 * vSeed.z * vSeed.z + .16 * vSeed.x);
      // everyone who was fine: a dark pane with a little of the night in it
      vec3 idle = cool * low * (.10 + .55 * vSeed.x * vSeed.x * vSeed.x);
      idle += skyAt(.14 + .2 * vSeed.y) * .07;
      c += idle * (1. - clamp(lit, 0., 1.));
      if (near > 0.) {
        // up close the eye adjusts: the same light, no longer a point
        float most = max(light.r, max(light.g, light.b));
        vec3 tint = lit > .02 ? mix(light / most, red > gold ? vec3(1., .42, .34) : vec3(1., .74, .44), .62) : cool * min(low, 1.) * 1.5;
        c = mix(c, tint * dye * inside_ * (.92 * mix(.20, 1., vPick)) * flick + skyAt(.2) * .05, near);
      }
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
