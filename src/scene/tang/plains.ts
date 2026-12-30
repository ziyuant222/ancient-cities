// A continuous landscape around the walls. Land use and the winding
// watercourses are scenery, not a reconstruction of cadastral boundaries.
// Use the same field and haze on the playable surface and on the distant
// mountain mesh so the seam remains invisible even in a high plan view.
export const countryside = `
 float daleRand(vec2 v){
   vec3 p=fract(vec3(v.xyx)*.1031);
   p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }
 float daleNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(daleRand(i),daleRand(i+vec2(1,0)),f.x),mix(daleRand(i+vec2(0,1)),daleRand(i+1.),f.x),f.y);
 }
 float outsideWall(vec2 p){
   float rect=max(abs(p.x)-4861.,max(-p.y-3200.,p.y-5452.));
   float east=p.y< -4250.?2568.+(5456.+p.y)*.195:3107.;
   float palace=max(max(1433.-p.x,p.x-east),max(-5456.-p.y,p.y+3200.));
   return smoothstep(12.,139.,min(rect,palace));
 }
 vec3 valley(vec3 loc,vec3 haze,float nightfall){
   vec2 p=loc.xz;
   float dist=length(cameraPosition-loc);
   float lo=daleNoise(p*.00056);
   float ridges=daleNoise(p*.0026);
   float hue=daleNoise(p*.0087);
   float patches=daleNoise(p*.0218);
   float dirt=daleNoise(p*.111);
   float flecks=daleNoise(p*.2781);
   float north=(1.-smoothstep(-4380.,-3416.,p.y))*(1.-smoothstep(6011.,9120.,abs(p.x)))*smoothstep(-13600.,-11150.,p.y);
   vec2 q=mat2(.9968,.08,-.08,.9968)*(p+vec2(11.*hue+89.*lo,23.*ridges-62.*lo));
   vec2 district=floor(q/vec2(750.,590.));
   vec2 u=(q+vec2(338.,179.)*daleRand(district))/mix(vec2(97.,184.),vec2(201.,68.),step(.53,daleRand(district)));
   float field=daleRand(floor(u));
   vec2 boundary=abs(fract(u)-.5);
   float seam=smoothstep(.455,.499,max(boundary.x,boundary.y));
   vec3 crop=mix(vec3(.061,.095,.037),vec3(.284,.199,.089),smoothstep(.08,.82,field*.732+hue*.268));
   vec3 woods=mix(vec3(.018,.044,.017),vec3(.145,.164,.066),ridges*.52+hue*.48);
   float clump=smoothstep(.144,.576,(lo*.392+ridges*.37+hue*.22+patches*.32+.174*flecks)-.41+.301*north);
   vec3 fieldColor=mix(crop*(1.-seam*.37),woods,max(clump,north*.78));
   fieldColor*=.413+.397*dirt+.373*flecks+.481*patches;
   float shin=daleNoise(p*.0132);
   // A far, winding alluvial channel along the northern plain. This is
   // beyond the walking boundary, with no simulated ferry or ford.
   float drift=667.*sin(p.x*.00043)+298.*sin(p.x*.00102-.21)+173.*ridges+57.*hue;
   float braid=abs(p.y+12454.+drift);
   float channel=118.+(lo-.385)*174.+64.*shin;
   vec3 flats=mix(vec3(.258,.217,.159),vec3(.113,.136,.069),patches);
   fieldColor=mix(fieldColor,flats,1.-smoothstep(channel,channel+39.+341.*ridges,braid));
   fieldColor=mix(fieldColor,vec3(.063,.131,.126)*(.79+.42*shin),1.-smoothstep(channel-15.,channel+24.,braid));
   // Roads fan out beyond the side gates and disappear into the fields.
   float south=min(abs(p.x),abs(abs(p.x)-1460.));
   float west=min(abs(p.y-431.7),min(abs(p.y+1470.),abs(p.y-2688.)));
   float road=min(p.y>5450.?south:900.,abs(p.x)>4861.?west:900.);
   float reach=max(p.y-5450.,abs(p.x)-4861.);
   float path=(1.-smoothstep(10.,21.,road+6.*hue+reach*.086*(ridges-.4)))*(1.-smoothstep(840.,2844.,reach));
   fieldColor=mix(fieldColor,vec3(.306,.222,.131)*(.773+.37*dirt),path);
   fieldColor*=vec3(1.,1.,1.)-vec3(.946,.913,.829)*nightfall;
   float lowFog=1.-exp(-pow(dist/(1292.+max(0.,cameraPosition.y)*3.33),2.));
   // A second layer of haze along the foot of the range keeps the
   // cultivated plain readable below the hills on a clear afternoon.
   float base=smoothstep(5440.,13577.,p.y)*smoothstep(440.,2350.,dist);
   float hills=base*(1.-smoothstep(3000.,12770.,cameraPosition.y));
   float hazeCover=.912+.045*lo+.029*ridges;
   vec3 lowAir=mix(haze,haze*vec3(.808,.915,1.069),.56*hills);
   return mix(fieldColor,lowAir,clamp(lowFog*(1.-hills*(1.-hazeCover)),.0,1.));
 }
`
