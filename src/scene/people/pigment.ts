import * as T from 'three'
import type { Pen } from '../pen'
import { lightTree } from '../tang/festival'

// 34 bones x three rows. Palette and micro-expression state live next to the
// transforms so an actor can change distance without changing their identity.
export const rowSize = 114
const joints = `
uniform highp sampler2D poses;
attribute float citizen;
attribute vec4 joints,shares,fabric,expression;
vec4 readPose(int k){return texelFetch(poses,ivec2(k,int(citizen)),0);}
mat4 poseAt(){
  vec4 x=vec4(0.),y=x,z=x;
  for(int j=0;j<4;j++){
    float w=shares[j];
    if(w>0.){
      int k=int(joints[j])*3;
      x+=w*readPose(k); y+=w*readPose(k+1); z+=w*readPose(k+2);
    }
  }
  return transpose(mat4(x,y,z,vec4(0.,0.,0.,1.)));
}
// A cross section of the lower robe must enclose the shins as well as
// the hips. Solve the horizontal extent of the two legs at this height,
// then stretch only in the direction separating them. The same transform
// applies to the piping, outer panels, pleats, depth pass and shadows.
vec2 sectionAt(float h,int i){
  vec3 hip=readPose(i).xyz,knee=readPose(i+1).xyz,foot=readPose(i+2).xyz;
  float u=clamp((h-knee.y)/max(.01,hip.y-knee.y),-1.,1.);
  float v=clamp((knee.y-h)/max(.01,knee.y-foot.y),-1.,1.);
  // The fabric takes a rounded turn across the knee. Ease the join
  // instead of folding it at exactly one height.
  u=.5*(u+sqrt(u*u+.021)-.013);
  v=.5*(v+sqrt(v*v+.021)-.013);
  return knee.xz+(hip.xz-knee.xz)*u+(foot.xz-knee.xz)*v;
}
vec3 figure(mat4 skin){
  vec4 life=readPose(106);
  vec3 p=position;
  float pursed=max(.0,life.z);
  float cheeks=smoothstep(.004,.022,abs(p.x))*(1.-smoothstep(.027,.058,abs(p.x)));
  vec2 motion=vec2(life.x,1.45*life.y*(1.-(.501+.377*pursed)*cheeks));
  p.yz+=vec2(dot(motion,expression.xy),dot(motion,expression.zw))*.000125;
  if((fabric.x==0.||fabric.x==13.||fabric.x==23.) && dot(abs(life.yzw),vec3(1.))>.0001){
    // Delimit the mouth relative to this head's own lip seam. Upper and
    // lower lips press together on m/b/p, corners widen on i, round on u.
    // Move the oral surface and any moustache with the surrounding skin.
    vec2 d=position.yz-readPose(107).zw;
    float mask=(1.-smoothstep(.013,.038,abs(p.x)))*
      (1.-smoothstep(.006,.021,abs(d.x)))*(1.-smoothstep(.007,.027,d.y));
    float upper=smoothstep(-.0011,.0011,d.x);
    float corner=smoothstep(.006,.018,abs(p.x));
    p.x*=1.-mask*(life.z*.168+.116*pursed);
    p.z-=mask*(life.z*.0034+life.w*.00078);
    p.y+=mask*(life.w*(.00132-.00237*upper)
      +upper*(life.y*.00128-max(.0,life.z)*.00052)-corner*life.z*.00115);
  }
  if(fabric.x==0. || fabric.x==13. || fabric.x==23. || fabric.x==22.){
    // Work only below the eyes and over the brow ridge. Face, beard,
    // brows and lips use the same deformation, including in the depth pass.
    vec4 anchors=readPose(107);
    vec3 id=vec3(readPose(102).w,readPose(103).w,readPose(104).w);
    float lift=readPose(108).w;
    float dx=abs(p.x);
    float h=position.y-anchors.x;
    float front=1.-smoothstep(.015,.075,position.z-anchors.w);
    float lower=(1.-smoothstep(-.052,-.013,h))*smoothstep(-.136,-.089,h);
    p.x*=1.+.078*id.x*lower*front;
    float nose=front*(1.-smoothstep(.006,.019,dx))*(1.-smoothstep(.007,.03,abs(h+.025)));
    p.z-=.00287*id.y*nose;
    p.x*=1.+.087*id.y*nose;
    float cheek=front*(1.-smoothstep(.006,.026,abs(dx-.039)))*(1.-smoothstep(.003,.024,abs(h+.031)));
    p.z-=.00242*id.z*cheek;
    float arch=smoothstep(.005,.011,h)*(1.-smoothstep(.019,.034,h))*(1.-smoothstep(.011,.034,abs(dx-anchors.y)));
    float smile=(1.-smoothstep(.003,.017,abs(position.y-anchors.z)))*(1.-smoothstep(.003,.021,abs(dx-.023)));
    p.y+=front*(lift*(.00126*cheek+.00103*smile)+arch*(.00182*lift+.00123*id.z));
  }
  vec3 q=(skin*vec4(p,1.)).xyz;
  if(fabric.w>0. && fabric.x>=3. && readPose(108).y<1.31){
     vec2 a=sectionAt(q.y,108),b=sectionAt(q.y,111);
     float halfReach=.5*length(b-a);
     vec2 axis=(b-a)/max(.0001,halfReach*2.);
     vec2 bend=.5*(a+b);
     // Preserve the original folds by adding a common displacement to
     // each layer, computed from the broad cut of the garment.
     bool skirt=readPose(105).z>.5;
     float room=skirt?.219:.173;
     float front=skirt?(1.-smoothstep(.085,.311,q.y))*smoothstep(.017,.161,-p.z):0.;
     float stretch=max(0.,halfReach+.111-room);
     if(skirt){
        // Leave room for the toes, but let the fabric bridge the gap
        // between knees instead of printing the shape of each shin.
        bend.y*=.64+.27*front;
        bend.y-=.082*front;
        stretch*=.81+.19*front;
        q.y+=front*.034;
     }
     vec2 cloth=bend+p.xz+axis*(dot(axis,normalize(p.xz))*stretch);
     q.xz=mix(q.xz,cloth,fabric.w/255.);
  }
  return q;
}
`
const varying = `
varying vec2 at;
varying vec3 rest,finish;
flat varying vec4 dye,edge,body;
flat varying float kind, speech;
flat varying vec2 eyeCenter;
`
export function costumes(pen: Pen, texture: T.DataTexture) {
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.RGBADepthPacking })
  depth.customProgramCacheKey = () => 'citizen-depth-1'
  depth.onBeforeCompile = (s) => {
    s.uniforms.poses = { value: texture }
    s.vertexShader =
      joints +
      s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=figure(poseAt());')
  }
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.81 })
  const atlas = pen.textures!.get('faces')
  const flax = pen.textures!.get('linen')
  mat.customProgramCacheKey = () => 'citizen-skin-1'
  mat.onBeforeCompile = (s) => {
    s.uniforms.poses = { value: texture }
    s.uniforms.skinMap = { value: atlas }
    s.uniforms.lampTree = { value: lightTree.get(pen) ?? new T.Vector3(0, -1200, 0) }
    s.uniforms.ceremony = pen.uniforms.night
    s.uniforms.lampField = pen.lanterns.lightMap
    s.uniforms.lampOrigin = { value: pen.lanterns.origin }
    s.uniforms.flax = { value: flax }
    s.vertexShader =
      joints +
      varying +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
     mat4 skeleton=poseAt();
     vec3 objectNormal=normalize(mat3(skeleton)*normal);
    `,
        )
        .replace(
          '#include <begin_vertex>',
          `
     vec3 transformed=figure(skeleton);
     kind=fabric.x; speech=readPose(106).y; finish=fabric.yzw/255.;rest=position;at=uv;
     body=readPose(105);
     eyeCenter=readPose(107).xy;
     edge=readPose(103);
     dye=readPose(102);
     if(kind==4.||kind==15.||kind==25.)dye=readPose(104);
     if(kind==5.||kind==17.||kind==21.)dye=edge;
    `,
        )
    s.fragmentShader =
      varying +
      `
    uniform sampler2D skinMap,flax;
    uniform vec3 lampTree,lampOrigin;
    uniform sampler2D lampField;
    uniform float ceremony;
    ` +
      s.fragmentShader
        .replace('#include <color_fragment>', pigments)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=spec;',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        if(woven){
          vec3 n=cross(dFdx(vViewPosition),dFdy(vViewPosition));
          normal=normalize(normal*.92+.08*n*inversesqrt(max(1.e-20,dot(n,n))));
        }
      `,
        )
        .replace('#include <lights_fragment_end>', lighting)
  }
  return { mat, depth }
}
const pigments = `
#include <color_fragment>
float ao=1.5*finish.x,mask=finish.y;
float spec=.83;
vec3 c=dye.rgb;
bool woven=kind>=3.&&kind<=7.||kind==14.||kind==15.||kind==17.||kind==18.||kind==21.||kind==25.||kind>=28.||kind==24.;
float page=body.x;
vec3 skin=(body.z>.5?vec3(.665,.352,.227):page==2.?vec3(.424,.189,.113):vec3(.526,.259,.158))*body.y;
if(kind==0.){
  vec2 uv=.5*(clamp(at,.003,.997)+vec2(mod(page,2.),1.-floor(page*.5)));
  vec3 portrait=texture2D(skinMap,uv).rgb;
  vec3 color=portrait*vec3(.992,.932,.874)*body.y;
  if(page==2.)color=mix(color*vec3(.91,1.12,1.23),skin,.185);
  if(body.w>37.)color*=vec3(1.,.97,.972);
  color=mix(color,color*vec3(1.1,.772,.746),mask);
  vec2 neckUV=.5*(vec2(.816,.479)+vec2(mod(page,2.),1.-floor(page*.5)));
  vec3 neckColor=texture2D(skinMap,neckUV).rgb*vec3(1.022,.87,.76)*body.y;
  c=mix(mix(neckColor,skin,.596),color,smoothstep(.0,1.,finish.z));
  // The arch is registered to the eye centres of this individual. A
  // millimetre of feathering keeps brows on the ridge at any resolution.
  vec2 local=vec2(abs(rest.x)-eyeCenter.y,rest.y-eyeCenter.x);
  float age=(body.w-30.)/68.;
  bool lady=body.z>.5;
  float u=(local.x+.019)/(lady?.040:.043);
  float a=clamp(u,0.,1.);
  float height=(lady?.0127:.0119)+(lady?.0049-age*.005:.0039)*sin(2.664*a)-.005*a*a;
  float breadth=(lady?.00192:.00281)*(.15+.7*(1.-a)+.41*sin(3.14*a));
  float near=1.-smoothstep(-.106,-.069,rest.z);
  float fringe=max(.00065,.53*fwidth(rest.y));
  float stroke=sin(273.*u-1140.*local.y);
  float coverage=(1.-smoothstep(breadth*.4-fringe,breadth+fringe,abs(local.y-height)))*near*
    smoothstep(-.033,.122,u)*(1.-smoothstep(.848,1.035,u));
  c=mix(c,vec3(.017,.008,.006)+age*age*.043,coverage*(.827+.051*stroke));
  float groove=exp(-abs(local.y-.0042-.1*local.x)*823.-pow(abs(local.x)/.0121,4.));
  c*=1.-near*groove*.438;
  c*=1.-near*smoothstep(.034,.064,local.y)*.234;
  float close=1.-smoothstep(.00035,.0015,fwidth(rest.x)+fwidth(rest.y));
  float grain=fract(52.982*fract(dot(floor(rest.xy*3520.),vec2(.06711056,.00583715))));
  c*=1.+close*.076*(grain-.5);
  spec=.621+grain*.071;
}else if(kind==1.){
  c=skin*vec3(1.011,.987,.964);
  spec=.72;
}else if(kind==12.){
  vec2 d=(at-.5)*2.;
  float r=length(d);
  float fibre=sin(48.*atan(d.x,d.y)+sin(55.*r));
  vec3 iris=vec3(.107,.046,.019)*(.94+.26*fibre-.75*d.y);
  iris=mix(vec3(.012,.006,.004),iris,smoothstep(.176,.21,r));
  iris*=1.-smoothstep(.28,.378,r)*.84;
  float fringe=max(.032,min(.12,fwidth(r)));
  c=mix(iris,vec3(.53,.434,.352),smoothstep(.361-fringe,.361+fringe,r));
  c*=.65+.297*(1.-smoothstep(-.13,.17,d.y));
  c+=.027*vec3(.84,.90,1.)*smoothstep(-.04,.14,d.y);
  spec=.265;
}else if(kind==13.){
  // Within the oral surface a shaded ivory band is visible below the
  // upper lip only when the jaw opens. The far corners fall into shadow.
  float side=abs(at.x-.5)*2.;
  float light=(1.-smoothstep(.38,.88,side)) * smoothstep(.09,.48,speech);
  float edge=abs(fract(at.x*6.+.5)-.5);
  float teeth=(1.-smoothstep(.21,.275,at.y+.045*edge+.077*side))*light;
  c=mix(vec3(.057,.009,.012),vec3(.451,.338,.235),teeth*(.92-.17*smoothstep(.39,.496,edge)));
  spec=.48;
}
else if(kind==19.)c=vec3(.55,.113,.083);
else if(kind==20.)c=vec3(.366,.019,.013);
else if(kind==22.){
  c=mix(skin*vec3(.72,.62,.58),vec3(.017,.008,.005),mask);
  spec=.79;
}else if(kind==27.) c=mix(vec3(.181,.079,.055),vec3(.023,.008,.005),mask);
else if(kind==2.||kind==23.){
  float a=6.283185*at.x;
  float w=a+.022*sin(17.*a+4.*at.y)+.0044*sin(34.*a-2.8*at.y);
  float grain=1.-smoothstep(.005,.061,fwidth(a));
  float streaks=grain*(.17*sin(214.*w)+.174*sin(137.*w+1.7*at.y)+.123*sin(74.*w+at.y*5.1));
  float strands=.97+.079*sin(19.*w+1.1*at.y)+streaks*finish.z;
  c=mix(vec3(.024,.014,.008),vec3(.219,.17,.129),mask*mask)*strands;
  if(kind==23.){
    float locks=sin(2161.*rest.x+318.*rest.z+sin(54.*rest.y))*.19+.113*sin(884.*rest.x);
    c=mix(vec3(.022,.012,.007),vec3(.255,.197,.151),mask*mask)*(.98+locks);
  }
  spec=.468+streaks*.14;
}else if(kind==8.||kind==16.||kind==9.){
  c=kind==9.?vec3(.014,.012,.011):kind==8.?vec3(.052,.031,.019):vec3(.152,.055,.022);
  spec=.63;
}else if(kind==10.||kind==26.){c=kind==10.?vec3(.792,.422,.106):vec3(.161,.096,.058);spec=.32;}
else if(kind==11.){c=vec3(.808,.701,.483);spec=.39;}
else if(woven){
  if(kind==6.)c=mix(dye.rgb,vec3(.824,.688,.455),.31);
  if(kind==7.)c=vec3(.805,.693,.507);
  if(kind==14.)c=vec3(.042,.034,.029);
  if(kind==17.)c=mix(edge.rgb,vec3(.741,.459,.176),.42);
  if(kind==18.)c=vec3(.492,.263,.086);
  if(kind==21.)c=edge.rgb*1.19;
  if(kind==24.)c=vec3(.43,.011,.009);
  if(kind==25.)c*=.68;
  if(kind==28.)c=mix(.54*dye.rgb,vec3(.17,.081,.054),.34);
  if(kind==29.)c=mix(dye.rgb,edge.rgb,.33);
  if(kind==30.)c=vec3(.307,.212,.136);
  vec2 p=vec2(rest.x+rest.z*.578,rest.y+.18*rest.z);
  vec3 thread=texture2D(flax,p*2.42).rgb;
  float fine=1.-smoothstep(.0005,.004,fwidth(rest.x)+fwidth(rest.y));
  c*=.79+.48*thread.r+.039*fine*sin(rest.y*2804.+sin(rest.x*3174.)*.64);
  if(kind==15.||kind==21.||kind==17.||kind==29.){
    vec2 cell=vec2(rest.x+rest.z*.713,rest.y)*vec2(18.,22.);
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 uv=fract(cell)-.5;
    float a=atan(uv.y,uv.x), r=length(uv);
    float petals=.182+.04*cos(6.*a);
    float flower=1.-smoothstep(.014,.042,min(abs(r-petals),abs(r-.064)));
    float damask=sin(6.*a+sin(21.*r))*(1.-smoothstep(.12,.4,r));
    c=mix(c*(1.+.083*damask),mix(edge.rgb,vec3(.63,.392,.176),.5),flower*(kind==17.?.63:.159)*(.3+.7*fine));
    spec=.62;
  }
}
diffuseColor.rgb=c*ao;
`
const lighting = `
#include <lights_fragment_end>
if(ceremony>.0){
  vec3 delta=(viewMatrix*vec4(lampTree,1.)).xyz+vViewPosition;
  float range=length(delta);
  vec3 dir=delta/max(.01,range);
  float lambert=max(.0,dot(dir,normal));
  vec3 warm=vec3(1.,.445,.198)*(1.-smoothstep(12.,48.,range))*ceremony;
  reflectedLight.directDiffuse+=warm*diffuseColor.rgb*(1.32*lambert+.15);
  float silk=pow(max(.0,dot(normal,normalize(dir+normalize(vViewPosition)))),23.);
  reflectedLight.directSpecular+=warm*silk*.075;
  vec3 w=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz-lampOrigin;
  if(max(abs(w.x),abs(w.z))<510.&&abs(w.y)<12.){
    vec4 radiance=texture2D(lampField,.5+w.xz/1024.);
    float key=mix(radiance.r,radiance.g,smoothstep(.14,4.,w.y));
    float up=dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.));
    reflectedLight.indirectDiffuse+=ceremony*key*vec3(.596,.346,.138)*diffuseColor.rgb*max(.11,.574+up);
  }
}
float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
if(kind==0.||kind==1.||kind==22.||kind==27.){
  vec3 bounce=vec3(.167,.127,.092)*diffuseColor.rgb;
  reflectedLight.indirectDiffuse+=bounce*(.59+sqrt(max(reflectedLight.indirectDiffuse.r,.0)))*(1.-rim*.77);
  if(kind==0.) {
    // A small warm diffuse contribution softens the terminator at the ear
    // and nose without affecting the cloth, the eye or the specular lobe.
    float trans=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),1.53);
    reflectedLight.indirectDiffuse+=trans*vec3(.121,.054,.032)*diffuseColor.rgb*(1.-.6*ceremony);
    float h=pow(max(0.,dot(normal,normalize(vec3(.416,.61,.703)))),7.);
    reflectedLight.indirectSpecular+=h*vec3(.028,.022,.017)*(1.-.65*ceremony)*ao;
  }
}else if(kind==12.){
  vec2 dd=2.*(at-.5)-vec2(.113,.063);
  float catchlight=exp(-dot(dd,dd)*341.);
  reflectedLight.indirectSpecular+=vec3(1.,.967,.859)*catchlight*.67;
}else if(kind==2.||kind==23.||woven){
  if(kind==2.){
    vec3 h=normalize(normalize(vViewPosition)+normalize(vec3(.76,.96,.12)));
    float gloss=pow(max(0.,dot(normal,h)),7.);
    reflectedLight.indirectSpecular+=gloss*(1.-.6*ceremony)*ao*.057*vec3(1.,.832,.717);
  }
  reflectedLight.indirectSpecular+=(kind==2.?.183:.088)*rim*sqrt(max(vec3(0.),reflectedLight.indirectDiffuse));
}
`
