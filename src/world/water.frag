// Keep the painted sky and water in display colours for a continuous horizon.
uniform sampler2D uSky;
uniform sampler2D uNoise;
uniform sampler2D uMirror;
uniform sampler2D uCoast;
uniform sampler2D uDepth;
uniform mat4 uViewToWorld;
uniform mat4 uClipToView;
uniform float uTime;
uniform vec4 uCutter; // centre of the waterline and direction of travel
uniform float uWake;
uniform vec4 uAir[2];
uniform vec4 uBreeze;
uniform vec3 uTown, uMill; // centre xz and sandstone radius
varying vec2 vScreen;
uniform vec4 uLight; // amber hour, nightfall, evening, village lamps
uniform vec4 uOrbit; // sun azimuth and height, moon azimuth and height

vec3 bodyDir(vec2 angles){
  return vec3(sin(angles.x)*cos(angles.y),sin(angles.y),-cos(angles.x)*cos(angles.y));
}
float stars(vec2 p){
  vec2 cell=floor(p);
  vec4 dice=textureLod(uNoise,(cell+.5)/256.,0.);
  vec2 delta=fract(p)-.16-.68*dice.rg;
  float pulse=.81+.19*sin(uTime*(.7+dice.r)+dice.b*42.);
  float core=exp(-dot(delta,delta)*mix(570.,90.,dice.b));
  return step(.915,dice.a)*core*(.35+1.05*dice.g)*pulse;
}
vec3 atmosphere(vec3 paint,vec3 ray,bool skyPass){
  float h=max(0.,ray.y);
  vec3 sun=bodyDir(uOrbit.xy);
  float ds=length(ray-sun);
  float light=exp(-2.24*ds);
  float luminance=dot(paint,vec3(.28,.56,.16));
  float cloud=smoothstep(.25,.93,paint.r+.09*paint.g);
  float bright=smoothstep(.70,1.,luminance);
  float warm=uLight.z;
  vec3 horizon=mix(vec3(1.,.696,.535),vec3(1.,.465,.244),warm);
  vec3 skyLow=mix(horizon,vec3(.67,.369,.572),smoothstep(.00,.25,h));
  skyLow=mix(skyLow,vec3(.169,.165,.445),smoothstep(.14,.6,h));
  vec3 amber=mix(skyLow,vec3(.405,.523,.79),.39*(1.-warm)*smoothstep(.08,.36,h));
  amber+=vec3(.18,.33,.11)*light;
  vec3 shadow=mix(vec3(.273,.203,.394),vec3(.88,.369,.262),light);
  vec3 lit=mix(vec3(1.,.49,.34),vec3(1.,.863,.566),light);
  vec3 billow=mix(shadow,lit,bright);
  amber=mix(amber,billow,cloud*smoothstep(.001,.12,h)*.91);
  amber+=vec3(.34,.17,.087)*(luminance-.54);
  amber+=vec3(1.,.65,.228)*(.31*exp(-ds*8.6)+.51*exp(-ds*28.));
  float disc=1.-smoothstep(.025,.0285,ds);
  vec3 result=mix(paint,amber,uLight.x);
  result=mix(result,vec3(1.,1.,.95),disc*smoothstep(.015,.36,uLight.x));

  if(uLight.y>.001){
    vec3 moon=bodyDir(uOrbit.zw);
    float dm=length(ray-moon);
    vec3 midnight=mix(vec3(.158,.32,.553),vec3(.038,.068,.213),smoothstep(-.125,.43,h));
    midnight=mix(midnight,vec3(.012,.024,.092),smoothstep(.25,.92,h));
    midnight+=vec3(.14,.22,.29)*exp(-dm*6.);
    if(skyPass){
      vec2 uv=ray.xz/(1.+h);
      float glitter=stars(uv*83.)+stars(uv*136.+69.3)*.61;
      float skyBand=uv.x+.58*uv.y-.086;
      float mist=exp(-skyBand*skyBand*18.)*smoothstep(.13,.63,h);
      vec3 dust=textureLod(uNoise,uv*.029,0.).rgb;
      midnight+=vec3(.11,.13,.32)*mist*dust.r;
      midnight+=vec3(.92,.98,1.)*glitter*smoothstep(.014,.19,h);
    }
    vec3 silver=mix(vec3(.036,.076,.179),vec3(.26,.385,.585),bright);
    silver+=vec3(.27,.31,.39)*exp(-dm*4.2)*bright;
    midnight=mix(midnight,silver,cloud*.8);
    midnight+=vec3(.495,.644,.864)*(.24*exp(-dm*20.)+.34*exp(-dm*58.));
    float maria=textureLod(uNoise,ray.xy*1.05,0.).r;
    midnight=mix(midnight,vec3(.88,.943,1.)*(.885+.18*maria),1.-smoothstep(.023,.025,dm));
    result=mix(result,midnight,uLight.y);
  }
  return result;
}

