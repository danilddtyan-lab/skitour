import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { height, ridged } from '../scripts/terrain-model.mjs';
test('terrain has two ridges and a clear near slope', () => {
  assert.ok(height(0,4)<0);
  assert.ok(height(8,-35)>8);
  assert.ok(height(-18,-35)>2);
  assert.ok(height(8,-35)-height(8,-70)>8);
});
test('sampling is deterministic and bounded over both vertex budgets', () => {
  for (const n of [58,132]) for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){
    const x=-74+148*i/n,z=-85+93*j/n;
    const a=height(x,z), r=ridged(x*.16+1.7,z*.16+4.8);
    assert.ok(Number.isFinite(a)&&a>-6&&a<25&&r>=0&&r<1.1);
    assert.equal(a,height(x,z));
  }
  const svg=readFileSync(new URL('../public/terrain-dawn.svg',import.meta.url),'utf8');
  assert.ok((svg.match(/<path fill="#/g)||[]).length>1000);
  assert.doesNotMatch(svg,/NaN|Infinity/);
});
