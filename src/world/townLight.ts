import { surface } from './geometry.ts'
import { seat } from './bench.ts'
import { east, south } from './breeze.ts'

// The low sun is deliberately steeper than the painted horizon. At the
// astronomical angle the hill would obscure the entire street at breakfast.
export const sunrise = [1.23, 1.16] as const
export const sunset = [-1.12, 1.42] as const
export const overhead = [0.65, -0.34] as const

export const leafMotion = /* glsl */ `
  if (surfaceId == ${surface.leaf}.) {
    vec2 world=(modelMatrix*vec4(position,1.)).xz;
    vec2 flow=vec2(${east},${south});
    float phase=dot(world,flow)*.32-bayTime*2.52;
    float wave=.62+.26*sin(phase+.61*sin(.25*world.y-.8*bayTime))+.12*sin(.53*phase+1.2);
    float flutter=sin(dot(position,vec3(3.8,5.3,.56))-bayTime*4.6);
    transformed.xz+=flow*(.114*wave*wave+.024*flutter);
    transformed.y+=.026*flutter-.032*wave;
    vColor.rgb*=.93+.16*wave+.078*flutter;
  }
`

// Both the grass tips and the stone beneath them sample the same occluders.
// At midday and at night the low-angle map is not sampled.
export const streetShadow = /* glsl */ `
  uniform sampler2D lowSun;
  uniform vec3 skyMix;
  uniform float canopy,awningY;
  vec2 slant(){return mix(vec2(${sunrise}),vec2(${sunset}),skyMix.y);}
  float shadeAt(sampler2D sheet,vec2 p,float h){
    return smoothstep(.16,.64,texture2D(sheet,p).r*31.875-h);
  }
  float reliefAt(sampler2D sheet,vec2 slope,vec3 p,float stepSize){
    vec2 uv=.5+(p.xz+slope*p.y)/96.;
    vec2 d=vec2(.8,.4)*stepSize;
    vec2 e=vec2(-d.y,d.x);
    return .32*shadeAt(sheet,uv,p.y)+.17*(
      shadeAt(sheet,uv+d,p.y)+shadeAt(sheet,uv-d,p.y)
      +shadeAt(sheet,uv+e,p.y)+shadeAt(sheet,uv-e,p.y));
  }
  float shadows(vec3 p) {
    if (skyMix.x>.999) return reliefAt(lowSun,slant(),p,.00157);
    float day=reliefAt(relief,vec2(${overhead}),p,.0009);
    if (skyMix.x<.001) return day;
    float low=reliefAt(lowSun,slant(),p,.00157);
    return mix(day,low,skyMix.x);
  }
  vec3 sunlightAt(float shade, float sunward, float cloud) {
    float low=skyMix.x, dusk=skyMix.y*low, night=skyMix.z;
    vec3 cool=mix(vec3(.36,.535,.77),vec3(.51,.63,1.01),low);
    vec3 key=mix(vec3(1.14,1.082,.979),vec3(1.62,1.36,.95),low);
    key+=low*vec3(-.04,.36,.78)*(1.-skyMix.y);
    vec3 paint=mix(key,cool,shade);
    paint*=mix(.93,1.12,sunward);
    paint+=(low-dusk)*vec3(.032,.149,.264);
    paint+=dusk*vec3(.034,.012,.048);
    paint=mix(paint,vec3(.67,.77,.98)*(1.04-.48*shade),night);
    return paint*(1.-cloud*(1.-night)*.22);
  }
`