vec3 sky(vec3 ray,bool skyPass) {
  // Three overlapping angular projections, each discarded *before* its
  // horizontal edges. At +/- pi the rear coordinate runs smoothly through 0.
  vec2 compass = ray.xz / max(.00001, length(ray.xz));
  float longitude = atan(compass.x,-compass.y);
  float az = abs(longitude);
  float height = asin(clamp(ray.y,-1.,1.));
  float u = .5 + .596*longitude;
  float sideU = longitude>0. ? .95-(az-.55)*.442 : .26+(az-.55)*.42;
  float backU = .557-atan(compass.x,compass.y)*.277;
  float v = .244 + height * 1.58;
  float sideV=.244+height*(1.62+.18*compass.x+.14*compass.y);
  float backV=.244+height*1.89;
  vec3 blue = mix(vec3(.03,.435,.887),vec3(.046,.23,.63),smoothstep(.23,.88,ray.y));
  vec3 front = mix(texture2D(uSky,vec2(u,v)).rgb,blue,smoothstep(.919,1.,v));
  vec3 side = mix(texture2D(uSky,vec2(sideU,sideV)).rgb,blue,smoothstep(.82,1.,sideV));
  vec3 rear = mix(texture2D(uSky,vec2(backU,backV)).rgb,blue,smoothstep(.74,.99,backV));
  vec3 paint = mix(front,side,smoothstep(.578,.834,az));
  paint = mix(paint,rear,smoothstep(1.83,2.195,az));
  float high = smoothstep(45.,112.,cameraPosition.y);
  vec3 upper = mix(vec3(.99,.963,.865),vec3(.45,.778,1.),smoothstep(-.1,.07,ray.y));
  upper = mix(upper,blue,smoothstep(.025,.41,ray.y));
  paint=mix(paint,upper,high*.92);
  if(uLight.x<.0001)return paint;
  return atmosphere(paint,ray,skyPass);
}

