import * as T from 'three';

// A little enamel charm. Origin at the centre of the toy, excluding its bail.
export function panda() {
  const g = new T.Group();
  const vec = (...a) => new T.Vector3(...a);
  const coat = (color, roughness=.33, metalness=.04) =>
    new T.MeshStandardMaterial({color, roughness, metalness});
  const cream = coat(0xfff4df), ivory = coat(0xfffbea,.39), ink = coat(0x151524,.29),
    patch = coat(0x242131,.40), onyx = coat(0x080615,.14,.12), glint = coat(0xffffff,.20),
    paw = coat(0x915965,.41), rose = coat(0xff9189,.46), vermilion = coat(0xda193e,.31),
    red = coat(0xa60732,.35), gold = coat(0xffbe53,.21,.82), jade = coat(0x0cc390,.30),
    green = coat(0x00876d,.34), lime = coat(0x99e36a,.36);
  const add = (geo, mat, at=[0,0,0]) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(...at);
    g.add(mesh);
    return mesh;
  };
  const oval = (mat, at, radii, u=18, v=12) => {
    const m = add(new T.SphereGeometry(1,u,v),mat,at);
    m.scale.set(...radii);
    return m;
  };
  // Warp the sphere on its tangent plane to keep seamless, smooth highlights.
  function sculpt(mat, map, u=20, v=12) {
    const geo = new T.SphereGeometry(1,u,v);
    const {position:p, normal:n} = geo.attributes;
    for (let i=0; i<p.count; i++) {
      const a = vec().fromBufferAttribute(p,i);
      const t = a.clone().cross(Math.abs(a.y)>.9? vec(1,0,0) : vec(0,1,0)).normalize();
      const b = a.clone().cross(t);
      const f = (d,s) => map(...a.clone().addScaledVector(d,s).normalize().toArray());
      const diff = d => f(d,.001).sub(f(d,-.001));
      n.setXYZ(i,...diff(t).cross(diff(b)).normalize().toArray());
      p.setXYZ(i,...map(...a.toArray()).toArray());
    }
    return add(geo,mat);
  }
  function thread(mat, pts, r, seg=12, sides=7) {
    const path = new T.CatmullRomCurve3(pts.map(p=>vec(...p)));
    return add(new T.TubeGeometry(path,seg,r,sides,false),mat);
  }
  function capsule(mat,a,b,r) {
    const dir = vec(...b).sub(vec(...a));
    const m=oval(mat,vec(...a).lerp(vec(...b),.5).toArray(),[r,dir.length()*.5+r*.77,r]);
    m.quaternion.setFromUnitVectors(vec(0,1,0),dir.normalize());
    return m;
  }
  // Round cheeks; the black eye markings and blush follow the curved face.
  const face = (x,y) => .30*Math.sqrt(Math.max(.001,1-(x/(.374*(1-.11*y/.293)))**2-(y/.293)**2));
  sculpt(cream, (x,y,z)=>vec(x*.374*(1-.11*y),y*.293,z*.30),36,24);
  for(const s of [-1,1]) {
    oval(ink,[s*.257,.209,-.04],[.122,.121,.089],22,14);
    oval(patch,[s*.264,.213,.004],[.090,.088,.052],16,10);
    const mark=(mat,cx,cy,w,h,depth,roll,u,v) => sculpt(mat,(x,y,z)=>{
      x*=s;
      const X=s*(cx+x*w*Math.cos(roll)-y*h*Math.sin(roll));
      const Y=cy+x*w*Math.sin(roll)+y*h*Math.cos(roll);
      return vec(X,Y,face(X,Y)+z*depth-.003);
    },u,v);
    mark(patch,.143,-.006,.078,.113,.021,.56,24,14);
    mark(rose,.229,-.095,.056,.026,.009,.12,16,10);
    const x=s*.119, z=face(x,.008)+.020;
    oval(onyx,[x,.008,z],[.043,.050,.029]).rotation.y=s*.30;
    oval(glint,[x-.012,.026,z+.026+s*.003],[.0123,.0123,.0069],12,8);
    oval(glint,[x+.012,-.003,z+.027-s*.004],[.0052,.0052,.0038],8,6);
  }
  oval(ivory,[0,-.084,.282],[.111,.068,.047],24,14);
  sculpt(onyx,(x,y,z)=>vec(.036*x*(1+.30*y),-.056+y*.021,.327+z*.016),18,10);
  thread(onyx,[[-.053,-.084,.319],[-.042,-.096,.324],[-.023,-.101,.328],[0,-.089,.329],
    [.023,-.101,.328],[.042,-.096,.324],[.053,-.084,.319]],.0052,24);
  thread(onyx,[[0,-.059,.332],[0,-.074,.331],[0,-.090,.329]],.0047,4);
  for(const mesh of g.children) {
    mesh.applyMatrix4(new T.Matrix4().makeRotationZ(-.087));
    mesh.position.y+=.147;
  }
  // Seated body with a tiny tail, boot-shaped feet and soft paw pads.
  oval(cream,[0,-.262,.002],[.243,.220,.211],26,16);
  oval(ivory,[0,-.348,-.185],[.077,.077,.076],16,10);
  for(const s of [-1,1]) {
    oval(ink,[s*.160,-.390,.138],[.112,.111,.131],20,13).rotation.z=-s*.19;
    oval(paw,[s*.160,-.416,.256],[.050,.039,.015],16,10);
    for(let i=-1;i<=1;i++)
      oval(paw,[s*.160+i*.039,-.355-i*i*.013,.258-i*i*.004],[.015,.018,.009],10,7);
    const hand=s<0?[-.081,-.280,.280]:[.151,-.211,.278];
    capsule(ink,[s*.200,-.183,.073],hand,.080);
    oval(ink,hand,[.084,.080,.074],18,12);
  }
  // Silk scarf, fine piping, enamel rosette and tassels.
  const band=(mat,y,r,sides)=>{
    const m=add(new T.TorusGeometry(.218,r,sides,36),mat,[0,y,0]);
    m.rotation.x=Math.PI/2;
    m.scale.y=.929;
    return m;
  };
  band(vermilion,-.126,.060,14);
  band(gold,-.157,.005,6).scale.set(1.232,1.147,1);
  band(red,-.095,.008,6).scale.set(1.224,1.136,1);
  capsule(red,[-.169,-.134,.177],[-.290,-.275,.124],.041);
  for(let i=-1;i<=1;i++) {
    const m=oval(i===0?gold:vermilion,[-.294+i*.021,-.296-i*.013,.127],[.013,.035,.014],10,7);
    m.rotation.z=-.54;
  }
  oval(vermilion,[-.159,-.135,.199],[.062,.058,.038],16,10);
  for(let i=0;i<5;i++) {
    const a=i*2*Math.PI/5;
    const m=oval(gold,[-.159+.022*Math.sin(a),-.135+.022*Math.cos(a),.236],[.009,.016,.005],10,7);
    m.rotation.z=-a;
  }
  oval(gold,[-.159,-.135,.239],[.009,.009,.007],10,7);
  // One jointed bamboo stem threaded between the paws; folded, tapered blades.
  const stem = thread(green,[[-.234,-.321,.233],[-.070,-.281,.244],[.140,-.190,.231],[.291,-.065,.246]],.014,18,10).geometry.parameters.path;
  for(const t of [.055,.50,.89,.995]) {
    const m=oval(lime,stem.getPoint(t).toArray(),[.017,.009,.017],12,8);
    m.quaternion.setFromUnitVectors(vec(0,1,0),stem.getTangent(t));
  }
  function blade(mat,base,tip,bend,width) {
    const d=vec(...tip).sub(vec(...base)), side=vec(-d.y,d.x,0).normalize();
    const spine=t=>vec(...base).addScaledVector(d,t).addScaledVector(side,4*t*(1-t)*bend);
    sculpt(mat,(x,y,z)=>{
      const t=.5+.5*y;
      const v=spine(t).addScaledVector(side,-width*x*(1-y*y*.74));
      v.z += z*.008-.018*x*x;
      return v;
    },12,12);
  }
  blade(jade,[.247,-.105,.243],[.465,-.163,.180],.044,.036);
  blade(green,[.287,-.065,.241],[.303,.125,.152],-.031,.034);
  blade(jade,[.283,-.068,.246],[.466,.038,.198],.035,.040);
  // Bail centre lies on the suspension axis.
  oval(gold,[0,.443,0],[.042,.022,.037],16,9);
  add(new T.TorusGeometry(.045,.0105,10,26),gold,[0,.49,0]);
  return g;
}