export const streetPaint = /* glsl */ `
    vec2 st=town.xz+town.y*vec2(.19,1.21);
    float depth=1./max(.00001,gl_FragCoord.w);
    float fade=1.-smoothstep(24.,65.,depth);
    vec3 dx=dFdx(town),dy=dFdy(town);
    vec3 face=cross(dx,dy);
    face*=viewSign*inversesqrt(max(1.e-20,dot(face,face)));
    float pixel=max(length(dx),length(dy));
    float nearInk=1.-smoothstep(.014,.061,pixel);
    // Project the brush onto the dominant plane to avoid smears on gables.
    vec2 uv=abs(face.y)>.65 ? town.xz : vec2(abs(face.x)>.65 ? town.z : town.x,town.y);
    float wash=plasterNoise(uv*1.65);
    float grain=plasterNoise(uv*11.73);
    float cloud=smoothstep(.32,.86,plasterNoise((town.xz-town.y*.18-vec2(.84,.63)*bayTime)*.061));
    float low=skyMix.x, night=skyMix.z;
    vec2 slope=mix(vec2(${overhead}),slant(),low);
    vec3 sunDir=normalize(vec3(-slope.x,1.,-slope.y));
    float facing=dot(face,sunDir);
    float sunward=clamp(facing,0.,1.);
    float shade=shadows(town);
    float sheen=0.;
    float tooth=nearInk*(grain-.5);
    float patina=wash-.5;
    vec3 dye=diffuseColor.rgb;
    if (finishId==${surface.grass}.) {
      float blades=plasterNoise(uv*vec2(4.,9.)+wash);
      float turf=plasterNoise(uv*.48+blades*.32);
      dye*=mix(vec3(.44,.71,.86),vec3(1.34,1.12,.81),smoothstep(.16,.92,turf));
      dye*=1.+fade*(.34*(blades-.5)+.27*patina);
    } else if (finishId==${surface.masonry}. && abs(face.y)<.5) {
      // Break up long retaining walls. Stagger courses and filter the edge
      // width in metres so fine mortar disappears before it starts to crawl.
      vec2 blocks=uv+vec2(.038*(grain-.5),.041*patina);
      float row=floor(blocks.y/.395);
      blocks.x+=row*.427+.21*plasterHash(vec2(row,1.));
      vec2 id=floor(blocks/vec2(.91,.395));
      vec2 edge=mod(blocks,vec2(.91,.395));
      vec2 joint=min(edge,vec2(.91,.395)-edge);
      float gap=min(joint.x,joint.y);
      float blur=clamp(.5*pixel,.006,.039);
      float grooves=1.-smoothstep(.014-blur,.014+blur,gap);
      float lip=1.-smoothstep(.013,.028+blur,abs(edge.y-.36));
      float detail=1.-smoothstep(.032,.106,pixel);
      dye*=.93+.29*(plasterHash(id)-.5)+.28*patina+.19*tooth+detail*(.23*lip-.38*grooves);
      dye*=mix(vec3(.67,.81,.83),vec3(1.),smoothstep(3.2,7.,town.y+wash));
    } else if(finishId==${surface.clay}.) {
      dye*=1.+.22*patina+.17*tooth;
      sheen=.39*pow(sunward,3.)*(.65+.67*wash);
    } else if(finishId==${surface.lime}. || finishId==${surface.stone}.) {
      float weather=plasterNoise(uv*vec2(3.6,.78)+.19*grain);
      dye*=1.+fade*(.18*patina+.21*tooth+.18*(weather-.5));
      dye*=mix(vec3(.78,.655,.58),vec3(1.),smoothstep(.08,.45,weather+.22*patina));
      if (finishId==${surface.lime}.) dye+=vec3(.024,.033,.058)*shade;
    } else if (finishId==${surface.timber}.) {
      vec2 wood=town.x>28.?town.zx:vec2(town.x,town.z+town.y);
      float knot=plasterNoise(wood*vec2(2.4,9.));
      float ring=plasterNoise(wood*vec2(3.,75.)+knot*1.28);
      dye*=1.+.34*patina+.45*(ring-.5)*(1.-smoothstep(.005,.024,pixel))+.17*tooth;
    } else if (finishId==${surface.leaf}. || finishId==${surface.crown}.) {
      float speck=smoothstep(.38,.7,plasterNoise(st*4.3+wash));
      dye*=mix(vec3(.63,.74,.94),vec3(1.21,1.13,.87),speck);
      if(finishId==${surface.leaf}.) {
        shade*=.63;
        sheen=.42+.29*low;
      }
    } else {
      dye*=1.+fade*(.14*patina+.17*tooth);
    }
    // Project the retractable awning onto the display and doorstep only.
    vec3 shop=town-vec3(18.,awningY,15.25);
    if (abs(shop.x)<3.2 && shop.z>-.01 && shop.z<3.1 && shop.y<0.) {
      vec2 awning=shop.xz+slope*shop.y;
      float edge=min(2.73-abs(awning.x),1.47*canopy-awning.y);
      float canvas=smoothstep(-.09,.13,min(edge,awning.y));
      shade=max(shade,.81*canvas*canopy);
    }
    vec2 garden=town.xz-vec2(13.36,14.6);
    if(dot(garden,garden)<9. && town.y<8.6){
      float leaves=plasterNoise(st*3.65+.34*vec2(sin(bayTime*1.2+st.x),cos(bayTime*.9)));
      shade=max(shade,.78*smoothstep(.29,.7,leaves)*exp(-.32*dot(garden,garden)));
    }
    vec3 bench=town-vec3(${seat.x},${seat.y},${seat.z});
    if(abs(bench.x)<1.12 && abs(bench.z)<.61){
      vec2 underCat=(bench.xz-vec2(.018,.07))*vec2(1.95,4.6);
      vec2 underPaws=(bench.xz-vec2(.21,.223))*vec2(4.8,8.);
      vec2 underTail=(bench.xz-vec2(-.544,.217))*vec2(5.1,7.7);
      vec2 underSeat=bench.xz*vec2(1.,2.45);
      float contact=.67*exp(-1.36*min(dot(underCat,underCat),
        min(dot(underPaws,underPaws),dot(underTail,underTail)))-abs(bench.y)*17.);
      contact+=.39*exp(-1.34*dot(underSeat,underSeat)-abs(bench.y+.419)*11.);
      dye*=1.-contact*vec3(.84,1.,1.);
    }
    diffuseColor.rgb=dye*sunlightAt(shade,sunward,cloud);
    // Sky bounce on shadowed stone, grazing light on leaves and curved tiles.
    diffuseColor.rgb+=vec3(.017,.029,.062)*shade*(.48+.52*face.y)*(1.-night);
    diffuseColor.rgb+=mix(vec3(.115,.112,.052),vec3(.68,.42,.13),low)
      *sheen*(1.-shade)*(.32+.68*abs(facing))*(1.-.72*night);
    // A short view ray through sunlit air. Use the baked occluders to
    // break the light at the roofline instead of laying streaks over the sky.
    if(low>.01 && depth>3. && depth<85.){
      vec3 eye=normalize(localEye-town);
      float backlight=pow(max(0.,dot(-eye,normalize(vec3(-slope.x*.37,.32,-slope.y)))),3.);
      vec3 p=town+eye*min(5.,depth*.32);
      float litAir=1.-reliefAt(lowSun,slant(),p,.005);
      float beam=low*backlight*litAir*(1.-smoothstep(24.,85.,depth))*smoothstep(3.,12.,depth);
      diffuseColor.rgb+=beam*mix(vec3(.069,.11,.156),vec3(.096,.073,.046),skyMix.y);
    }
    // A warm, shallow sea mist between the roofs. Distant islands keep
    // the scene-wide fog, close details and the paper plane stay sharp.
    float air=smoothstep(9.,60.,depth)*(1.-smoothstep(62.,145.,depth))*(1.-smoothstep(9.,28.,town.y));
    vec3 haze=mix(vec3(.52,.81,1.),vec3(1.36,.73,.65),low);
    haze=mix(haze,vec3(.105,.27,.66),night);
    diffuseColor.rgb=mix(diffuseColor.rgb,haze,air*(.063+.049*low));
`