// A wind-driven deck in world space. Integrate only the segment between the
// cloud base and top, stopping at the first solid object or the sea surface.
const mat2 cloudRot=mat2(.8,.6,-.6,.8);
vec2 cloudUV(vec3 pos) {
  return (pos.xz+vec2(.26,.17)*pos.y-uTime*vec2(.87,-.31))/(256.*36.);
}
float cloudMass(vec2 a, out vec2 b, out float lift) {
  vec4 broad=textureLod(uNoise,a,0.);
  lift=(broad.g-broad.b)*5.5;
  b=cloudRot*a*2.36+(broad.gb-.5)*.0016;
  return broad.r*.46+textureLod(uNoise,b,0.).b*.24;
}
float cloudCover(vec3 p) {
  vec2 unused;
  float lift;
  return cloudMass(cloudUV(p),unused,lift);
}
float cloudField(vec3 pos, float footprint, out float h) {
  vec2 b;
  float lift;
  float mass=cloudMass(cloudUV(pos),b,lift);
  h=(pos.y-77.-lift)/26.;
  // The remaining normalized texture samples contribute at most .30.
  // Skip them only if even that upper bound leaves density exactly zero.
  float threshold = .336 + .439*h*h + max(-h,0.)*.35;
  if (mass + .30 <= threshold) return 0.;
  // Let distant detail converge to its mean as the sampling footprint grows.
  // The finest folds are ~0.9 m across, the large curls ~5.7 m.
  vec3 lod = max(vec3(0.),vec3(1.0,2.4,3.6)+log2(footprint*.053));
  float curl=textureLod(uNoise,cloudRot*b*2.67,lod.x).r;
  float detail=textureLod(uNoise,b*7.1+pos.y*.00061,lod.y).a;
  float fine=textureLod(uNoise,cloudRot*b*17.4-pos.y*.00083,lod.z).g;
  return mass + curl*.16 + detail*.095 + fine*.045;
}
vec3 deck(vec3 ray, float depth, vec3 background) {
  float dy = ray.y<0. ? min(ray.y,-.0001) : max(.0001,ray.y);
  vec2 limits = (vec2(56.,109.)-cameraPosition.y)/dy;
  float a = max(0.,min(limits.x,limits.y));
  float b = min(min(520.,depth),max(limits.x,limits.y));
  if(b<=a) return background;
  vec2 source=mix(mix(vec2(-.636,.336),uOrbit.xy,uLight.x),uOrbit.zw,uLight.y);
  vec3 sun=bodyDir(source);
  float facing=max(0.,dot(ray,sun));
  // Anchor sample spacing to the eye. A change in the exit distance
  // (cloud ceiling, far range or a silhouette) only clips the last cell,
  // instead of sliding every foreground sample on shallow rays.
  float nearT=a;
  // Spread adjacent samples over the cell rather than clumping the
  // same offset across a patch of sunset. No frame-dependent shimmer.
  float jitter=fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  float trans = 1.;
  vec3 light = vec3(0.);
  for(int i=0;i<51;i++){
    if(nearT>=b) break;
    float stride=3.75+.036*nearT;
    float stepSize=min(stride,b-nearT);
    float travel=nearT+stepSize*(.5+(jitter-.5)*mix(.27,.61,smoothstep(4.,12.,stride)));
    nearT+=stepSize;
    vec3 p = cameraPosition + ray*travel;
    float h;
    float field = cloudField(p,stride,h);
    float shape = field - .348 - .439*h*h - max(-h,0.)*.35;
    float edge=smoothstep(56.,64.,p.y)*(1.-smoothstep(101.,109.,p.y));
    float rho = smoothstep(-.012,.165+.004*stride,shape)*edge*(1.-smoothstep(270.,520.,travel));
    float alpha = 1.-exp(-rho*stepSize*.155);
    if(alpha<.0001) continue;
    // Sample the mass between the lit face and the sun. Keep the fine
    // curls in silhouette, without tracing a second volume per step.
    float shadow=cloudCover(p+sun*13.);
    float openSky=1.-smoothstep(.25,.51,shadow);
    float l=smoothstep(-.12,.89,h+.54*(.59-field)+.36*(openSky-.42));
    l+=.26*openSky*(1.-l)*(.53+.47*facing);
    l=clamp(l,0.,1.);
    vec3 ink = mix(vec3(.493,.682,.911),vec3(.986,.986,.99),l);
    ink += vec3(.16,.106,.014)*smoothstep(.17,.61,h)*(1.-rho*.74);
    ink += vec3(.058,.04,.004)*(field-.55)*4.;
    ink = mix(ink,vec3(.91,.94,1.),smoothstep(125.,460.,travel)*.63);
    vec3 sunset=mix(vec3(.36,.177,.36),vec3(1.,.686,.403),l);
    vec3 night=mix(vec3(.024,.049,.169),vec3(.204,.322,.538),l);
    ink=mix(mix(ink,sunset,uLight.x),night,uLight.y);
    light += trans*alpha*ink;
    trans *= 1.-alpha;
    if(trans < .012) break;
  }
  // Through thin cloud the rim nearest the light stays bright while the
  // body keeps its cool shadow. Use the same orbit as the sea and paper.
  vec3 silver=mix(mix(vec3(.86,.87,.75),vec3(1.,.61,.25),uLight.x),vec3(.21,.38,.72),uLight.y);
  light+=silver*trans*(1.-trans)*(.18+.89*pow(facing,6.));
  return background*trans + light;
}

