// Keep the painted sky and water in display colours for a continuous horizon.
uniform sampler2D uSky;
uniform sampler2D uNoise;
uniform sampler2D uMirror;
uniform mat4 uViewToWorld;
uniform mat4 uClipToView;
uniform float uTime;
varying vec2 vScreen;

vec3 sky(vec3 ray) {
  float longitude = atan(ray.x, -ray.z);
  float height = atan(ray.y, length(ray.xz));
  // Blend two staggered copies of the painting. Edges and the atan seam
  // fall inside the other sample, so a full turn has no stretched strip.
  float a = longitude * .636619772 + .017 * sin(height*18. + sin(longitude*4.));
  float v = .244 + height * 1.58;
  float s = fract(a+.5)-.5;
  vec3 painted = texture2D(uSky,vec2(s+.5,v)).rgb;
  vec3 extension = texture2D(uSky,vec2(.40+.54*(fract(a)-.5),v)).rgb;
  painted = mix(painted, extension, smoothstep(.35,.485,abs(s)));
  return mix(painted, vec3(.044,.254,.695),smoothstep(.88,1.015,v));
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
  if (ray.y < -.0001) {
    float distanceToWater = cameraPosition.y / max(.001,-ray.y);
    vec2 p = cameraPosition.xz + ray.xz * distanceToWater;
    float blend = smoothstep(.001, .042, -ray.y);
    c = mix(c,sea(ray,distanceToWater,p),blend);
  }
  c += vec3(1.,.761,.429)*.07*exp(-7.*length(vec2(atan(ray.x,-ray.z)+.636,ray.y-.336)));
  gl_FragColor = vec4(clamp(c,0.,1.),1.);
}
