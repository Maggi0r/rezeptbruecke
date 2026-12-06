import {test} from 'node:test';
import assert from 'node:assert/strict';
import {releaseTags,betaTags} from '../scripts/release-tags.mjs';
test('Push publishing only permits a beta and never updates stable',()=>{assert.deepEqual(betaTags({version:'0.2.0-beta.1',repository:'Maggi0r/rezeptbruecke'}),['ghcr.io/maggi0r/rezeptbruecke:0.2.0-beta.1','ghcr.io/maggi0r/rezeptbruecke:beta']);assert.throws(()=>betaTags({version:'0.2.0',repository:'Maggi0r/rezeptbruecke'}));});
test('Beta release only advances beta, with lowercase GHCR namespace',()=>{assert.deepEqual(releaseTags({tag:'v0.1.0-beta.1',version:'0.1.0-beta.1',prerelease:true,repository:'Maggi0r/rezeptbruecke'}),['ghcr.io/maggi0r/rezeptbruecke:0.1.0-beta.1','ghcr.io/maggi0r/rezeptbruecke:beta']);});
test('Stable release only advances stable',()=>{assert.deepEqual(releaseTags({tag:'v0.1.0',version:'0.1.0',prerelease:false,repository:'Maggi0r/rezeptbruecke'}),['ghcr.io/maggi0r/rezeptbruecke:0.1.0','ghcr.io/maggi0r/rezeptbruecke:stable']);});
test('Version and prerelease mismatches fail before publishing',()=>{assert.throws(()=>releaseTags({tag:'v0.1.0',version:'0.2.0',prerelease:false,repository:'Maggi0r/rezeptbruecke'}));assert.throws(()=>releaseTags({tag:'v0.1.0-beta.1',version:'0.1.0-beta.1',prerelease:false,repository:'Maggi0r/rezeptbruecke'}));});