vec4 noiseAt(vec2 a) { return texture2D(uNoise, a / 256.); }
float sq(float x){ return x*x; }

vec3 sea(vec3 d, float distanceToWater, vec2 p) {
  float t = uTime;
  mat2 spin = mat2(.815, .579, -.579, .815);
  // Independent periods for swell, short waves and ripples. Mip filtering
  // makes the distant glints converge instead of crawling along the horizon.
  vec2 xz = p * vec2(.78, 1.53);
  vec4 broad = noiseAt(xz * .54 + t * vec2(-.17,.34));
  vec4 ripple = noiseAt((spin * xz) * 1.68 + .68 * broad.rg + t * vec2(.29,.58));
  vec4 tiny = noiseAt(xz * 5.3 + ripple.rg * .92 + t * vec2(-.89,1.34));
  vec4 sparkle = noiseAt((spin*xz) * 15. + broad.bg + t * vec2(1.15,1.76));
  vec2 slope = (broad.rg-.5)*.48 + (ripple.gb-.5)*.30 + (tiny.ba-.5)*.206 + (sparkle.rg-.5)*.134;
  slope *= vec2(.60, .86) * mix(1., .56, smoothstep(42., 250., distanceToWater));
  float depth = .50 * noiseAt(p*.125).g + .24 * noiseAt(p*.53).g + .26 * broad.g;
  float shallow = (1.-smoothstep(10.,86.,distanceToWater)) * smoothstep(.13,.87,depth);
  vec3 water = mix(vec3(.008,.306,.635), vec3(.027,.72,.814), smoothstep(.022, .33, -d.y));
  water = mix(water,vec3(.025,.83,.714),shallow*.91);
  float wave = broad.a*.39 + ripple.r*.29 + tiny.b*.21 + sparkle.r*.11;
  water += (wave-.5)*vec3(.046,.185,.16);
  float caustic = smoothstep(.49,.83, tiny.a*ripple.b + .21 * sparkle.a);
  water += vec3(.30,.29,.131) * shallow * caustic;
  // Project the slowest two octaves of the cloud deck onto the sea.
  // Penumbra widens towards the horizon. Keep specular reflections separate.
  vec2 sunAngle=mix(vec2(-.636,.336),uOrbit.xy,uLight.x);
  vec3 sun=bodyDir(sunAngle);
  vec3 projectedPoint=vec3(p.x,77.,p.y);
  projectedPoint.xz+=sun.xz*(77./max(.26,sun.y));
  float cover=smoothstep(.27,.47,cloudCover(projectedPoint));
  cover*=1.-smoothstep(150.,370.,distanceToWater);
  vec3 n = normalize(vec3(slope.x,1.,slope.y));
  vec3 reflected = reflect(d,n);
  reflected.y = abs(reflected.y);
  vec3 clouds = sky(reflected,false);
  float grazing = pow(1.-clamp(dot(n,-d),0.,1.),3.);
  float sheen = .072 + .38*grazing + .128*smoothstep(.63,.9,clouds.r);
  water = mix(water,clouds * vec3(.76,.932,1.),sheen);

  if(uLight.x>.0001){
    float sunPath=length(d.xz/max(length(d.xz),.0001)-bodyDir(vec2(uOrbit.x,0.)).xz);
    float rose=exp(-2.7*sunPath);
    vec3 dusk=mix(vec3(.155,.125,.31),vec3(.16,.285,.46),shallow);
    dusk+=vec3(.43,.25,.26)*(wave-.36);
    dusk+=vec3(.33,.087,.018)*rose;
    vec3 nocturne=mix(vec3(.008,.047,.152),vec3(.013,.186,.278),shallow);
    nocturne+=vec3(.087,.13,.17)*(wave-.4);
    vec3 tone=mix(dusk,nocturne,uLight.y);
    tone=mix(tone,clouds,clamp(.14+.5*grazing+wave*.16,0.,.91));
    water=mix(water,tone,uLight.x);
  }
  water*=1.-vec3(.26,.21,.105)*cover*(1.-uLight.y);
  vec2 mirrorUV = vScreen + slope * vec2(.028,.047) + .0022 * (tiny.rg-.5);
  vec4 ship = texture2D(uMirror,mirrorUV);
  // The render target stores premultiplied linear colour.
  vec3 reflection = linearToOutputTexel(vec4(ship.rgb/max(.001,ship.a),1.)).rgb;
  water = mix(water, reflection*vec3(.73,.91,.98), ship.a*(.44+.34*grazing));
  float az = atan(d.x,-d.z);
  float path = exp(-sq((az+.636+slope.x*.83)*6.4));
  float flake = wave+.155*(tiny.r-.5)+.14*(sparkle.g-.5);
  float shine = smoothstep(.733-path*.18,.81-path*.13,flake);
  vec3 glints = vec3(.97,.88,.65)*path*(.17+.44*shine);
  glints += vec3(.71,.93,1.) * shine * (.39+.58*path);
  glints += vec3(.53,.81,1.)*smoothstep(.844,.967,flake)*.54;
  if(uLight.x>.0001){
    float jitter=slope.x*(.18+.73*abs(d.y));
    float stripe=exp(-sq((az-uOrbit.x+jitter)*mix(25.,5.,smoothstep(0.,.37,-d.y))));
    float nightStripe=exp(-sq((az-uOrbit.z+jitter)*8.5));
    // Long, broken strokes down the light path. Fade the tiniest ones
    // before they are sub-pixel, retaining a continuous distant glow.
    float detail=1.-smoothstep(65.,212.,distanceToWater);
    float fleck=.54*broad.b+.29*ripple.a+.17*tiny.r;
    float crest=smoothstep(.58,.73,fleck)*detail;
    float scatter=smoothstep(.43,.755,flake);
    float beam=(.135+.97*scatter)*(1.-smoothstep(.045,.58,-d.y));
    vec3 gold=vec3(1.,.737,.312)*stripe*beam*(1.-smoothstep(.19,.48,uOrbit.y));
    float rays=exp(-sq((az-uOrbit.x+jitter)*7.2))*(1.-smoothstep(.22,.69,-d.y));
    gold+=vec3(1.,.83,.49)*rays*crest*(1.-smoothstep(.19,.48,uOrbit.y))*.83;
    gold+=vec3(.97,.59,.38)*shine*.54;
    vec3 ice=vec3(.57,.81,1.)*(nightStripe*(beam*.84+.44*crest)+.33*shine);
    float bloom=smoothstep(.49,.83,broad.b*.65+ripple.a*.35);
    float plankton=smoothstep(.57,.93,tiny.a*sparkle.r+.23*wave);
    ice+=vec3(.017,.81,.95)*bloom*(.17+plankton*2.05)*(1.-smoothstep(30.,92.,distanceToWater));
    glints=mix(glints,mix(gold,ice,uLight.y),uLight.x);
  }
  water+=glints*(1.-ship.a*.87);
  // Narrow catspaws race downwind. The streaks curl into the feet of the
  // two thermals and break into short, irregular crests near the centre.
  if(distanceToWater<170.){
    vec2 axis=uBreeze.xy;
    float up=0.;
    for(int i=0;i<2;i++){
      vec2 delta=mod(p-uAir[i].xy+uBreeze.zw*.5,uBreeze.zw)-.5*uBreeze.zw;
      float edge=length(delta)/uAir[i].z;
      float core=sq(max(0.,1.-edge*edge));
      up+=core*uAir[i].w;
      axis+=vec2(-delta.y,delta.x)*core*.066;
    }
    vec2 along=vec2(dot(p,uBreeze.xy),dot(p,vec2(-uBreeze.y,uBreeze.x)));
    float phase=along.x*.32-t*2.52;
    float front=.62+.26*sin(phase+.61*sin(.25*p.y-.8*t))+.12*sin(.53*phase+1.2);
    vec2 q=p-axis*(1.8+.12*sin(phase));
    vec2 streak=vec2(dot(q,uBreeze.xy),dot(q,vec2(-uBreeze.y,uBreeze.x)));
    vec4 curl=noiseAt(vec2(.17*(streak.x-7.9*t),1.6*streak.y+.39*sin(phase*.73)+.19*broad.g));
    float foam=smoothstep(.63,.93,curl.r+.08*ripple.r)*smoothstep(.16,.69,curl.g);
    float nearWater=1.-smoothstep(90.,170.,distanceToWater);
    float line=nearWater*(.19*front*front+.91*up);
    vec3 airTint=mix(vec3(.81,1.,.99),vec3(1.,.82,.59),uLight.x);
    airTint=mix(airTint,vec3(.28,.8,1.),uLight.y);
    water=mix(water,airTint,clamp(line*(foam+.055*front)*(1.-ship.a*.73),0.,.88));
  }
  // Both settlements use the same sandstone profile. A submerged shelf
  // catches turquoise light beneath the reflections, then two broken lines
  // travel landward. Give the rocks a dark contact edge under the foam.
  vec3 island=distance(p,uTown.xy)<58. ? uTown : uMill;
  vec2 coast=p-island.xy;
  float reach=length(coast);
  if(abs(reach-island.z)<25. && reach>1.){
    float a=atan(coast.y,coast.x);
    float rim=island.z*(.99+.044*cos(3.*a)+.036*sin(7.*a)+.013*cos(17.*a))+1.32;
    float shore=reach-rim+.39*(ripple.g-.5);
    float shelf=1.-smoothstep(2.,17.,shore+6.*(broad.r-.5)+1.4*sin(9.*a));
    vec3 reef=mix(mix(vec3(.12,.87,.76),vec3(.27,.52,.58),uLight.x),vec3(.03,.26,.38),uLight.y);
    water=mix(water,reef,shelf*(.27+.35*wave)*(1.-.68*ship.a));
    water*=1.-.37*exp(-sq(shore*.72));
    float pulse=.5+.5*sin(t*1.24+a*11.+broad.r);
    float bands=abs(shore-1.1-.83*pulse-.49*broad.b);
    float lace=(1.-smoothstep(.05,.58,bands))*smoothstep(.18,.7,ripple.b+.23*tiny.r);
    float surf=lace*.9+smoothstep(.47,.88,tiny.g*broad.b+.22*ripple.a)*(1.-smoothstep(.35,3.9,abs(shore)));
    surf+=.61*exp(-sq((shore-.49-.61*pulse)*2.3))*smoothstep(.19,.66,wave);
    float breaker=fract((shore+1.13*t+.66*broad.a+.47*sin(a*7.))/4.7);
    float lip=1.-smoothstep(.015,.115,abs(breaker-.5));
    surf+=lip*smoothstep(.39,.73,wave)*smoothstep(1.3,2.7,shore)*(1.-smoothstep(3.,8.2,shore));
    vec3 foam=mix(mix(vec3(.94,1.,.95),vec3(1.,.82,.65),uLight.x),vec3(.36,.59,.79),uLight.y);
    water=mix(water,foam,clamp(surf,0.,.92));
  }
  // Contact shadow and broken crests trailing the moving hull.
  vec2 aft = uCutter.xy - p;
  if(dot(aft,aft)<484.){
    float run = dot(aft,uCutter.zw);
    float side = abs(dot(aft,vec2(-uCutter.w,uCutter.z)));
    float dist = length(vec2(run*.36,side));
    water *= 1.-.42*exp(-dist*dist*.74);
    vec3 froth = mix(vec3(.9,.995,1.),vec3(1.,.85,.72),uLight.x);
    froth = mix(froth,vec3(.38,.54,.82),uLight.y);
    float lace = smoothstep(.39,.73,.41*tiny.b+.4*ripple.b+.19*sparkle.a);
    float inside = 1.-smoothstep(2.,3.4,abs(run));
    float lip = exp(-sq((dist-1.02-.18*ripple.g)*5.))*inside;
    float wedge = max(0.,run+2.95);
    float edge = side-.27*wedge-.27*(ripple.r-.5)-.32;
    float fade = 1.-smoothstep(1.,4.+16.*uWake,run);
    float band = exp(-sq(edge/(.16+.033*wedge)))+.44*exp(-sq((edge+.66)/.29));
    float churn = smoothstep(2.6,4.,run)*exp(-sq(side/(.95+wedge*.047)));
    float crests = .62+.38*sin(3.1*wedge-7.3*t+4.*ripple.a);
    float spray = (band*smoothstep(0.,1.,wedge)+churn*crests)*fade*uWake;
    water=mix(water,froth,clamp(spray*(.32+1.06*lace)+lip*(.14+.47*lace),0.,.92));
    float lamp = exp(-sq(.94*side)-sq(.48*(run+.55)));
    water+=vec3(.95,.42,.096)*lamp*(.24+1.15*lace)*uLight.w;
  }
  return water;
}

