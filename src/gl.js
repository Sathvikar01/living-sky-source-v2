/* The painter.

   Nothing here is a filter over a video of a scene. Each layer of the landscape is a
   texture that keeps its paint. Brush strokes are instanced quads that read one colour
   from a small reference image, and they are drawn once. After that a frame costs one
   composite pass. The sky keeps receiving a few new strokes, so the clouds move. */
const glsl = String.raw;

const VS_FULL = glsl`#version 300 es
void main(){ vec2 a = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(a, 0., 1.); }`;

const NOISE = glsl`
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
`;
const COMMON = glsl`#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse;
uniform vec3 uZen, uHor, uSunCol, uAmb, uFogCol;
uniform vec2 uSun, uMoon;
uniform float uSunVis, uSunGlow, uMoonVis, uMoonPhase, uNight, uDay, uCloud, uRain, uWet, uFog, uStorm, uFlash, uSnow, uWind, uWindX, uAsp, uInk;
` + NOISE + glsl`
const mat2 MR = mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=MR*p; a*=.5; } return s; }
float fbm3(vec2 p){ float s=0., a=.5; for(int i=0;i<3;i++){ s+=a*vn(p); p=MR*p; a*=.5; } return s; }
float n1(float x){ float i=floor(x), f=fract(x); return mix(h11(i),h11(i+1.),f*f*(3.-2.*f)); }
float ridge(float x){ return n1(x)*.55 + n1(x*2.13+3.1)*.27 + n1(x*4.37+7.7)*.12 + n1(x*9.1+1.3)*.06; }
vec2 sunP(float H, float asp){ return vec2(uSun.x*asp*.5, H + .045 + uSun.y*.42); }
vec2 moonP(float H, float asp){ return vec2(uMoon.x*asp*.5, H + .045 + uMoon.y*.42); }
float bankTop(float x){ return -.215 + ridge(x*1.5 + 20.)*.07; }
float grassTop(float x){ return -.43 + ridge(x*2.3 + 40.)*.04; }
`;

