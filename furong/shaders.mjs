const globals=`
uniform mat4 uVP, uModel, uView, uParams;
#define time uParams[0].x
#define loopT uParams[0].y
#define res uParams[0].zw
#define focus uParams[1].x
#define gust uParams[1].y
#define festival uParams[1].z
#define flash uParams[1].w
#define density uParams[2].x
#define turn uParams[2].y
#define autoplay uParams[2].z
#define fire uParams[2].w
#define eye uParams[3].xyz
#define filmTime uParams[3].w
const float TAU=6.28318530718;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 transform(vec3 p){ return mat3(uModel)*p; }
vec3 crown(vec3 p,bool halo){
 p.y-=9.52;
 if(halo)p.xy=rot(.5*loopT)*p.xy;
 p.xz=rot(.37*sin(loopT*3.0)+.09)*p.xz;
 p.y+=9.52+.033*sin(4.*loopT);
 return p;
}
vec3 blow(vec3 p,float f){
 float wave=.58+.42*sin(2.6*p.y+loopT*5.);
 float m=gust*sq(smoothstep(.68,1.,f))*(.49+.51*wave);
 p.xz=rot(.78*m)*p.xz;
 p+=vec3(sin(f*198.+p.y*.4),sin(57.2*f+loopT*8.)-.26,cos(f*92.))*m*1.77;
 p.xz*=1.+m*.29;
 return p;
}
float dof(vec3 p){return focus*smoothstep(.31,2.13,abs(p.z-2.05));}
`
export const quad=globals+`
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`
export const sky=globals+`
in vec2 uv;out vec4 frag;
float noise(vec2 p){
 vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+1.),q.x),q.y);
}
void main(){
 vec2 st=(uv-.5)*res/density;
 vec2 base=(uVP*vec4(0.,0.,0.,1.)).xy/(uVP*vec4(0.,0.,0.,1.)).w*res*.5/density;
 // The reflection and pool of light follow the cover's off-axis lens.
 float shift=-(uVP[2].x)*res.x*.5/density;
 st.x-=shift;base.x-=shift;
 float pull=smoothstep(21.,31.1,eye.z);
 // Ground and clouds stay anchored to the tree as the phone camera advances.
 st*=eye.z/21.;base*=eye.z/21.;
 vec2 v=st-base;
 float h=v.y;
 vec3 dark=vec3(.002,.0035,.012);
 float cloud=.47*noise(st*.6+5.)+.29*noise(st*1.42)+.16*noise(st*4.78)+.08*noise(st*9.);
 vec3 sky=dark+vec3(.003,.0085,.024)*(.55+cloud);
 sky+=vec3(.006,.027,.052)*exp(-.033*dot(st,st))*(.73+.54*cloud);
 sky+=vec3(.016,.005,.022)*exp(-sq((st.x+1.6)*.22)-sq((h-7.)*.23));
 sky+=vec3(.024,.014,.042)*exp(-sq((h-1.75)*.63)-.017*sq(st.x))*(cloud+.13);
 sky+=festival*vec3(.021,.006,.009)*exp(-sq((st.y-3.)*.36)-sq(st.x*.25));
 vec2 g=vec2(st.x,h*3.8);
 float nf=noise(g*2.)*.3+noise(g*7.4)*.31+noise(g*19.3)*.37;
 vec3 ground=vec3(.004,.008,.022);
 ground+=vec3(.023,.052,.087)*exp(-dot(g,g)*.035)*(.55+nf);
 ground+=vec3(.087,.035,.039)*exp(-dot(g,g)*.054)*nf;
 ground+=vec3(.024,.035,.051)*exp(-sq(h-.45))*.35;
 ground*=.19+.81*smoothstep(.2,3.62,length(g*vec2(1.,.95)));
 ground+=vec3(.039,.022,.012)*exp(-sq(st.x*.68)-sq((h+1.12)*.9))*(.2+nf*2.);
 sky=mix(ground,sky,smoothstep(.12,1.76,h))*.57;
 sky*=.46+.54*smoothstep(.04,.47,length(g*vec2(.9,1.6)));
 float haze=exp(-sq((h-.19)*2.1)-sq(st.x*.35));
 sky+=haze*vec3(.02,.027,.039)*(.35+.64*nf);
 if(pull>.001){
   float veil=exp(-sq((st.y-3.2+.32*st.x+.86*cloud)/4.65));
   sky+=pull*(.39+.61*cloud)*veil*mix(vec3(.022,.006,.047),vec3(.004,.034,.070),smoothstep(-6.,5.,st.x));
   // Fragments of warm reflected light below the tree, broken up by the snow.
   float pool=exp(-sq(st.x/(1.8+.16*abs(h)))-sq((h+2.45)/3.65));
   float shine=pow(sat(nf+.12),3.);
   sky+=pull*(vec3(.149,.071,.028)*shine*pool+vec3(.007,.014,.036)*nf*exp(-sq((h+1.6)/5.)));
 }
 frag=vec4(sky,0.);
}`
export const leaf=globals+`
layout(location=0) in vec4 a;
layout(location=1) in vec4 shade;layout(location=2) in vec3 anchor;
out vec3 lt;out float unfocused;
void main(){
 vec3 p=transform(a.xyz);
 float tip=shade.w;
 p.x+=tip*.007*sin(p.z*3.1+p.y*2.1+4.*loopT);
 if(gust>.001&&a.w>.68){
   float v=gust*sq(smoothstep(.68,1.,a.w));
   vec3 te=transform(anchor);
   p=blow(te,a.w)+(p-te)*exp(-8.04*v);
 }
 vec3 d=normalize(vec3(p.x+.01,1.,p.z+.015));
 float fill=.47+.65*max(0.,dot(d,vec3(-.62,.64,.48)));
 float side=smoothstep(.42,1.,abs(d.x));
 float k=sq(sq(sat(sin(a.w*170.+7.*loopT+p.y))));
 lt=shade.rgb*(vec3(.87,.90,.95)*fill+vec3(.06,.27,.36)*side);
 lt+=vec3(.001,.003,.006)*(.54+tip);
 lt+=vec3(.013,.05,.063)*side*tip;
 lt+=k*tip*tip*vec3(.016,.023,.032);
 lt+=vec3(.041,.033,.011)*festival*tip*(.19+.28*k);
 lt+=vec3(.024,.044,.073)*gust*tip*a.w;
 gl_Position=uVP*vec4(p,1.);unfocused=dof(p);
}`
export const leafFrag=`
in vec3 lt;in float unfocused;out vec4 frag;
void main(){frag=vec4(lt,unfocused);}`
export const obj=globals+`
layout(location=0) in vec3 pos;layout(location=1) in vec3 norm;
layout(location=2) in vec3 col;layout(location=3) in vec3 info;
out vec3 P;out vec3 N;out vec3 albedo;flat out vec3 mat;
void main(){
 vec3 p=transform(pos);N=transform(norm);mat=info;albedo=col;
 if(info.z>5.5){
   p=crown(pos,info.z<6.5);
   N=crown(pos+norm,info.z<6.5)-p;
 }
 P=p;gl_Position=uVP*vec4(p,1.);
}`
export const objFrag=globals+`
in vec3 P;in vec3 N;in vec3 albedo;flat in vec3 mat;
out vec4 frag;
float lobe(vec3 n,vec3 dir,float sharp){return pow(max(0.,dot(n,normalize(dir))),sharp);}
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 if(dot(n,v)<0.)n=-n;
 vec3 h=reflect(-v,n);
 float edge=pow(1.-max(0.,dot(n,v)),2.66);
 float m=mat.x,r=mat.y;
 int kind=int(mat.z+.5);
 float facing=dot(n,normalize(vec3(-.53,.81,.49)));
 float k=sat(.49+.68*facing);
 vec3 diff=vec3(.115,.14,.186)+vec3(1.,.855,.71)*k+vec3(.063,.29,.37)*sat(n.x+.04);
 diff+=vec3(.26,.075,.09)*max(0.,-n.y);
 vec3 tint=mix(vec3(1.),albedo,.84*m);
 vec3 spec=vec3(.32,.66,1.)*lobe(h,vec3(1.,.5,-.84),6.)*.91;
 spec+=vec3(2.9,2.1,1.4)*lobe(h,vec3(-.72,.7,.4),17.+130.*(1.-r));
 spec+=vec3(1.55,.54,.28)*lobe(h,vec3(.52,-.54,.22),31.);
 spec+=vec3(1.,.56,.2)*lobe(h,vec3(-.8,-.23,-.66),48.);
 spec+=vec3(.18,.23,.37)*pow(sat(h.y),3.);
 float ae=atan(h.x,h.z);
 float spark=smoothstep(.85,.999,sin(10.*ae+3.*h.y)*sin(h.y*14.-ae*3.));
 spec+=vec3(2.6,1.44,.42)*spark*(.15+.85*m);
 vec3 color=albedo*diff*(1.-.41*m)+spec*tint*(.28+m)*max(.09,1.-r);
 color+=edge*(vec3(.095,.13,.17)+tint*.33);
 if(kind==1){
  color=albedo*(.067+.14*k+.42*lobe(n,vec3(.12,-.67,.61),6.));
  float arc=exp(-sq((h.y-.45-h.x*.17)/.092))*(.51+.49*sin(ae*4.));
  color+=tint*(vec3(.22,.25,.3)*arc+spec*.54)+edge*(albedo*.54+vec3(.14,.17,.19));
  color+=vec3(.92,.65,.32)*spark*(.21+.7*abs(h.y));
  color+=vec3(1.55,1.45,1.29)*lobe(h,vec3(-.41,.89,.14),48.);
  color+=vec3(.41,.49,.5)*lobe(h,vec3(.83,.8,.28),94.);
 }else if(kind==2){
  color=albedo*pow(diff,vec3(1.36))*.76+spec*tint*(.092+.43*m)*(1.-r)+edge*vec3(.12,.13,.14);
 }else if(kind==3){
  color=albedo*(.076+.55*pow(diff,vec3(2.4)))+edge*vec3(.46,.17,.091)+.087*spec;
  color+=(.027+festival*.15)*albedo;
 }else if(kind==4){
  color+=albedo*.85;
 }else if(kind==5){
  float bark=.57+.42*hash(floor(vec2(atan(P.z,P.x)*30.,P.y*6.)));
  color=albedo*(.19+.56*k)*bark+vec3(.004,.008,.011);
  color+=vec3(.075,.031,.008)*exp(-2.*P.y)*bark;
  color*=.18+.82*smoothstep(0.,.12,P.y);
 }else if(kind>=6){
  color=albedo*(.32+.96*k+.38*sin(P.x*5.+loopT*4.)+festival*.73)+spec*.47;
  if(kind==7) color+=albedo*(.93+flash*2.5);
 }
 frag=vec4(color,dof(P));
}`
export const spark=globals+`
layout(location=0) in vec4 pos;
layout(location=1) in vec4 hue;
layout(location=2) in vec4 info;
out vec3 tint;flat out int kind;out float blurSize;
void main(){
 vec3 p=pos.xyz;float size=pos.w;
 kind=int(info.x+.5);
 float seed=info.y,rand=info.z;
 float tw=.5+.5*sin(seed*344.+loopT*(6.+floor(10.*seed)));
 float amp=hue.w;
 if(kind<=3){
   p=transform(p);
   if(kind==3)p=blow(p,seed);
   amp*=mix(.32,1.27,tw)+festival*.81;
   if(kind==1){amp*=sq(sq(tw));size*=.55+.67*tw;}
   if(kind==3)amp*=.13+sq(sq(tw))*1.55;
 }else if(kind<=6){
   p=crown(p,false);
   size*=1.+.46*flash;
   amp*=(.85+.24*tw)*(1.+flash*1.3);
 }else if(kind==13){
   p=blow(transform(p),seed);amp*=gust*gust*(.17+1.14*tw);size*=1.13;
 }else if(kind==18){
   float t=fire>.001?(1.-fire)*2.75+.29:(time-16.28);
#ifdef FINALE
   t=filmTime-16.72;
   if(t>1.68)t=1.68;
#endif
   float unfurl=smoothstep(0.,1.68,t);
   float scatter=smoothstep(1.83,3.96,t);
   float a=loopT*.5 +p.z*TAU*.25 -1.74*unfurl-1.18*scatter+p.x*1.19;
   float d=.55+.874*unfurl+1.48*scatter+p.y*unfurl;
   p=vec3(sin(a)*d,cos(a)*d+9.52,-.52);
   p+=vec3(sin(seed*123.),cos(seed*123.),1.)*(.013+scatter*.68);
   amp*=unfurl*(1.-scatter)*(.24+.88*tw);
   size*=.80+.49*tw;
   if(rand<.5)amp*=unfurl*unfurl; if(autoplay<.01&&fire<.001)amp=0.;
 }else if(kind==7||kind==8||kind>=14){
   float u=p.x;
   if(kind>=16){u=fract((p.x+6.*loopT/TAU-.13)/3.);p.yz=vec2(0.);}
   float l=sin(u*43.+loopT*3.);
   float y=1.23+7.63*u;
   float a=3.31*TAU*u+turn+.36*sin(loopT)+2.93;
   float d=.232+3.39*pow(1.-u,.87)+.305*sin(u*3.14159)+.034*sin(a*2.+loopT);
   float w=(.168-.091*u)*(1.+.37*gust);
   float sine=sin(u*37.+loopT*4.);
   float j=(seed>.62?.69:-.35);
   float rad=d*(1.+.11*gust)+(p.y+.68*l*j)*w;
   p=vec3(sin(a)*rad,y+(p.z+.83*j*sine)*w+.089*sin(a*2.+1.8)+.24*gust*sin(a*3.),cos(a)*rad);
   float travel=fract(u*3.-loopT*6./TAU+.13);
   if(kind==14||kind==15){
     p.y+=.032*(rand-1.)*sin(u*33.+loopT*2.);tw=.8;
   }
   float sweep=exp(-14.*travel)+exp(-65.*(1.-travel));
   float pulse=exp(-sq(10.*(u-(time-14.95)/3.06)))*autoplay;
   amp*=.125+(.19+.55*sweep)*tw+.18*sweep+festival*.046+pulse*.38;
   amp*=.46+.54*smoothstep(-.3,.6,cos(a));
   amp*=smoothstep(0.,.045,u)*smoothstep(0.,.042,1.-u);
   size*=.72+.32*tw+.61*sweep+.23*pulse;
   if(kind==8)amp*=sq(sq(tw))*(.89+.78*sweep);
   if(kind==15){amp*=.96;size*=1.24;}
   if(kind>=16){ amp*=1.05*smoothstep(-.2,.5,cos(a));size*=.81;}
   if(kind==14)amp*=.62;
 }else if(kind==9){
   amp*=.1+sq(tw)*.9;
   if(info.w>.5)amp*=smoothstep(21.,30.,eye.z);
   amp*=smoothstep(.38,2.81,length(p.xz));
   p.y+=.082*tw;
 }else if(kind==10){
   float pull=smoothstep(21.,30.,eye.z);
   if(info.w>.5){
     amp*=pull;
     size*=1.27;
   }else{
     size*=1.+.43*pull;
     amp*=1.+.27*pull;
   }
   float y=fract(p.y-loopT/TAU*(1.+floor(2.38*rand)));
   p.y=y*17.;
   p.x+=.71*sin(seed*347.+2.*loopT+y*5.)+.23*cos(3.*loopT+rand*25.);
   p.z+=.52*sin(loopT*2.+seed*13.);
   amp*=(.37+.61*tw)*smoothstep(.0,.7,p.y)*smoothstep(.0,1.3,17.-p.y);
   if(p.z>7.){
     float defocus=smoothstep(7.,12.,p.z);
     size*=1.+1.77*defocus;
     amp*=1.-.47*defocus;
   }
 }else if(kind==11){
   amp*=.5+.43*tw;p.y+=.11*sin(loopT*2.+seed*15.);
 }else if(kind==12){
   float t=(time-17.88)*autoplay-.21*seed;
   if(fire>.001)t=(1.-fire)*3.-.18*seed;
#ifdef FINALE
   float pulseT=clamp((filmTime-17.998)/.402,0.,1.);
   t=.385*(1.-sq(1.-pulseT))-.21*seed;
   amp*=.84*(1.-smoothstep(18.42,19.51,filmTime));
#endif
   float speed=.95+2.68*rand;
   float progress=max(0.,t);
   p*=speed*(1.-exp(-1.48*progress));
   p.y+=9.49-.52*progress*progress;
   p.x+=.26*progress*sin(seed*12.+loopT);
   amp*=.62*smoothstep(0.,.17,t)*(1.-smoothstep(.42+seed,2.52+seed,t))*(.35+.73*tw);
   if(amp<.001)p=vec3(1234.);
 }
 gl_Position=uVP*vec4(p,1.);
 float scale=density*21./max(.01,gl_Position.w);
 float w=size*scale;
 blurSize=smoothstep(.24,1.7,abs(p.z-2.02))*focus;
 if(kind==0||kind==4||kind==17){ w*=4.7; }
 if(kind==3||kind==7||kind==9||kind==10||kind==12||kind==13||kind==14||kind==18){
   w*=1.38;float orig=w;w+=blurSize*res.y*.0025;
   amp*=min(1.,sq(orig/max(1.27,w)));
 }
 gl_PointSize=clamp(w,1.35,680.);
 tint=hue.rgb*amp;
}`
export const sparkFrag=`
in vec3 tint;flat in int kind;in float blurSize;
out vec4 frag;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;float d=dot(uv,uv);
 if(d>=1.)discard;
 float v=0.;
 if(kind==0||kind==4||kind==17){
   v=.86*exp(-89.*d)+.14*exp(-14.*d)+.023*exp(-3.6*d);
 }else if(kind==1||kind==5||kind==8||kind==16){
   vec2 q=abs(uv);
   float line=kind==5?.011:.035;
   v=exp(-89.*d)+.63*exp(-min(q.x,q.y)/line)*pow(1.-sqrt(d),1.88);
   v+=.28*exp(-abs(q.x-q.y)/(line*.78))*pow(1.-sqrt(d),4.5);
   if(kind==5)v+=.23*exp(-q.y/.004)*pow(1.-q.x,1.57);
 }else if(kind==6)v=exp(-4.4*d)*.72;
 else if(kind==11)v=.7*(1.-smoothstep(.41,1.,d));
 else if(kind==10)v=exp(-3.7*d);
 else v=exp(-3.4*d)+.12*(1.-smoothstep(.54,1.,d));
 frag=vec4(tint*v,0.*blurSize);
}`
export function blur(i){
 const s=i%2===0?'1.,0.':'0.,1.', tex='tex'+i
 return globals+`
 in vec2 uv;out vec4 frag;uniform sampler2D ${tex};
 void main(){
  vec2 px=vec2(${s})/vec2(textureSize(${tex},0))*${[1.5,1,2,1.12,2.8,1.52][i].toFixed(3)};
  vec3 c=vec3(0.);float sum=0.;
  for(int k=-5;k<=5;++k){
    float w=exp(-float(k*k)*.101);
    vec3 s=texture(${tex},uv+float(k)*px).rgb;
    ${i===0?'s*=smoothstep(.60,1.78,max(s.r,max(s.g,s.b)));':''}
    c+=w*s;sum+=w;
  }
  frag=vec4(c/sum,1.);
 }`
}
export const finish=globals+`
in vec2 uv;out vec4 frag;
uniform sampler2D tex0,tex2,tex4,tex6;
uniform vec4 uTouch;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec4 scene=texture(tex0,uv);
 vec3 color=scene.rgb;
 if(scene.a>.025&&focus>.015){
  float total=1.;
  for(int i=1;i<=18;i++){
    float a=2.39996*float(i);
    vec2 d=vec2(cos(a),sin(a))*sqrt(float(i))*.00078*res.y/res;
    vec4 val=texture(tex0,uv+d*scene.a);
    color+=val.rgb;
    total+=1.;
  }
  color/=total;
 }
 vec3 tight=texture(tex2,uv).rgb;
 vec3 wide=texture(tex4,uv).rgb;
 vec3 glow=texture(tex6,uv).rgb;
 color+=.235*tight+.211*wide+.438*glow;
 // A narrow light front travels across the actual needles and ornament highlights.
 if(uTouch.w>.5){
   float d=length((uv-uTouch.xy)*res)/min(res.x,res.y);
   float pulse=exp(-sq((d-uTouch.z*.76)*14.))*(1.-smoothstep(.07,.86,uTouch.z));
   vec3 hue=uTouch.w==2.?vec3(1.0,.38,.44):(uTouch.w==3.?vec3(.26,.78,1.0):vec3(1.,.68,.29));
   color+=pulse*hue*(.014+color*1.75+.11*tight);
 }
 vec2 v=(uv-.5)*vec2(1.06,1.09);
 color*=1.-.53*dot(v,v);
#ifdef FINALE
 // A rising wave runs up the existing lights on the rolled chord.
 vec4 starPos=uVP*vec4(0.,9.52,.18,1.);
 vec2 starUV=.5+.5*starPos.xy/starPos.w;
 vec2 q=(uv-starUV)*res/res.y;
 float d=length(q);
 float ring=smoothstep(17.92,18.40,filmTime);
 float front=mix(.13,starUV.y,clamp((filmTime-17.92)/.48,0.,1.));
 float sweep=exp(-sq((uv.y-front)/.10))*smoothstep(17.90,18.04,filmTime)*(1.-smoothstep(18.4,18.63,filmTime));
 float note=exp(-sq((filmTime-18.406)/(filmTime<18.406?.066:.29)));
 float tail=1.-smoothstep(18.43,19.52,filmTime);
 color+=color*vec3(.96,.73,.37)*sweep+(.12*tight+.05*wide)*ring*tail;
 vec2 ray=abs(q);
 float beam=mix(.0023,.00048,smoothstep(.05,.23,d));
 float rays=exp(-ray.y/beam-ray.x/.091)+exp(-ray.x/beam-ray.y/.078);
 rays+=.062*(exp(-ray.y/.012-ray.x/.063)+exp(-ray.x/.013-ray.y/.068));
 vec2 diag=abs(rot(.785398)*q);
 rays+=.37*(exp(-diag.y/.0013-diag.x/.043)+exp(-diag.x/.0013-diag.y/.043));
 rays*=1.-smoothstep(.08,.224,d);
 color+=vec3(1.,.73,.36)*note*(1.10*rays+.076*exp(-sq(d/.103)));
#endif
 color=pow(film(color*1.1),vec3(.465));
 color+=vec3(.003,.004,.012)+(hash(gl_FragCoord.xy)-.5)*.008;
#ifdef FINALE
 // The crown holds a little longer than the blue of the sky.
 float hold=exp(-sq(d/.084));
 float fade=smoothstep(19.16+.35*hold,20.43+.07*hold,filmTime);
 color*=1.-fade;
#endif
 frag=vec4(color,1.);
}`
