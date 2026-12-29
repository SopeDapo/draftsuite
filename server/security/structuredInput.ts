import type { RequestHandler } from 'express';

/** Bound validation work before schema libraries allocate per-element issues/results. */
export function boundedStructure(value: unknown, maxNodes = 100_000, maxDepth = 32): boolean {
  const pending: {value:unknown;depth:number}[] = [{value,depth:0}];
  let nodes = 0;
  while (pending.length) {
    const next = pending.pop()!;
    if (++nodes > maxNodes || next.depth > maxDepth) return false;
    if (next.value && typeof next.value === 'object') {
      const values = Object.values(next.value);
      if (values.length > 4096 || values.length + pending.length + nodes > maxNodes) return false;
      for (const child of values) pending.push({value:child,depth:next.depth+1});
    }
  }
  return true;
}
export const limitStructuredInput: RequestHandler = (req,res,next) => {
  if (req.body && !Buffer.isBuffer(req.body) && !boundedStructure(req.body)) {
    return res.status(413).json({error:'Request structure exceeds safe processing limits'});
  }
  next();
};