/* ---------- reference images: small, one colour per brush stroke ---------- */
const REF = COMMON + glsl`
out vec4 o;
uniform vec4 uRect;   // x, y, width, height of the layer, in viewport heights
float asp;

vec4 clouds(vec2 p, float H, vec2 sp){
  float h = p.y - H;
  if (h < -0.01) return vec4(0.);
  float z = 1./(h + .22);
  vec2 q = vec2(p.x*z*.9, z*1.6);
  float drift = uTime*(.012 + .05*uWind)*(uWindX >= 0. ? 1. : -1.);
  q.x += drift; 
  vec2 w = vec2(fbm3(q*1.2 + vec2(0., uTime*.004)), fbm3(q*1.2 + vec2(5.2, 1.3)));
  float d = fbm(q*1.5 + w*1.5);
  float cov = mix(.70, .26, uCloud);
  float a = smoothstep(cov, cov + .20 + .1*uCloud, d);
  a *= smoothstep(-.01, .07, h);
  vec2 toSun = normalize(sp - p + 1e-4);
  float d2 = fbm(q*1.5 + w*1.5 + toSun*vec2(.10,-.10));
  float light = clamp((d - d2)*5. + .45, 0., 1.);
  vec3 body = mix(uAmb*.78, vec3(lum(uHor)), .3);
  body = mix(body, vec3(lum(body))*.75, uStorm*.6);
  vec3 lit = uSunCol*1.0 + uHor*.12 + .06;
  vec3 col = mix(body*.8, lit, light*uSunGlow*.8 + .1);
  col = mix(col, col*vec3(.55,.58,.66), uStorm*.7);
  // moonlit rims at night
  vec2 mp = moonP(H, asp);
  col += vec3(.20,.24,.34)*uMoonVis*uNight*exp(-length(p-mp)*3.)*light;
  col += vec3(.75,.78,.95)*uFlash*(.5 + a);
  return vec4(col, a*(.88 + .12*uCloud));
}

// the part of the sky that carries text: light behind dark ink, or dark behind pale paint
vec3 write(vec3 c){
  float l = lum(c); vec3 hue = c - l;
  vec3 day = .665 + .285*l + hue*1.02, dark = l*.64 + .012 + hue*.92 + vec3(-.012, .004, .05)*uStorm;
  return clamp(mix(dark, day, uInk), 0., 1.);
}
vec3 sky(vec2 p, float H, out float starMask){
  float h = max(p.y - H, 0.);
  float g = clamp(h/.62, 0., 1.);
  vec3 c = mix(uHor, uZen, pow(g, .55));
  vec2 sp = sunP(H, asp);
  float ds = length(p - sp);
  c += uSunCol*(exp(-ds*3.)*.42 + exp(-ds*10.)*.55)*uSunGlow;
  float low = 1. - smoothstep(-.05, .30, sp.y - H);
  c += uSunCol*low*.45*exp(-abs(p.y - H)*7.)*exp(-abs(p.x - sp.x)*1.1)*uSunGlow;
  // sun disc
  float disc = smoothstep(.036, .029, ds);
  c = mix(c, uSunCol*1.25 + vec3(.12,.1,.05), disc*uSunVis);
  // moon
  vec2 mp = moonP(H, asp);
  vec2 md = (p - mp)/.028;
  float mr = length(md);
  float mdisc = smoothstep(1.05, .95, mr);
  c += vec3(.55,.6,.75)*exp(-length(p-mp)*14.)*.18*uMoonVis;
  if (mdisc > 0.) {
    float yy = clamp(md.y, -1., 1.);
    float edge = sqrt(max(0., 1. - yy*yy));
    float ph = uMoonPhase < .5 ? uMoonPhase : 1. - uMoonPhase;
    float xs = uMoonPhase < .5 ? md.x : -md.x;
    float term = edge*cos(6.2831853*ph);
    float lit = smoothstep(term - .08, term + .08, xs);
    vec3 surf = vec3(.93,.91,.84)*(.82 + .18*fbm3(md*2.3 + 4.));
    vec3 mc = mix(vec3(.05,.07,.12) + c*.25, surf, lit);
    c = mix(c, mc, mdisc*uMoonVis);
  }
  // high up there is no land: wide currents of the two sky colours, calm enough to write on
  float up = smoothstep(.40, .74, h);
  if (up > 0.) {
    vec2 q = p*vec2(.85, 1.9) + vec2(0., 3.); q += (vec2(fbm3(q*1.3 + 2.), fbm3(q*1.3 + 9.)) - .5)*1.5;
    float n = fbm3(q*1.25 + uTime*.003), n2 = fbm3(q*2.1 + 31.);
    vec3 cur = mix(uZen, uHor, smoothstep(.30, .70, n)*.86);
    cur = mix(cur, uZen*.86 + uSunCol*uSunGlow*.05, smoothstep(.52, .74, n2)*.6);
    cur = mix(cur, mix(uHor, uSunCol*uSunGlow*.35 + uHor*.35 + .42*uInk, .65), smoothstep(.50, .78, fbm3(q*vec2(1.1, 1.5) + 57.))*.8);
    c = mix(c, cur, up*.92);
  }
  vec4 cl = clouds(p, H, sp); cl.a *= 1. - up*.35;
  c = mix(c, cl.rgb, cl.a);
  if (h > .34) c = mix(c, write(c), smoothstep(.34, .60, h));
  starMask = (1. - cl.a)*(1. - mdisc*uMoonVis)*smoothstep(H + .02, H + .15, p.y);
  return c;
}

/* hills and the far bank */
float farTop(float x, float H){ return H + .035 + ridge(x*2.1 + 1.3)*.11; }
float midTop(float x, float H){ return H + .004 + ridge(x*3.3 + 8.2)*.055 + smoothstep(.55,.85,n1(x*46.))*.011 + smoothstep(.6,.9,n1(x*23.+4.))*.016; }
vec3 landLight(vec3 base){ return base*(uAmb*1.05 + .03)*(1. + .75*uNight); }
vec3 farScene(vec2 p, float H, out float starMask){
  // Hills are opaque: evaluate the frontmost surface before the cloud field.
  // This is the same compositing order, without shading pixels it overwrites.
  float mx = (uMouse.x - .5)*.012;
  float mt = midTop(p.x + mx*.6, H);
  if (p.y < mt) {
    float k = clamp((mt - p.y)/.06, 0., 1.);
    vec3 hc = landLight(mix(vec3(.17,.27,.17), vec3(.12,.2,.12), k));
    hc = mix(hc, uHor*.7, .26);
    hc *= 1. - .25*uWet;
    hc = mix(hc, uFogCol, uFog*.7);
    hc = mix(hc, landLight(vec3(.85,.88,.92)), uSnow*.45*(1.-k));
    starMask = 0.; return hc;
  }
  float ft = farTop(p.x + mx*.3, H);
  if (p.y < ft) {
    float k = clamp((ft - p.y)/.1, 0., 1.);
    vec3 hc = landLight(mix(vec3(.30,.42,.46), vec3(.22,.32,.3), k));
    hc = mix(hc, uHor*.9 + uSunCol*uSunGlow*.08, .52);
    hc = mix(hc, uFogCol, uFog*.85);
    starMask = 0.; return hc;
  }
  return sky(p, H, starMask);
}

/* trees: rain tree (Samanea) and gulmohar */
vec4 leafVor(vec2 x){
  vec2 ip = floor(x), fp = fract(x); float md = 8.; vec2 mr = vec2(0.), mi = vec2(0.);
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(h21(ip + g), h21(ip + g + 19.7));
    vec2 r = g + o - fp; float dd = dot(r, r);
    if (dd < md){ md = dd; mr = r; mi = ip + g; }
  }
  return vec4(sqrt(md), h21(mi + 3.3), mr);
}
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h) - mix(ra,rb,h); }
float sdEll(vec2 p, vec2 c, vec2 r){ vec2 q=(p-c)/r; return (length(q)-1.)*min(r.x,r.y); }
// returns (trunk sdf, canopy sdf)
vec2 rainTree(vec2 q, float sw){
  q.x -= sw*max(q.y-.25,0.)*max(q.y-.25,0.)*.25;
  float t = sdSeg(q, vec2(0,0), vec2(-.02,.33), .05, .032);
  t = min(t, sdSeg(q, vec2(-.02,.30), vec2(-.40,.56), .03, .012));
  t = min(t, sdSeg(q, vec2(-.02,.30), vec2(.36,.58), .028, .012));
  t = min(t, sdSeg(q, vec2(-.01,.32), vec2(.05,.63), .022, .01));
  float c = sdEll(q, vec2(0.,.66), vec2(.88,.19));
  c = min(c, sdEll(q, vec2(-.46,.61), vec2(.42,.16)));
  c = min(c, sdEll(q, vec2(.47,.63), vec2(.44,.16)));
  c = min(c, sdEll(q, vec2(-.05,.76), vec2(.56,.15)));
  c += (fbm3(q*8. + 3.) - .5)*.11 + (vn(q*26.) - .5)*.035;
  return vec2(t, c);
}
vec2 gulmohar(vec2 q, float sw){
  q.x -= sw*max(q.y-.2,0.)*max(q.y-.2,0.)*.3;
  float t = sdSeg(q, vec2(0,0), vec2(.03,.28), .045, .03);
  t = min(t, sdSeg(q, vec2(.03,.26), vec2(-.42,.47), .026, .01));
  t = min(t, sdSeg(q, vec2(.03,.26), vec2(.45,.5), .026, .01));
  t = min(t, sdSeg(q, vec2(.03,.27), vec2(.1,.52), .02, .01));
  float c = sdEll(q, vec2(0.,.55), vec2(.82,.13));
  c = min(c, sdEll(q, vec2(-.45,.5), vec2(.38,.12)));
  c = min(c, sdEll(q, vec2(.5,.52), vec2(.4,.12)));
  c = min(c, sdEll(q, vec2(.05,.63), vec2(.5,.11)));
  c += (fbm3(q*9. + 11.) - .5)*.1 + (vn(q*30.) - .5)*.03;
  return vec2(t, c);
}
// composite a tree; kind 0 rain tree, 1 gulmohar
vec3 drawTree(vec3 col, vec2 p, vec2 base, float sc, float kind, float fogK, inout float solid){
  vec2 q = (p - base)/sc;
  if (q.x < -1.1 || q.x > 1.1 || q.y < -.05 || q.y > 1.) return col;
  float sw = (sin(uTime*.9 + base.x*3.)*.5 + .5*sin(uTime*1.7 + base.x))*(.15 + .85*uWind)*.18 + uWindX*uWind*.12;
  vec2 d = kind < .5 ? rainTree(q, sw) : gulmohar(q, sw);
  // leaf clusters: a cellular field gives each clump its own dome, a serrated silhouette and dark gaps
  float lf = 24.*clamp(sc/.3, .5, 1.1);
  vec4 lv = leafVor(q*vec2(lf*.8, lf*1.5) + kind*7.3);
  d.y += (lv.x - .38)*.026;
  float aa = 1.1/(uRes.y*sc);
  float mt = smoothstep(aa, -aa, d.x), mc = smoothstep(aa, -aa, d.y);
  if (mt + mc <= 0.) return col;
  vec3 trunk = landLight(vec3(.13,.09,.07));
  float top = clamp((q.y - .5)/.3, 0., 1.);
  float sunSide = clamp(.5 + .5*sign(uSun.x)*q.x, 0., 1.)*uSunGlow;
  vec3 leaf = kind < .5 ? vec3(.12,.21,.10) : vec3(.13,.22,.09);
  leaf = landLight(leaf*(.75 + .6*top + .35*sunSide) + vec3(.02,.03,0.)*fbm3(q*14.));
  {
    vec2 sd2 = normalize(vec2(sign(uSun.x + 1e-3)*.75, .66));
    float dome = 1. - smoothstep(0., .62, lv.x);
    float lit = dot(-lv.zw/max(length(lv.zw), 1e-3), sd2)*smoothstep(.0, .3, lv.x);
    float gap = smoothstep(.44, .66, lv.x);
    leaf *= (.8 + .22*dome + .24*lit*(.35 + .65*uSunGlow))*(1. - .3*gap)*(.88 + .24*lv.y);
    leaf += uSunCol*uSunGlow*.05*max(lit, 0.)*dome*top;
  }
  if (kind > .5) {
    float fl = smoothstep(.5, .72, fbm3(q*16. + 2.))*smoothstep(-.02, -.06, d.y + .0);
    vec3 flame = landLight(vec3(.92,.30,.14))*(1. + .35*top);
    leaf = mix(leaf, flame, fl*.9*(1. - uSnow*.6));
  }
  leaf = mix(leaf, landLight(vec3(.9,.92,.95)), uSnow*.5*top);
  leaf *= 1. - .2*uWet;
  vec3 tc = mix(trunk, leaf, mc);
  tc = mix(tc, uFogCol, uFog*fogK);
  float m = max(mt, mc);
  solid = max(solid, m);
  return mix(col, tc, m);
}

`;
const REF_FAR = REF + glsl`
void main(){
  asp = uAsp;
  vec2 p = uRect.xy + gl_FragCoord.xy/uRes*uRect.zw;
  float star; float solid = 0.;
  vec3 col = farScene(vec2(p.x, max(p.y, .0005)), 0., star);
  col = drawTree(col, p, vec2(.06*asp, -.002), .07, 0., .7, solid);
  o = vec4(col, 1.);
}`;
const REF_BANK = REF + glsl`
void main(){
  asp = uAsp;
  vec2 p = uRect.xy + gl_FragCoord.xy/uRes*uRect.zw;
  float bt = bankTop(p.x), solid = 0.;
  vec3 col = landLight(vec3(.13,.21,.09));
  if (p.y < bt) {
    float k = clamp((bt - p.y)/.14, 0., 1.);
    col = landLight(mix(vec3(.27,.38,.13), vec3(.10,.17,.08), k));
    col += landLight(vec3(.10,.07,.0))*smoothstep(.45, .8, fbm3(p*vec2(7., 26.)));
    col += uSunCol*uSunGlow*.07*(1. - k);
    col *= 1. - .28*uWet;
    col = mix(col, landLight(vec3(.86,.89,.93)), uSnow*.55*(1. - k*.6));
    col = mix(col, uFogCol, uFog*.4);
    solid = 1.;
  }
  float small = clamp(asp/1.15, .62, 1.);
  float x1 = -.37*asp, x2 = .365*asp;
  col = drawTree(col, p, vec2(x1, bankTop(x1) - .012), .27*small, 0., .35, solid);
  col = drawTree(col, p, vec2(x2, bankTop(x2) - .016), .37*small, 1., .25, solid);
  o = vec4(col, solid);
}`;
const REF_MEADOW = REF + glsl`
void main(){
  vec2 p = uRect.xy + gl_FragCoord.xy/uRes*uRect.zw;
  float gt = grassTop(p.x), k = clamp((gt - p.y)/.16, 0., 1.);
  vec3 col = landLight(mix(vec3(.30,.42,.13), vec3(.09,.16,.06), k));
  col *= .82 + .4*fbm3(p*vec2(9., 5.));
  col += uSunCol*uSunGlow*.06*(1. - k);
  col *= 1. - .25*uWet;
  col = mix(col, landLight(vec3(.9,.92,.95)), uSnow*.6);
  o = vec4(col, p.y < gt ? 1. : 0.);
}`;