void main(){
  vec4 dir = uClipToView * vec4(vScreen*2.-1.,1.,1.);
  vec3 ray = normalize(mat3(uViewToWorld)*dir.xyz);
  // The sea fully replaces the sky below -.042. Keep a small overlap
  // for texture derivatives across the horizon on low-resolution screens.
  vec3 c = ray.y < -.055 ? vec3(0.) : sky(ray,true);
  float depth = 1e6;
  if (ray.y < -.0001) {
    float distanceToWater = cameraPosition.y / max(.001,-ray.y);
    depth = distanceToWater;
    vec2 p = cameraPosition.xz + ray.xz * distanceToWater;
    float blend = smoothstep(.001, .042, -ray.y);
    c = mix(c,sea(ray,distanceToWater,p),blend);
  }
  c += vec3(1.,.761,.429)*.07*(1.-uLight.x)*exp(-7.*length(vec2(atan(ray.x,-ray.z)+.636,ray.y-.336)));
  if(cameraPosition.y > 36.) {
    vec4 coast = texture2D(uCoast,vScreen);
    if(coast.a > 0.) {
      vec4 point = uClipToView*vec4(vScreen*2.-1.,texture2D(uDepth,vScreen).r*2.-1.,1.);
      depth = min(depth,length(point.xyz)/point.w);
      c = mix(c,linearToOutputTexel(vec4(coast.rgb/max(coast.a,.001),1.)).rgb,coast.a);
    }
    float high = smoothstep(57.,111.,cameraPosition.y);
    float haze = (1.-smoothstep(.0,.33,abs(ray.y)))*smoothstep(210.,610.,depth);
    vec3 horizon=mix(mix(vec3(.803,.907,1.),vec3(.98,.57,.408),uLight.x),vec3(.11,.23,.38),uLight.y);
    c=mix(c,horizon,high*haze);
    c = mix(c,deck(ray,depth,c),smoothstep(36.,67.,cameraPosition.y));
  }
  gl_FragColor = vec4(clamp(c,0.,1.),1.);
}
