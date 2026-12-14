// Pure project edits. The original project is never mutated.
export function applyGeometry(design, id, geometry, dimensions) {
  const valid=(p,w,h)=>Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h;
  if (!valid(geometry.center,454,454)||!valid(geometry.pivot,dimensions.width,dimensions.height)) throw new RangeError('Coordinates outside canvas or image');
  const next=structuredClone(design);
  const main=next.hands.find(h=>'main-'+h.kind===id);
  if(main){main.target={...geometry.center};main.pivot={...geometry.pivot};return next;}
  const sub=(next.subdials??[]).find(h=>'sub-'+h.kind===id);
  if(!sub)throw new Error('Unknown layer');
  sub.center={...geometry.center};sub.pivot={...geometry.pivot};
  return next;
}