/* ---------- one brush stroke ---------- */
const STROKE_VS = COMMON + glsl`
layout(location=0) in vec4 aI;            // position in the layer, random, size class + random
uniform sampler2D uRef;
uniform vec4 uRect;
uniform vec2 uHead;                       // stroke counter: previous frame, this frame
uniform float uFirst, uDur, uScale, uLoop, uLine;
uniform int uKind;                        // 0 sky, 1 bank and trees, 2 meadow, 3 lettering
uniform vec3 uInkA, uInkB;
out vec2 vQ; out vec2 vUV;
flat out vec3 vC, vTip; flat out vec4 vR; flat out vec2 vP; flat out vec2 vL;
const vec2 SKY[3]  = vec2[3](vec2(.066,.0125), vec2(.030,.0060), vec2(.0135,.0027));
const vec2 BANK[3] = vec2[3](vec2(.030,.0095), vec2(.0150,.0052), vec2(.0078,.0030));
const vec2 TEXTSZ[3] = vec2[3](vec2(.120,.044), vec2(.080,.026), vec2(.046,.013));
void main(){
  gl_Position = vec4(2., 2., 2., 1.);
  float id = float(gl_InstanceID) + uFirst;
  vP = (vec2(uHead.x, uHead.y) - id)/uDur;
  if (vP.y <= 0. || vP.x >= 1.) return;
  float sc = aI.w*4., r1 = aI.z, r2 = fract(sc); int cls = int(sc);
  vec2 uv = aI.xy, p = uRect.xy + uv*uRect.zw;
  vec2 e = 1.6/vec2(textureSize(uRef, 0));
  vec4 c = textureLod(uRef, uv, 0.);
  vec4 cl = textureLod(uRef, uv - vec2(e.x,0.), 0.), cr = textureLod(uRef, uv + vec2(e.x,0.), 0.);
  vec4 cd = textureLod(uRef, uv - vec2(0.,e.y), 0.), cu = textureLod(uRef, uv + vec2(0.,e.y), 0.);
  vec2 sz, g; vec3 col = c.rgb; float ang, bend = (r1 - .5)*.5, edge;
  if (uKind == 3) g = vec2(cr.r - cl.r, cu.r - cd.r);
  else g = vec2(lum(cr.rgb*cr.a) - lum(cl.rgb*cl.a), lum(cu.rgb*cu.a) - lum(cd.rgb*cd.a));
  float m = length(g); edge = smoothstep(.02, .11, m);
  vec2 tang = m > 1e-4 ? vec2(-g.y, g.x)/m : vec2(1., 0.);
  vec2 dir;
  float jit = .16;
  vTip = vec3(1.);
  if (uKind == 0) {
    if (cls == 2 && m < .035) return;
    if (uLoop > .5 && cls == 1 && m > .11) return;
    sz = SKY[cls];
    ang = (vn(p*vec2(2.1, 4.2) + 3.) - .5)*2.0 + (r2 - .5)*.35;
    float up = smoothstep(.42, .72, p.y);
    ang += up*(vn(p*vec2(1.5, 2.3) + 9.) - .5)*3.4; sz *= 1. + up*vec2(.55, .75);
    dir = vec2(cos(ang), sin(ang));
    // paint turns around the sun and the moon
    vec2 a = p - sunP(0., uAsp), b = p - moonP(0., uAsp);
    float wa = exp(-length(a)*4.2)*uSunGlow, wb = exp(-length(b)*6.5)*uMoonVis*uNight;
    vec2 ta = vec2(-a.y, a.x)/max(length(a), 1e-3), tb = vec2(-b.y, b.x)/max(length(b), 1e-3);
    if (dot(ta, dir) < 0.) ta = -ta; if (dot(tb, dir) < 0.) tb = -tb;
    dir = normalize(mix(mix(dir, ta, min(wa*1.5, 1.)), tb, min(wb*1.6, 1.)) + 1e-4);
    if (dot(tang, dir) < 0.) tang = -tang;
    dir = normalize(mix(dir, tang, edge*.85) + 1e-4);
    if (p.y < .16) { dir = normalize(vec2(dir.x < 0. ? -1. : 1., dir.y*.45)); if (cls == 0) sz *= vec2(.62, .72); else jit = .10; }
    // broken colour: neighbours lean warm and cool
    col += (r2 - .5)*vec3(.075, .012, -.06)*(.25 + lum(col));
  } else if (uKind == 1) {
    if (c.a < .5) return;
    sz = BANK[cls];
    bool ground = p.y < bankTop(p.x) - .004;
    if (ground) { ang = (r2 - .5)*.7 + (vn(p*7.) - .5)*.8; if (cls == 2 && r2 > .4) { ang = 1.57 + (r1 - .5)*.8; } }
    else { ang = r1*6.283; bend *= 2.; sz *= vec2(.8, 1.15); jit = .34; }
    dir = vec2(cos(ang), sin(ang));
    if (!ground && cls < 2) dir = normalize(mix(dir, tang, edge*.4) + 1e-4);
    col += (r2 - .5)*vec3(.06, .03, -.04)*(.2 + lum(col));
  } else if (uKind == 2) {
    float gt = grassTop(p.x);
    if (cls < 2) {
      if (p.y > gt) return;
      sz = cls == 0 ? vec2(.040, .013) : vec2(.020, .0065);
      ang = 1.3 + (r2 - .5)*1.1; dir = vec2(cos(ang), sin(ang));
    } else {
      float near = clamp((gt - p.y)/.17, 0., 1.);
      if (p.y > gt + .004) return;
      if (cls == 2) {
        float len = (.017 + .032*r2*r2)*(.75 + .9*near);
        sz = vec2(len, .00125 + .0011*near); bend = (r1 - .5)*3.4;
        ang = 1.5708 + (r1 - .5)*.75 - uWindX*uWind*.35; dir = vec2(cos(ang), sin(ang));
        p += dir*len*.85; jit = .5;
        vTip = mix(vec3(1.45,1.38,1.1), vec3(1.9,1.65,1.), r2);
      } else {
        // wild flowers, few and small
        float s = (.0026 + .0030*r2)*(.8 + .7*near);
        sz = vec2(s*1.25, s); ang = r1*6.28; dir = vec2(cos(ang), sin(ang)); p.y += .012 + .05*r2;
        vec3 f = r1 < .5 ? vec3(.93,.29,.13) : r1 < .8 ? vec3(.98,.76,.26) : vec3(.96,.93,.88);
        col = f*(uAmb*1.05 + .05)*(1. + .75*uNight)*(1. - uSnow*.4); jit = .12;
      }
    }
    col += (r2 - .5)*vec3(.05, .03, -.02)*(.2 + lum(col));
  } else {
    if (c.r < .5 || (cls == 2 && m < .10)) return;
    sz = TEXTSZ[cls]*uLine*(.85 + .3*r2);
    ang = .55 + (vn(p*9.) - .5)*1.3 + (r2 - .5)*.5; dir = vec2(cos(ang), sin(ang));
    if (dot(tang, dir) < 0.) tang = -tang;
    dir = normalize(mix(dir, tang, edge*.9) + 1e-4);
    // two pigments, never quite mixed
    col = mix(uInkA, uInkB, clamp(smoothstep(.34, .72, vn(p/uLine*vec2(1.5, 2.6) + 5.))*.85 + (r2 - .5)*.5, 0., 1.)); jit = .2;
    col += (r1 - .5)*vec3(.10, .05, .13)*(.45 + lum(col));
  }
  sz *= vec2(.8 + .4*r1, .82 + .36*r2);
  if (r2 > .5) dir = uKind == 2 ? dir : -dir;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 cn = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.;
  float room = 1. + abs(bend);
  vQ = vec2(cn.x, cn.y*room);
  vec2 wp = p + dir*cn.x*sz.x + nrm*vQ.y*sz.y;
  vUV = (wp - uRect.xy)/uRect.zw;
  gl_Position = vec4(vUV*2. - 1., 0., 1.);
  vC = max(col*(1. + (r1 - .5)*jit), 0.);
  vR = vec4(r1, r2, max(1.5, sz.y*uScale/1.5), bend);
  vec2 ld = uSunGlow > .1 ? normalize(sunP(0., uAsp) - p + vec2(1e-3, .25)) : normalize(vec2(-.5, .85));
  vL = vec2(dot(ld, dir), dot(ld, nrm));
}`;
const STROKE_FS = glsl`#version 300 es
precision highp float;
in vec2 vQ; in vec2 vUV;
flat in vec3 vC, vTip; flat in vec4 vR; flat in vec2 vP; flat in vec2 vL;
uniform sampler2D uRef; uniform float uMask;
out vec4 o;
` + NOISE + glsl`
void main(){
  float s = vQ.x*.5 + .5;
  if (s > vP.y || s <= vP.x) discard;                  // only the part the brush travels in this frame
  float u = vQ.x, v = vQ.y - vR.w*(u*u - .33);
  float w = sqrt(max(1. - u*u*u*u, 0.))*(1. - .22*s);
  float ed = abs(v)/max(w, .04);
  if (ed >= 1.) discard;
  float b  = vn(vec2(v*vR.z + vR.x*61., s*1.7 + vR.y*23.));
  float b2 = vn(vec2(v*vR.z + vR.x*61. + .45, s*1.7 + vR.y*23.));
  float dry = smoothstep(.5, 1., s)*smoothstep(.62, .25, b);
  float a = smoothstep(1., .7, ed)*(1. - dry*.9);
  // thick paint: bristle grooves and the shoulder of the stroke catch the light
  float relief = (b - b2)*1.5*vL.y + sign(v)*ed*ed*ed*vL.y*.34 + smoothstep(.72, .95, s)*vL.x*.22;
  vec3 c = vC*(.93 + .14*b)*(1. + clamp(relief, -.5, .7)*.42)*mix(vec3(1.), vTip, s*s);
  if (uMask > .5) a *= smoothstep(.30, .62, texture(uRef, vUV).r + (b - .5)*.22);
  o = vec4(clamp(c, 0., 1.)*a, a);
}`;
/* strokes the visitor paints */
const DAB_VS = glsl`#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;          // position, direction
layout(location=1) in vec4 aCol;          // colour, random
layout(location=2) in vec2 aSize;
uniform vec4 uRect; uniform float uScale;
out vec2 vQ; out vec2 vUV;
flat out vec3 vC, vTip; flat out vec4 vR; flat out vec2 vP; flat out vec2 vL;
void main(){
  vec2 cn = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1., d = aPos.zw, n = vec2(-d.y, d.x);
  vQ = cn; vUV = (aPos.xy + d*cn.x*aSize.x + n*cn.y*aSize.y - uRect.xy)/uRect.zw;
  gl_Position = vec4(vUV*2. - 1., 0., 1.);
  vC = aCol.rgb; vTip = vec3(1.); vP = vec2(-1., 2.); vL = vec2(-.4, .8);
  vR = vec4(aCol.a, fract(aCol.a*7.3), max(1.5, aSize.y*uScale/1.5), 0.);
}`;
/* first ground: the same gradient as the CSS fallback */
const GROUND = COMMON + glsl`
out vec4 o; uniform vec4 uRect;
void main(){ float h = uRect.y + gl_FragCoord.y/uRes.y*uRect.w; o = vec4(mix(uHor, uZen, pow(clamp(h/.62, 0., 1.), .7)), 1.); }`;

