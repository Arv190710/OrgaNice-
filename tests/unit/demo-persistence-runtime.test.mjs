import { beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const previousMode = process.env.NEXT_PUBLIC_DATA_MODE;
const values = new Map();
let failWrites = false;
const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key,value) => { if(failWrites)throw new Error('Storage full');values.set(key,value); },
  removeItem: key => values.delete(key),
};
globalThis.window = { localStorage:storage };
const { useOrganiceStore: store } = loadTypescript('src/lib/store.ts');
const { restoreDemo, getDemoBackup, restartDemo } = loadTypescript('src/lib/demo-persistence.ts');
const initial = store.getState();
beforeEach(() => { failWrites=false;values.clear();store.setState({...initial},true);values.clear();process.env.NEXT_PUBLIC_DATA_MODE='demo'; });
after(() => { if(previousMode===undefined)delete process.env.NEXT_PUBLIC_DATA_MODE;else process.env.NEXT_PUBLIC_DATA_MODE=previousMode; });

test('unreadable snapshots produce a recoverable error without replacing the saved data',async()=>{
  const raw='{not valid json';values.set('organice-storage-v1',raw);
  assert.equal((await restoreDemo()).success,false);
  assert.equal(getDemoBackup(),raw);
  assert.equal(store.getState()._hasHydrated,false);
});
test('unsupported snapshot versions are preserved instead of silently resetting the demo',async()=>{
  const raw=JSON.stringify({state:{},version:99});values.set('organice-storage-v1',raw);
  assert.equal((await restoreDemo()).success,false);
  assert.equal(getDemoBackup(),raw);
});
test('an explicit restart backs up the original before removing the active snapshot',()=>{
  const raw='{unreadable recovery data';values.set('organice-storage-v1',raw);
  assert.equal(restartDemo().success,true);
  assert.equal(values.has('organice-storage-v1'),false);
  assert.ok([...values].some(([key,value])=>key.startsWith('organice-storage-v1-recovery-')&&value===raw));
});
test('failed backup writes cannot discard the original snapshot',()=>{
  const raw='{unreadable recovery data';values.set('organice-storage-v1',raw);failWrites=true;
  assert.equal(restartDemo().success,false);
  assert.equal(getDemoBackup(),raw);
});
test('live mode never reads, restores or resets a demo identity',async()=>{
  values.set('organice-storage-v1','unreadable');process.env.NEXT_PUBLIC_DATA_MODE='live';
  assert.equal((await restoreDemo()).success,false);assert.equal(getDemoBackup(),null);assert.equal(restartDemo().success,false);
  assert.equal(values.get('organice-storage-v1'),'unreadable');
});
