// The phone starts further back in the snow, on the same curve as the end
// of the 24-second loop. Gestures can adjust framing throughout the tour.
const smooth=(a,b,t)=>{
  const v=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return v*v*(3-2*v)
}

export function phoneView(width,height,touch){
  return width<600 || (touch && Math.min(width,height)<1000)
}

export function viewSize(width,height){
  const portrait=height>=width
  const small=portrait&&height<710
  return {minSpan:portrait?(small?16.85:15.55):13.35,offset:small?-.31:portrait?-.12:0}
}

// The cover reserves space for the address and the wish. Keep this breakpoint
// paired with card.css. Coordinates are fractions of the viewport from top left.
export function cardView(width,height){
  const aspect=width/height
  return aspect>1.1
    ? {x:.71,y:.5,span:Math.max(12.95,16/aspect)}
    : {x:.5,y:.475,span:Math.max(height<680?22:20.4,8.9/aspect)}
}

// The tree runs from y=0 to y=10.14. In a wide shot keep the aim near
// the middle. As the visible height shrinks, allow travel along the tree
// while keeping the ground and the crown near the edges of a close-up.
export function limitLift(value,zoom,span,offset=0){
  const margin=Math.max(1.25,Math.min(4.4,.42*span/zoom))
  const center=4.97+offset
  return Math.max(margin-center,Math.min(10.14-margin-center,value))
}

export function liteZoom(t,auto){
  return 1+.44*auto*Math.sin(t*Math.PI/24)**2
}

export function approach(t){
  return 1-smooth(0,4.64,t)+smooth(19.36,24,t)
}

export function camera(t,c={}){
  const {auto=1,mobile=false,zoom=1,offset=0}=c
  const u=(c.viewTime??t)*Math.PI/12
  const gust=Math.max(c.breeze??0,auto*smooth(11.8,13.95,t)*smooth(16.7,14,t))
  const close=auto*smooth(3.2,7.9,t)*smooth(12.8,8.35,t)
  const back=mobile?auto*approach(t):0
  // Keep the original breathing motion out of the first and last frames.
  const base=1+.025*Math.sin(3*u)+.034*gust
  const full=base+back*(.48-.025*Math.sin(3*u))
  const scale=(full+(.322-full)*close)/zoom
  // Blend a real dolly and an optical zoom across the full-tree framing,
  // matching velocity at both ends to avoid a hitch in the foreground.
  const blend=Math.min(1,Math.max(0,(scale-1)/.16))
  const distance=mobile?Math.min(1.55,1+.16*blend*blend*(2-blend)+Math.max(0,scale-1.16)):1
  const y=(c.lift??0)+close*(.13-offset+.50*Math.tanh((t-8)*.9))
  const pan=.11*close*Math.sin((t-8)*.9)+(c.pan??0)
  const pitch=-1.6*close+(c.orbit??0)
  // Orbit the existing focus on the trunk. Preserve the lens and radius so
  // a vertical drag changes perspective without shifting or zooming the tree.
  const aimY=4.97+y+offset+.095*Math.sin(u*2)
  const rise=1.15+.47*Math.sin(u)+pitch+.8*(distance-1)
  const depth=21*distance,radius=Math.hypot(rise,depth)
  const resting=Math.atan2(rise,depth)
  // Keep the eye above the snow even when zoomed in on a low ornament.
  const low=Math.max(-Math.PI/18,Math.asin((1.1-aimY)/radius))
  const angle=Math.max(low,Math.min(Math.PI/6,resting+(c.tilt??0)))
  return {scale,base,close,gust,distance,y,pan,pitch,aimY,tilt:angle-resting,
    eyeY:radius*Math.sin(angle),eyeZ:radius*Math.cos(angle)}
}
