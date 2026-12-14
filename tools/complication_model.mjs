export function angleFor(source, state) {
  const { hour, minute, second, battery, stepsGoalPercent } = state;
  const value = {hour, minute, second, battery, stepsGoalPercent}[source];
  const max = {hour:23, minute:59, second:59, battery:100, stepsGoalPercent:100}[source];
  if (!Number.isInteger(value) || max === undefined || value < 0 || value > max) throw new RangeError(`Invalid ${source}`);
  if (source === 'hour') return (hour % 12) * 30 + minute / 2 + second / 120;
  if (source === 'minute') return minute * 6 + second / 10;
  if (source === 'second') return second * 6;
  return value * 3.6;
}

export function buildLayers(design) {
  if (design.canvas?.width !== 454 || design.canvas?.height !== 454) throw new Error('Expected 454x454 canvas');
  const layers = design.hands.map(h => ({id: `main-${h.kind}`, source:h.kind, path:h.path, center:h.target, pivot:h.pivot, width:h.width,height:h.height}));
  const sources = {seconds:'second', battery:'battery', steps:'stepsGoalPercent'};
  for (const sub of design.subdials ?? []) {
    if (!Object.hasOwn(sources, sub.kind)) throw new Error(`Unsupported preview source: ${sub.kind}`);
    layers.push({id:`sub-${sub.kind}`,source:sources[sub.kind],path:sub.handPath??design.subdialHand.path,center:sub.center,pivot:sub.pivot??design.subdialHand.pivot});
  }
  if (new Set(layers.map(l=>l.id)).size !== layers.length) throw new Error('Duplicate layer id');
  return layers;
}
