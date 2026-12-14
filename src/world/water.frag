// Keep the painted sky and water in display colours for a continuous horizon.
uniform sampler2D uSky;
uniform sampler2D uNoise;
uniform sampler2D uMirror;
uniform sampler2D uCoast;
uniform sampler2D uDepth;
uniform mat4 uViewToWorld;
uniform mat4 uClipToView;
uniform float uTime;
varying vec2 vScreen;

vec3 sky(vec3 ray) {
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
  return mix(paint,upper,high*.92);
}

// A wind-driven deck in world space. Integrate only the segment between the
// cloud base and top, stopping at the first solid object or the sea surface.
float cloudField(vec3 pos) {
  vec2 p = pos.xz + vec2(.26,.17)*pos.y;
  vec2 a = (p - uTime*vec2(.87,-.31)) / (256.*36.);
  mat2 rot = mat2(.8,.6,-.6,.8);
  vec4 broad = textureLod(uNoise,a,0.);
  vec2 b = rot*a*2.36 + (broad.gb-.5)*.0016;
  vec4 fold = textureLod(uNoise,b,0.);
  vec4 curl = textureLod(uNoise,rot*b*2.67,0.);
  float detail = textureLod(uNoise,b*7.1+pos.y*.00061,0.).a;
  float fine = textureLod(uNoise,rot*b*17.4-pos.y*.00083,0.).g;
  return broad.r*.46 + fold.b*.24 + curl.r*.16 + detail*.095 + fine*.045;
}
vec3 deck(vec3 ray, float depth, vec3 background) {
  float dy = abs(ray.y)<.0001 ? .0001 : ray.y;
  vec2 limits = (vec2(62.,103.)-cameraPosition.y)/dy;
  float a = max(0.,min(limits.x,limits.y));
  float b = min(min(520.,depth),max(limits.x,limits.y));
  if(b<=a) return background;
  float stepSize = (b-a)/16.;
  float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float trans = 1.;
  vec3 light = vec3(0.);
  for(int i=0;i<16;i++){
    float travel = a + (float(i)+.32+.36*jitter)*stepSize;
    vec3 p = cameraPosition + ray*travel;
    float field = cloudField(p);
    float h = (p.y-77.)/26.;
    float shape = field - .348 - .439*h*h - max(-h,0.)*.35;
    float rho = smoothstep(0.,.157,shape)*(1.-smoothstep(310.,520.,travel));
    float alpha = 1.-exp(-rho*stepSize*.155);
    float l = smoothstep(.048,.84,h + .54*(.59-field));
    vec3 ink = mix(vec3(.493,.682,.911),vec3(.986,.986,.99),l);
    ink += vec3(.16,.106,.014)*smoothstep(.17,.61,h)*(1.-rho*.74);
    ink += vec3(.058,.04,.004)*(field-.55)*4.;
    ink = mix(ink,vec3(.91,.94,1.),smoothstep(125.,460.,travel)*.63);
    light += trans*alpha*ink;
    trans *= 1.-alpha;
    if(trans < .012) break;
  }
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
  vec3 n = normalize(vec3(slope.x,1.,slope.y));
  vec3 reflected = reflect(d,n);
  reflected.y = abs(reflected.y);
  vec3 clouds = sky(reflected);
  float grazing = pow(1.-clamp(dot(n,-d),0.,1.),3.);
  float sheen = .072 + .38*grazing + .128*smoothstep(.63,.9,clouds.r);
  water = mix(water,clouds * vec3(.76,.932,1.),sheen);

  vec2 mirrorUV = vScreen + slope * vec2(.028,.047) + .0022 * (tiny.rg-.5);
  vec4 ship = texture2D(uMirror,mirrorUV);
  // The render target stores premultiplied linear colour.
  vec3 reflection = linearToOutputTexel(vec4(ship.rgb/max(.001,ship.a),1.)).rgb;
  water = mix(water, reflection*vec3(.73,.91,.98), ship.a*(.44+.34*grazing));
  float az = atan(d.x,-d.z);
  float path = exp(-sq((az+.636+slope.x*.83)*6.4));
  float flake = wave+.155*(tiny.r-.5)+.14*(sparkle.g-.5);
  float shine = smoothstep(.733-path*.18,.81-path*.13,flake);
  water += vec3(.97,.88,.65)*path*(.17+.44*shine);
  water += vec3(.71,.93,1.) * shine * (.39+.58*path);
  water += vec3(.53,.81,1.)*smoothstep(.844,.967,flake)*.54;
  return water;
}

void main(){
  vec4 dir = uClipToView * vec4(vScreen*2.-1.,1.,1.);
  vec3 ray = normalize(mat3(uViewToWorld)*dir.xyz);
  vec3 c = sky(ray);
  float depth = 1e6;
  if (ray.y < -.0001) {
    float distanceToWater = cameraPosition.y / max(.001,-ray.y);
    depth = distanceToWater;
    vec2 p = cameraPosition.xz + ray.xz * distanceToWater;
    float blend = smoothstep(.001, .042, -ray.y);
    c = mix(c,sea(ray,distanceToWater,p),blend);
  }
  c += vec3(1.,.761,.429)*.07*exp(-7.*length(vec2(atan(ray.x,-ray.z)+.636,ray.y-.336)));
  if(cameraPosition.y > 36.) {
    vec4 coast = texture2D(uCoast,vScreen);
    if(coast.a > 0.) {
      vec4 point = uClipToView*vec4(vScreen*2.-1.,texture2D(uDepth,vScreen).r*2.-1.,1.);
      depth = min(depth,length(point.xyz)/point.w);
      c = mix(c,linearToOutputTexel(vec4(coast.rgb/max(coast.a,.001),1.)).rgb,coast.a);
    }
    float high = smoothstep(57.,111.,cameraPosition.y);
    float haze = (1.-smoothstep(.0,.33,abs(ray.y)))*smoothstep(210.,610.,depth);
    c = mix(c,vec3(.803,.907,1.),high*haze);
    c = mix(c,deck(ray,depth,c),smoothstep(36.,67.,cameraPosition.y));
  }
  gl_FragColor = vec4(clamp(c,0.,1.),1.);
}