/* wet paint: a coarse field of offsets that the pointer pushes and that relaxes */
const WET = glsl`#version 300 es
precision highp float;
uniform vec2 uDst, uAt, uVel; uniform float uAspW, uR; out vec4 o;
void main(){ vec2 d = (gl_FragCoord.xy/uDst - uAt)*vec2(uAspW, 1.); o = vec4(uVel*exp(-dot(d, d)/uR), 0., 1.); }`;

const WASH = glsl`#version 300 es
precision highp float;
uniform sampler2D uRef; uniform vec2 uDst; uniform float uA; out vec4 o;
void main(){ o = vec4(textureLod(uRef, gl_FragCoord.xy/uDst, 0.).rgb*uA, uA); }`;

const FLAT = glsl`#version 300 es
precision highp float;
uniform vec3 uC; out vec4 o;
void main(){ o = vec4(uC, 1.); }`;

/* ---------- the composite: the only pass that runs on every frame ---------- */
const COMPOSE = COMMON + glsl`
out vec4 o;
uniform sampler2D uFar, uBank, uMead, uName, uWetT;
uniform vec4 uFarR, uBankR, uMeadR, uNameR;
uniform float uGround, uTouch, uNameOn; uniform vec3 uCam, uHold, uBankT, uMeadT;
vec4 lay(sampler2D t, vec4 r, vec2 p){ return texture(t, clamp((p - r.xy)/r.zw, .0015, .9985)); }
vec4 letters(vec2 p){ vec2 u = (p - uNameR.xy)/uNameR.zw; if (uNameOn < .5 || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec4(0.); return texture(uName, u); }
void main(){
  vec2 uv = gl_FragCoord.xy/uRes, p = (gl_FragCoord.xy - .5*uRes)/uRes.y, ptr = (uMouse - .5)*vec2(uAsp, 1.);
  float H = uCam.x;
  // the sky, the name, the grass and the water are wet paint. The trees and the hills are dry.
  vec2 d = texture(uWetT, uv).xy; d *= min(1., .07/max(length(d), 1e-4));
  float my = p.y - uCam.y, by = p.y - uCam.z;
  float gust = sin(uTime*.9 + p.x*3.1) + .5*sin(uTime*1.7 + p.x*7.3);
  float hm = max(my + .47, 0.);
  vec4 me = lay(uMead, uMeadR, vec2(p.x - gust*(.10 + .30*uWind)*hm*hm - d.x*min(.35 + hm*9., 1.35), my - d.y*.55)); me.rgb *= uMeadT;
  vec3 col = vec3(0.);
  if (me.a < .995) {
    // only the ground of the bank moves: the weight is zero where the trunks stand
    float bt = bankTop(p.x), gw = smoothstep(.004, .06, bt - by);
    vec2 bp = vec2(p.x - d.x*gw, by - d.y*.6*gw); if (gw > 0.) bp.y = min(bp.y, max(by, bankTop(bp.x) - .012));
    vec4 ba = lay(uBank, uBankR, bp); ba.rgb *= uBankT;
    if (ba.a < .995) {
      float line = H + (vn(vec2(p.x*30., 2.)) - .5)*.004;
      float h = p.y - line; vec2 at; float shade = 1.;
      vec2 sp = sunP(H, uAsp), mp = moonP(H, uAsp);
      if (h >= 0.) {
        float open = smoothstep(.145, .25, h);          // above the hills
        at = vec2(p.x, h) + (vec2(.0022*sin(p.y*21. + uTime*.33), .0018*sin(p.x*17. - uTime*.27)) - d)*open;
        col = lay(uFar, uFarR, at).rgb;
        // the sun in the visitor's hand
        if (uHold.z > .01) { float hr = length(p - uHold.xy); col = mix(col, uSunCol*1.2 + .1, smoothstep(.038, .031, hr)*uHold.z); col += uSunCol*exp(-hr*9.)*.45*uHold.z; }
        vec4 le = letters(p - d); col = col*(1. - le.a) + le.rgb;
        if (uNight > .01) {
          float clear = smoothstep(.02, .16, h)*smoothstep(.36, .16, lum(col))*(1. - le.a)*uNight;
          if (clear > .01) for (int l = 0; l < 2; l++) {
            vec2 g = (p - vec2(0., H))*(l == 0 ? 46. : 96.) + float(l)*13.7, ci = floor(g), cf = fract(g) - .5;
            float hs = h21(ci);
            if (hs > (l == 0 ? .955 : .93)) {
              float r = length(cf - (vec2(h21(ci + 1.), h21(ci + 2.)) - .5)*.6);
              float tw = .6 + .4*sin(uTime*(1. + hs*2.5) + hs*60.);
              col += vec3(1.,.94,.78)*mix(1., .5, smoothstep(-.35, -.8, H))*(smoothstep(l == 0 ? .13 : .11, .0, r) + .25*exp(-r*r*30.)*(l == 0 ? 1. : 0.))*tw*clear*(l == 0 ? 1. : .6);
            }
          }
        }
      } else {
        float dp = -h;
        float rip = sin(dp*330./(1. + dp*7.) + uTime*1.2 + vn(vec2(p.x*8., dp*55.))*5.);
        float amp = (.0016 + .005*uWind)*(.35 + dp*9.);
        at = vec2(p.x + rip*amp, dp*1.5 + .002 + rip*amp*.4) - vec2(d.x, -d.y)*.6*smoothstep(.0, .05, dp);
        col = lay(uFar, uFarR, at).rgb;
        // the name leaves only a broken shimmer on the water
        if (uNameOn > .5) {
          vec4 le = vec4(0.); float bx = (vn(vec2(p.x*26., dp*120. - uTime*.35)) - .5)*.05;
          for (int i = 0; i < 6; i++) { float f = float(i); le += letters(vec2(p.x + bx + rip*amp*(1. + f*.7) + (f - 2.5)*.004, line + dp*1.05 + .02 + f*.021)); }
          le *= smoothstep(.34, .72, vn(vec2(p.x*7., dp*150. + uTime*.5)))*exp(-dp*8.)*.048; col = col*(1. - le.a) + le.rgb;
        }
        float deep = clamp(dp/.2, 0., 1.);
        col = mix(col*vec3(.86,.91,.94), vec3(.05,.10,.12)*(uAmb*1.05 + .03), .16 + .34*deep);
        float gl1 = vn(vec2(p.x*64. + 9.*vn(vec2(p.y*40., 3.)), p.y*390. + uTime*1.2))*(.55 + .6*vn(vec2(p.x*11. - uTime*.25, p.y*70.))); gl1 *= gl1; gl1 *= gl1*gl1;
        col += uSunCol*gl1*exp(-abs(p.x - sp.x)*6.)*uSunVis*(1. - uCloud*.7)*1.7;
        col += vec3(.86,.86,.88)*gl1*exp(-abs(p.x - mp.x)*8.)*uMoonVis*uNight*1.1;
        if (uRain > .02) {
          // Each drop falls at its own place and time, so the rings never line up.
          for (int l = 0; l < 2; l++) {
            float k = float(l), ry = p.y*(58. + k*31.) + k*.4; vec2 rq = vec2(p.x*(17. + k*12.) + h21(vec2(floor(ry), 9. + k))*5., ry), ci = floor(rq), cf = fract(rq) - .5;
            float t = uTime*(.7 + .3*k) + h21(ci + k*5.)*9., n = floor(t), ph = fract(t); vec2 id = ci + n*3.7 + k*11.;
            float d = length((cf - (vec2(h21(id + 3.), h21(id + 7.)) - .5)*vec2(.5, .2))*vec2(1., .6))*2.;
            float ring = smoothstep(.07, 0., abs(d - ph*mix(.22, .5, h21(id + 13.))))*(1. - ph)*step(h21(id), uRain*.55);
            col += (uHor*.34 + .08)*ring;
          }
        }
        col = mix(col, uFogCol, uFog*.5);
      }
      col = mix(col, uFogCol, uFog*.5*exp(-abs(p.y - H)*7.));
    }
    col = col*(1. - ba.a) + ba.rgb;
  }
  col = col*(1. - me.a) + me.rgb;
  // the pointer is a small lamp: strong at night, faint by day
  vec2 lp = p - ptr; float lamp = exp(-dot(lp, lp)*34.)*uTouch;
  col += (col*1.5 + .012)*vec3(1.,.80,.50)*lamp*(.05 + .85*uNight);
  if (uRain > .01) {
    float ra = uWindX*(.08 + .35*uWind); vec2 rq = mat2(cos(ra), -sin(ra), sin(ra), cos(ra))*p; float acc = 0.;
    for (int l = 0; l < 3; l++) {
      float k = 1. + float(l)*.75; vec2 g = rq*vec2(42.*k, 2.2*k); g.y += uTime*(6. + k*2.); vec2 ci = floor(g), cf = fract(g);
      float len = .3 + .5*uRain;
      acc += smoothstep(.10, 0., abs(cf.x - .2 - .6*h21(ci + 5.)))*smoothstep(0., len*.4, cf.y)*smoothstep(len, len*.5, cf.y)*step(h21(ci + float(l)*17.), .2 + uRain*.5)*(1. - float(l)*.25);
    }
    col = mix(col, vec3(.80,.85,.93)*(.4 + .6*uDay), min(acc*.30*min(1., uRain*1.6), .5));
  }
  if (uSnow > .01) for (int l = 0; l < 3; l++) {
    float k = 1. + float(l)*.8; vec2 g = p*9.*k; g.y += uTime*(.6/k + .2)*1.3; g.x += sin(uTime*.7 + g.y*.8)*.35 + uTime*uWindX*uWind*.4;
    vec2 ci = floor(g), cf = fract(g) - .5;
    float r = length(cf - (vec2(h21(ci + 1.), h21(ci + 2.)) - .5)*.6);
    col = mix(col, vec3(.95,.96,1.)*(.45 + .55*uDay), smoothstep(.09/k + .02, .0, r)*step(h21(ci + float(l)*3.3), uSnow*.8)*.9);
  }
  col += vec3(.75,.8,1.)*uFlash*(.16 + .3*smoothstep(H, H + .4, p.y));
  col *= mix(uGround, 1., smoothstep(-.52, -.06, p.y));
  col *= 1. - .16*dot(uv - .5, uv - .5);
  col += (h21(gl_FragCoord.xy) - .5)*.014;             // hides banding in the night sky
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

/* ---------- lettering in the open sky: it lies on the picture and smears with it ---------- */
const WORD_VS = glsl`#version 300 es
precision highp float;
uniform vec4 uRect; uniform float uAspW; out vec2 vP;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vP = uRect.xy - .075 + c*(uRect.zw + .15); gl_Position = vec4(vP/vec2(uAspW, 1.)*2., 0., 1.); }`;
const WORD_FS = glsl`#version 300 es
precision highp float;
in vec2 vP; out vec4 o; uniform sampler2D uTex, uWetT; uniform vec4 uRect; uniform vec2 uPtr; uniform float uAspW, uLamp;
void main(){
  vec2 d = texture(uWetT, vP/vec2(uAspW, 1.) + .5).xy; d *= min(1., .07/max(length(d), 1e-4));
  vec2 u = (vP - d - uRect.xy)/uRect.zw; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) discard;
  o = texture(uTex, u); vec2 q = vP - uPtr; o.rgb *= 1. + exp(-dot(q, q)*34.)*uLamp;
}`;

/* ---------- what the pointer stirs up from the grass: petals by day, fireflies by night ---------- */
const MOTE_VS = glsl`#version 300 es
precision highp float;
layout(location=0) in vec4 aM; layout(location=1) in vec4 aC; uniform float uAspW; out vec2 vQ; flat out vec4 vC;
void main(){ vec2 c = (vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.); vQ = c; vC = aC; float a = aM.w; vec2 q = c*aM.z;
  gl_Position = vec4((aM.xy + vec2(q.x*cos(a) - q.y*sin(a), q.x*sin(a) + q.y*cos(a)))/vec2(uAspW, 1.)*2., 0., 1.); }`;
const MOTE_FS = glsl`#version 300 es
precision highp float;
in vec2 vQ; flat in vec4 vC; uniform float uGlow; out vec4 o;
void main(){
  float r = length(vQ), petal = smoothstep(1., .82, length(vec2(vQ.x, vQ.y*(1.9 + .7*vQ.x))));
  float fly = exp(-r*r*70.)*1.3 + exp(-r*r*9.)*.34*smoothstep(1., .5, r);
  vec3 c = vC.rgb*(.84 + .3*vQ.x); float a = petal*vC.a;
  o = mix(vec4(c*a, a), vec4(vec3(1., .86, .42)*fly*vC.a, 0.), uGlow);
}`;

/* ---------- runtime ---------- */
// y0 and height of each layer in viewport heights, measured from the line that the layer moves with
const LAYERS = [
  { key: "far", kind: 0, y0: -0.02, h: 1.56, secs: 2.6 },
  { key: "bank", kind: 1, y0: -0.42, h: 0.72, secs: 2.2 },
  { key: "mead", kind: 2, y0: -0.72, h: 0.54, secs: 1.9 },
];
const SIDE = 0.05, REF_PX = 420;
const KEYS = ["zen", "hor", "sun", "amb", "fogc", "sunX", "sunY", "moonX", "moonY", "sunVis", "sunGlow", "moonVis", "moonPhase", "night", "day", "cloud", "rain", "wet", "fog", "storm", "snow", "wind", "windX", "ink"];
const copy = (s) => Object.fromEntries(KEYS.map((k) => [k, Array.isArray(s[k]) ? s[k].slice() : s[k]]));

export function createPainter(canvas, { still = false, small = false, onPainted = () => {}, onLost = () => {} } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  let P = null, layers = [], wet = null, vao = null, dabVao = null, dabBuf = null, moteVao = null, moteBuf = null;
  let W = 0, H = 0, asp = 1, cssW = 0, cssH = 0, quality = 1, lost = false, running = false, raf = 0;
  let last = 0, clock = 0, busyUntil = 0, slow = 0, seen = 0, refAt = 0, painted = false, dirty = true, frames = 0;
  let live = null, goal = null, flash = 0, flashAt = 4, rise = 0, riseGoal = 0, ground = 0.36, groundGoal = 0.36, scrollPx = 0;
  const words = new Map();                           // painted lettering, by key
  const motes = []; let stir = 0;
  const hold = { x: 0, y: 0, a: 0, goal: 0 };
  let times = {};
  const ptr = { x: 0.5, y: 0.5, on: 0, goal: 0, vx: 0, vy: 0 }, mouse = [0.5, 0.5], dabs = [];

  /* Programs link in the driver's threads. Nothing asks for their status before they are ready,
     so the page stays responsive during compilation. */
  const par = gl.getExtension("KHR_parallel_shader_compile");
  gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  function link(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); return p;
  }
  const SRC = { far: [VS_FULL, REF_FAR], bank: [VS_FULL, REF_BANK], mead: [VS_FULL, REF_MEADOW], ground: [VS_FULL, GROUND], stroke: [STROKE_VS, STROKE_FS], dab: [DAB_VS, STROKE_FS], wet: [VS_FULL, WET], flat: [VS_FULL, FLAT], wash: [VS_FULL, WASH], word: [WORD_VS, WORD_FS], mote: [MOTE_VS, MOTE_FS], compose: [VS_FULL, COMPOSE] };
  function build() {
    const raw = Object.fromEntries(Object.entries(SRC).map(([k, s]) => [k, link(...s)]));
    return new Promise((res, rej) => {
      const check = () => {
        if (lost) return rej(new Error("context lost"));
        if (par && !Object.values(raw).every((p) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) return setTimeout(check, 30);
        const out = {};
        for (const k in raw) {
          const p = raw[k];
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return rej(new Error(k + ": " + (gl.getProgramInfoLog(p) || "") + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("")));
          const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
          out[k] = { p, u };
        }
        res(out);
      };
      setTimeout(check, 0);
    });
  }
  function use(k, vals) { const pr = P[k]; gl.useProgram(pr.p); for (const n in vals) set(pr, n, vals[n]); return pr; }
  function set(pr, n, v) {
    const e = pr.u[n]; if (!e) return; const [l, t] = e;
    if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v);
    else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else gl.uniform1i(l, v);
  }
  const world = (s) => ({ uZen: s.zen, uHor: s.hor, uSunCol: s.sun, uAmb: s.amb, uFogCol: s.fogc, uSun: [s.sunX, s.sunY], uMoon: [s.moonX, s.moonY], uSunVis: s.sunVis, uSunGlow: s.sunGlow, uMoonVis: s.moonVis, uMoonPhase: s.moonPhase,
    uNight: s.night, uDay: s.day, uCloud: s.cloud, uRain: s.rain, uWet: s.wet, uFog: s.fog, uStorm: s.storm, uSnow: s.snow, uWind: s.wind, uWindX: s.windX, uInk: s.ink, uAsp: asp, uFlash: flash, uTime: clock });
  function tex(w, h, form) {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, form === "half" ? gl.RGBA16F : form === "mask" ? gl.R8 : gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 0); if (ok) gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h, ok, bytes: w * h * (form === "half" ? 8 : form === "mask" ? 1 : 4) };
  }
  const drop = (T) => { if (T) { gl.deleteTexture(T.t); gl.deleteFramebuffer(T.f); } };
  const onto = (T) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : W, T ? T.h : H); };
  const bind = (unit, T) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T.t); };
  const quad = () => { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  /* ---------- where the strokes go, and in which order ---------- */
  function bag(max) { return { a: new Uint16Array(max * 4), k: new Float32Array(max), n: 0 }; }
  function put(b, x, y, r, cls, r2, key) {
    if (b.n >= b.k.length || x < 0 || x > 1 || y < 0 || y > 1) return;
    const i = b.n * 4; b.a[i] = x * 65535; b.a[i + 1] = y * 65535; b.a[i + 2] = r * 65535; b.a[i + 3] = ((cls + r2 * 0.998) / 4) * 65536; b.k[b.n++] = key;
  }
  /* counting sort by paint order, then upload */
  function seal(b) {
    const { a, k, n } = b, N = 4096, at = new Uint32Array(N + 1), out = new Uint16Array(n * 4); let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { if (k[i] < lo) lo = k[i]; if (k[i] > hi) hi = k[i]; }
    const f = (N - 1) / (hi - lo || 1);
    for (let i = 0; i < n; i++) at[((k[i] - lo) * f | 0) + 1]++;
    for (let i = 0; i < N; i++) at[i + 1] += at[i];
    for (let i = 0; i < n; i++) { const j = at[(k[i] - lo) * f | 0]++ * 4, s = i * 4; out[j] = a[s]; out[j + 1] = a[s + 1]; out[j + 2] = a[s + 2]; out[j + 3] = a[s + 3]; }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
    return { buf, n };
  }
  const R = Math.random;
  function scatter(b, cls, w, h, size, cover, key) {
    const n = (w * h * cover) / (size[0] * size[1] * 2.6), nx = Math.max(1, Math.round(Math.sqrt((n * w) / h))), ny = Math.max(1, Math.round(n / nx));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + R()) / nx, y = (j + R()) / ny, r2 = R(); put(b, x, y, R(), cls, r2, key(x, y, r2)); }
  }
  function plan(L, rect) {
    const w = rect[2], h = rect[3], b = bag(110000);
    if (L.kind === 0) {
      const sx = goal.sunX * 0.45 + 0.5, sy = 0.1 + goal.sunY * 0.7;
      const key = (c) => (x, y) => c + R() * 0.5 + Math.min(1, Math.hypot(x - sx, (y - sy) * 0.6)) * 0.62;
      scatter(b, 0, w, h, [0.066, 0.0125], 4.2, key(0)); scatter(b, 1, w, h, [0.03, 0.006], 2.4, key(1)); scatter(b, 2, w, h, [0.0135, 0.0027], 1.5, key(2));
    } else if (L.kind === 1) {
      const key = (c) => (x, y) => c * 0.8 + R() * 0.4 + y * 0.9;
      scatter(b, 0, w, h, [0.03, 0.0095], 2.6, key(0)); scatter(b, 1, w, h, [0.015, 0.0052], 2, key(1)); scatter(b, 2, w, h, [0.0078, 0.003], 1.5, key(2));
    } else {
      const key = (c) => () => c + R() * 0.6, back = (y) => 2 + (1 - y) * 3 + R() * 0.12;
      scatter(b, 0, w, h, [0.04, 0.013], 2.4, key(0)); scatter(b, 1, w, h, [0.02, 0.0065], 2, key(1));
      for (let i = w * (small ? 5200 : 7000); i > 0; i--) { const y = (0.02 + 0.335 * R()) / h; put(b, R(), y, R(), 2, R(), back(y)); }
      for (let i = w * 60; i > 0; i--) { const y = (0.05 + 0.29 * R()) / h; put(b, R(), y, R(), 3, R(), back(y)); }
    }
    return b;
  }
  /* the same small strokes in a random order: they keep the sky alive */
  function again(b) {
    const o = bag(b.n);
    for (let i = 0; i < b.n; i++) if (b.a[i * 4 + 3] >= 16384) { o.a.set(b.a.subarray(i * 4, i * 4 + 4), o.n * 4); o.k[o.n++] = R(); }
    return o;
  }
  function makeLayers() {
    layers.forEach((L) => { drop(L.tex); drop(L.ref); gl.deleteBuffer(L.ink.buf); if (L.loop) gl.deleteBuffer(L.loop.buf); });
    layers = LAYERS.map((d) => {
      const rect = [-asp / 2 - SIDE, d.y0, asp + 2 * SIDE, d.h], px = H * (small ? 0.9 : 1);
      const rows = plan(d, rect), L = { ...d, rect, ink: seal(rows), scale: px };
      if (d.kind === 0 && !still) L.loop = seal(again(rows));
      L.tex = tex(Math.round(rect[2] * px), Math.round(d.h * px)); L.ref = tex(Math.round(rect[2] * REF_PX), Math.round(d.h * REF_PX));
      return L;
    });
    // start from the colours of the CSS sky, so the first frame does not jump
    const f = layers[0]; onto(f.tex); gl.disable(gl.BLEND); use("ground", { ...world(goal), uRes: [f.tex.w, f.tex.h], uRect: f.rect }); quad();
  }
  function reference(L, s) {
    gl.disable(gl.BLEND); onto(L.ref);
    // clouds move at a third of the clock: strokes of different age must still agree
    use(L.key, { ...world(s), uRes: [L.ref.w, L.ref.h], uRect: L.rect, uMouse: [0.5, 0.5], uFlash: 0, uTime: clock * 0.32 + 40 }); quad();
  }
  function begin(L, secs, loop) {
    const n = loop ? L.loop.n : L.ink.n, rate = n / secs;
    L.run = { ink: loop ? L.loop : L.ink, n, rate, dur: Math.max(1, rate * (loop ? 0.7 : 0.38)), head: 0, prev: 0, loop };
  }
  function advance(L, dt, all) {
    const r = L.run; if (!r) return;
    r.prev = r.head; r.head = all ? r.n + r.dur + 1 : r.head + r.rate * dt;
    const a = Math.max(0, Math.floor(r.prev - r.dur)), b = Math.min(r.n, Math.ceil(r.head));
    if (b > a) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); onto(L.tex); bind(0, L.ref);
      const txt = L.kind === 3;
      // a thin wash under the first sky strokes: old paint must not stay in the gaps
      if (!L.kind && !r.loop && r.head < r.n * 0.5) { use("wash", { uRef: 0, uDst: [L.tex.w, L.tex.h], uA: all ? 1 : 1 - Math.exp(-9 * dt * r.rate / r.n) }); quad(); }
      use("stroke", { ...world(goal), uRef: 0, uRect: L.rect, uHead: [r.prev, r.head], uFirst: a, uDur: r.dur, uScale: L.scale, uLoop: r.loop ? 1 : 0, uLine: L.line || 1, uKind: L.kind, uMask: txt ? 1 : 0, uInkA: txt ? L.inkA : [0, 0, 0], uInkB: txt ? L.inkB : [0, 0, 0] });
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, r.ink.buf); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 8, a * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
    }
    if (r.head > r.n + r.dur) L.run = null;
  }
  /* The land keeps old paint at its soft edges. Before new strokes arrive, the old paint
     moves to the new light: first in the composite, then once in the texture. */
  const light = (s) => s.amb.map((v) => (v * 1.05 + 0.03) * (1 + 0.75 * s.night)), ONE3 = [1, 1, 1];
  const tintOf = (L) => (L.dawn ? L.dawn.to.map((v) => Math.pow(v, L.dawn.t)) : ONE3);
  function bake(L) {
    let f = tintOf(L); L.lit = L.lit.map((v, i) => v * f[i]); L.dawn = null;
    gl.enable(gl.BLEND); onto(L.tex);
    for (let i = 0; i < 5 && f.some((v) => v > 1.004); i++) { const p = f.map((v) => Math.min(2, Math.max(1, v))); gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE); use("flat", { uC: p.map((v) => v - 1) }); quad(); f = f.map((v, k) => v / p[k]); }
    gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE); use("flat", { uC: f.map((v) => Math.min(1, v)) }); quad();
  }
  function repaint(secs = 1) {
    if (!P || !layers.length) return;
    const to = light(goal);
    layers.forEach((L) => {
      reference(L, goal);
      if (L.kind && painted && !still && L.lit) { if (L.dawn) bake(L); L.run = null; L.dawn = { t: 0, to: to.map((v, i) => Math.min(24, Math.max(0.04, v / L.lit[i]))), secs: L.secs * secs }; }
      else { L.lit = to; begin(L, L.secs * secs, false); }
    });
    refAt = clock;
    if (still) layers.forEach((L) => advance(L, 0, true));
    dirty = true;
  }

  /* ---------- lettering ----------
     Every painted word keeps its real text in the page. Here it gets a small texture of its own,
     only while it is near the screen, and the strokes run along the line when it comes into view. */
  function lay(o) {
    const { w, h, line, draw, inkA, inkB } = o, c = document.createElement("canvas"), k = Math.min(1.5, 1500 / w);
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k); g.fillStyle = "#fff"; draw(g);
    const px = H * (small ? 1.25 : 1.1), ar = w / line, ht = h / line, rows = bag(Math.ceil(ar * ht * 3000) + 64), n = Math.max(1, Math.round(ht));
    const key = (c) => (x, y) => c * 0.3 + x * 1.2 + Math.floor((1 - y) * n) * 0.7 + R() * 0.12;
    scatter(rows, 0, ar, ht, [0.12, 0.044], 5, key(0)); scatter(rows, 1, ar, ht, [0.08, 0.026], 3.6, key(1)); scatter(rows, 2, ar, ht, [0.046, 0.013], 3, key(2));
    const T = { kind: 3, rect: [0, 0, w / cssH, h / cssH], line: line / cssH, ink: seal(rows), scale: px, inkA, inkB, tex: tex(Math.round((w / cssH) * px), Math.round((h / cssH) * px)), ref: tex(c.width, c.height, "mask") };
    gl.bindTexture(gl.TEXTURE_2D, T.ref.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    return T;
  }
  function wipe(o) { if (o.T) { drop(o.T.tex); drop(o.T.ref); gl.deleteBuffer(o.T.ink.buf); o.T = null; } }
  function spell(dt) {
    for (const o of words.values()) {
      const top = o.y - scrollPx, end = top + o.h;
      if (!o.T && top < cssH * 0.97 && end > 0) { o.T = lay(o); begin(o.T, o.secs, false); wake(o.secs * 1600); }
      else if (o.T && (top > cssH * 2 || end < -cssH)) wipe(o);
      if (o.T) advance(o.T, dt, still);
    }
  }
  const place = (o, px) => [(o.x - cssW / 2) / cssH, 0.5 - (o.y - px + o.h) / cssH, o.w / cssH, o.h / cssH];

  /* ---------- size ---------- */
  function size() {
    cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight; asp = cssW / cssH;
    // oil paint is soft: more than 1.5 device pixels per CSS pixel cannot be seen
    const s = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt((small ? 1.1e6 : 2.3e6) / (cssW * cssH)));
    W = Math.max(64, Math.round(cssW * s * quality)); H = Math.max(64, Math.round(cssH * s * quality));
    canvas.width = W; canvas.height = H; dirty = true;
  }
  let sized = 0;
  function resized() {
    clearTimeout(sized);
    sized = setTimeout(() => {
      if (lost || !P || (Math.abs(canvas.clientWidth - cssW) < 2 && Math.abs(canvas.clientHeight - cssH) < 2)) return;
      size(); makeLayers(); words.forEach(wipe); api.onResize && api.onResize(); repaint(0.35); dirty = true;
    }, 180);
  }

  /* ---------- frame ---------- */
  function wetPaint(dt) {
    if (!wet.ok) return;
    const speed = Math.hypot(ptr.vx, ptr.vy);
    if (speed < 1e-5 && wet.calm > 4) return;
    wet.calm = speed < 1e-5 ? (wet.calm || 0) + dt : 0;
    gl.enable(gl.BLEND); onto(wet);
    const keep = Math.exp(-dt / 0.75); gl.blendColor(keep, keep, keep, keep); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
    use("wet", { uDst: [wet.w, wet.h], uAspW: asp, uAt: [0, 0], uVel: [0, 0], uR: 1 }); quad();
    if (speed > 1e-5) { const k = Math.min(1, 0.03 / speed) * 0.62; gl.blendFunc(gl.ONE, gl.ONE); use("wet", { uAt: [ptr.x, ptr.y], uVel: [ptr.vx * k, ptr.vy * k], uR: 0.0042 }); quad(); }
    ptr.vx = ptr.vy = 0;
  }
  function flushDabs() {
    if (!dabs.length) return;
    const [hor, mead] = cam(rise);
    for (const L of [layers[0], layers[2]]) {
      const rows = [];
      for (const d of dabs) {
        const sky = d.y > hor - 0.19, water = sky && d.y < hor;
        if ((L.kind === 0) !== sky) continue;
        rows.push(d.x, sky ? (water ? (hor - d.y) * 1.5 : d.y - hor) : d.y - mead, d.dx, water ? -d.dy : d.dy, ...d.c, Math.random(), d.l, d.w);
      }
      if (!rows.length) continue;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); onto(L.tex);
      use("dab", { uRect: L.rect, uScale: L.scale, uMask: 0, uRef: 0 }); bind(0, L.ref);
      gl.bindVertexArray(dabVao); gl.bindBuffer(gl.ARRAY_BUFFER, dabBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rows.length / 10);
    }
    dabs.length = 0;
  }
  /* horizon, meadow and bank for a height above the ground: 0 stands on the bank, 1 is up in the sky */
  const cam = (v) => [-0.03 - v * 0.95, -v * 1.2, -v * 1.05];
  function compose(v = { rise, px: scrollPx, ground, all: true }) {
    gl.disable(gl.BLEND); onto(null);
    let name = null; for (const o of words.values()) if (o.behind && o.T) { const y = o.y - v.px; if (y < cssH && y + o.h > 0) name = o; }
    [layers[0].tex, layers[1].tex, layers[2].tex, name ? name.T.tex : layers[0].tex, wet].forEach((T, i) => bind(i, T));
    use("compose", { ...world(live), uRes: [W, H], uMouse: mouse, uTouch: ptr.on, uFar: 0, uBank: 1, uMead: 2, uName: 3, uWetT: 4, uFarR: layers[0].rect, uBankR: layers[1].rect, uMeadR: layers[2].rect, uNameR: name ? place(name, v.px) : [9, 9, 1, 1], uNameOn: name ? 1 : 0, uBankT: tintOf(layers[1]), uMeadT: tintOf(layers[2]), uCam: cam(v.rise), uHold: [hold.x, hold.y, hold.a], uGround: v.ground });
    quad(); frames++;
    if (!v.all) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(null);
    for (const o of words.values()) {
      const y = o.y - scrollPx; if (o.behind || !o.T || y > cssH * 1.08 || y + o.h < -cssH * 0.08) continue;
      bind(0, o.T.tex); bind(1, wet); use("word", { uTex: 0, uWetT: 1, uRect: place(o, scrollPx), uAspW: asp, uPtr: [(mouse[0] - 0.5) * asp, mouse[1] - 0.5], uLamp: ptr.on * live.night * 0.5 * (1 - live.ink) });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (motes.length) {
      const rows = new Float32Array(motes.length * 8), glow = live.night > 0.35 ? 1 : 0;
      motes.forEach((m, i) => rows.set([m.x, m.y, m.r, m.a, m.c[0], m.c[1], m.c[2], m.o], i * 8));
      use("mote", { uAspW: asp, uGlow: glow }); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf); gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, motes.length);
    }
  }
  /* the pointer brushes through the grass */
  function disturb(px, py, dx, dy) {
    const x = (px - cssW / 2) / cssH, y = 0.5 - py / cssH, [, mead, bank] = cam(rise);
    if (still || y > bank - 0.2 || y < mead - 0.7) return;
    stir += Math.hypot(dx, dy); const night = live.night > 0.35, every = night ? 90 : 46;
    while (stir > every) {
      stir -= every; if (motes.length > 34) continue;
      const k = R(), col = k < 0.55 ? [0.93, 0.27, 0.12] : k < 0.8 ? [0.99, 0.77, 0.27] : [0.98, 0.95, 0.9], lit = live.amb.map((v) => 0.35 + v * 0.7);
      motes.push({ x: x + (R() - 0.5) * 0.06, y: y + R() * 0.02, vx: (dx / cssH) * 2.2 + (R() - 0.5) * 0.1, vy: night ? 0.02 + R() * 0.03 : 0.12 + R() * 0.16, r: night ? 0.018 + R() * 0.012 : 0.006 + R() * 0.004, a: R() * 6, s: R() * 60, t: 0, life: night ? 3.5 + R() * 3 : 2 + R() * 1.6, o: 0, c: col.map((v, i) => v * lit[i]), night });
    }
    wake(4200);
  }
  function drift(dt) {
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]; m.t += dt; if (m.t > m.life) { motes.splice(i, 1); continue; }
      const drag = Math.exp(-dt * (m.night ? 1.2 : 1.9)); m.vx = m.vx * drag + live.windX * live.wind * 0.12 * dt; m.vy *= drag; if (!m.night) m.vy -= 0.085 * dt;
      m.x += (m.vx + Math.sin(m.t * 1.7 + m.s) * (m.night ? 0.022 : 0.05)) * dt; m.y += (m.vy + Math.cos(m.t * 1.3 + m.s * 2) * 0.016 + (m.night ? 0.02 : 0)) * dt; m.a += (m.night ? 0 : 2.6 * Math.sin(m.t * 2 + m.s)) * dt;
      const e = Math.min(1, m.t / 0.35, (m.life - m.t) / 0.8); m.o = m.night ? e * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(m.t * 2.6 + m.s), 2)) : e;
    }
  }
  function step(dt) {
    if (!still) clock += dt;                          // a still picture has no time: it only jumps to its new state
    const k = 1 - Math.exp(-dt / 0.55), near = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt / r));
    for (const n of KEYS) { const v = goal[n]; if (Array.isArray(v)) for (let i = 0; i < 3; i++) live[n][i] += (v[i] - live[n][i]) * k; else live[n] += (v - live[n]) * k; }
    rise = near(rise, riseGoal, still ? 0.001 : 0.11); ground = near(ground, groundGoal, 0.2); hold.a = near(hold.a, hold.goal, hold.goal ? 0.06 : 0.5); ptr.on = near(ptr.on, ptr.goal, 0.2);
    mouse[0] = near(mouse[0], ptr.x, 0.16); mouse[1] = near(mouse[1], ptr.y, 0.05);
    if (goal.storm > 0.5 && !still) { if (clock > flashAt) { flash = 1; flashAt = clock + 4 + Math.random() * 8; } flash *= Math.exp(-dt / 0.16); } else flash = 0;
    layers.forEach((L) => { if (L.dawn && (L.dawn.t += dt / 0.4) >= 1) { const s = L.dawn.secs; L.dawn.t = 1; bake(L); begin(L, s, false); } advance(L, dt); }); spell(dt);
    if (!painted && !layers.some((L) => L.run || L.dawn)) { painted = true; onPainted(); }
    const sky = layers[0];
    if (painted && !still) {
      if (!sky.run) begin(sky, 30, true);
      if (sky.run.loop && clock - refAt > 2.5) { refAt = clock; reference(sky, goal); }
    }
    flushDabs(); wetPaint(dt); drift(dt); compose();
  }
  function frame(now) {
    raf = 0; if (!running || lost) return;
    const gap = now - last, busy = now < busyUntil || layers.some((L) => L.dawn || (L.run && !L.run.loop));
    if (still) { if (dirty) { dirty = false; step(60); } }
    else if (busy || gap >= 31) { // thirty frames per second are enough for paint at rest
      if (last && busy && painted) { seen++; if (gap > 26) slow++; if (seen >= 50) { if (slow > 30 && quality > 0.55) { quality *= 0.82; const s = [W, H].map((v) => Math.round(v * 0.82)); [W, H] = s; canvas.width = W; canvas.height = H; } seen = slow = 0; } }
      last = now; step(Math.min(0.07, gap / 1000 || 0.016));
    }
    raf = requestAnimationFrame(frame);
  }
  const wake = (ms = 900) => { busyUntil = Math.max(busyUntil, performance.now() + ms); dirty = true; };

  async function start() {
    const t0 = performance.now(); size(); P = await build(); const t1 = performance.now();
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribDivisor(0, 1);
    dabVao = gl.createVertexArray(); dabBuf = gl.createBuffer(); gl.bindVertexArray(dabVao); gl.bindBuffer(gl.ARRAY_BUFFER, dabBuf);
    [[4, 0], [4, 16], [2, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); });
    moteVao = gl.createVertexArray(); moteBuf = gl.createBuffer(); gl.bindVertexArray(moteVao); gl.bindBuffer(gl.ARRAY_BUFFER, moteBuf);
    [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); });
    gl.bindVertexArray(null);
    wet = tex(128, 72, "half"); if (!wet.ok) { drop(wet); wet = { ...tex(2, 2), ok: false }; }
    layers = []; words.forEach((o) => { o.T = null; }); makeLayers(); const t2 = performance.now(); repaint(1); times = { link: Math.round(t1 - t0), plan: Math.round(t2 - t1), first: 0 }; running = !document.hidden && api.wanted; last = 0; compose(); times.first = Math.round(performance.now() - t2);
    if (running && !raf) raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; P = null; layers = []; motes.length = 0; onLost(true); });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; painted = false; start().then(() => onLost(false), () => {}); });
  new ResizeObserver(resized).observe(canvas);
  document.addEventListener("visibilitychange", () => api.run(api.wanted));

  const api = {
    wanted: true, onResize: null,
    ready(first) { goal = copy(first); live = copy(first); return start(); },
    run(on) { api.wanted = on; const go = on && !document.hidden && !!P && !lost; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } running = go; dirty = true; },
    /* how: "paint" lays new strokes over the picture, "keep" only moves the live values */
    sky(s, how, pace = 1) { goal = copy(s); if (!live) live = copy(s); if (how === "paint") { repaint((painted ? 0.62 : 1) * pace); wake(2600); } },
    /* All painted lettering of the page. The same key with the same shape keeps its paint. */
    words(list) {
      const keep = new Set(list.map((o) => o.key));
      for (const [k, o] of words) if (!keep.has(k)) { wipe(o); words.delete(k); }
      for (const n of list) {
        const o = words.get(n.key);
        if (!o) { words.set(n.key, { ...n, T: null }); continue; }
        const shape = Math.abs(o.w - n.w) > 1 || Math.abs(o.h - n.h) > 1 || o.text !== n.text, ink = String(o.inkA) !== String(n.inkA);
        if (shape && P) wipe(o); Object.assign(o, n);
        if (ink && o.T) { o.T.inkA = n.inkA; o.T.inkB = n.inkB; begin(o.T, 1, false); }
      }
      wake(600);
    },
    scroll(px, up, dark) { scrollPx = px; riseGoal = up; groundGoal = dark; wake(700); },
    /* the sun follows the hand at once; the painting follows a moment later */
    hold(x, y, on) { if (on) { hold.x = (x - cssW / 2) / cssH; hold.y = 0.5 - y / cssH; } hold.goal = on ? 1 : 0; wake(1600); },
    sunAt: (s) => ({ x: cssW / 2 + s.sunX * asp * 0.5 * cssH, y: (0.5 - (cam(0)[0] + 0.045 + s.sunY * 0.42)) * cssH }),
    point(x, y, dx, dy) { ptr.x = x / cssW; ptr.y = 1 - y / cssH; if (!still) { ptr.vx += dx / cssH; ptr.vy -= dy / cssH; } ptr.goal = 1; if (live && P) disturb(x, y, dx, dy); wake(1400); },
    leave() { ptr.goal = 0; wake(500); },
    dab(x, y, dx, dy, c, fat = 1) { const n = Math.hypot(dx, dy) || 1; dabs.push({ x: (x - cssW / 2) / cssH, y: 0.5 - y / cssH, dx: dx / n, dy: -dy / n, c, l: 0.03 * fat * (0.8 + Math.random() * 0.5), w: 0.0085 * fat * (0.75 + Math.random() * 0.5) }); wake(1500); },
    snapshot() { compose({ rise: 0, px: 0, ground: 0.8 }); dirty = true; return new Promise((r) => canvas.toBlob(r, "image/png")); },
    info: () => ({ W, H, quality, rise: +rise.toFixed(3), motes: motes.length, words: [...words.values()].filter((o) => o.T).length, times, frames, painted, strokes: layers.reduce((s, L) => s + L.ink.n, 0) + [...words.values()].reduce((s, o) => s + (o.T ? o.T.ink.n : 0), 0), textureMB: +([...layers.flatMap((L) => [L.tex, L.ref]), ...[...words.values()].flatMap((o) => (o.T ? [o.T.tex, o.T.ref] : [])), ...(wet ? [wet] : [])].reduce((s, T) => s + T.bytes, 0) / 1048576).toFixed(1), error: P ? gl.getError() : -1 }),
    /* one composite with a real GPU sync, for measurements */
    bench(n = 40) { const px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { clock += 0.016; compose(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - t) / n).toFixed(2); },
  };
  return api;
}
