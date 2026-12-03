import { able, spend } from './energy.js';
export function guard(p) {
  if (!able(p, 1)) throw Error('护球需要一格体力');
  spend(p, 1);
  p.guarded = true;
  return { code: 'guard' };
}
