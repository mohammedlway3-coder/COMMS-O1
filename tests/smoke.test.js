const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('signaling source has bounded rooms and invitation validation',()=>{const s=fs.readFileSync('server/signaling.js','utf8');assert.match(s,/MAX_MEMBERS=10/);assert.match(s,/[A-Za-z0-9]\\{128\\}/);assert.match(s,/maxPayload:MAX_MSG/);});
test('client exposes group start, join and secure URL requirement',()=>{const s=fs.readFileSync('web/app.js','utf8');assert.match(s,/startOnline/);assert.match(s,/wss:\\/\\//);assert.match(s,/RTCPeerConnection/);});
test('mobile project bundles web assets',()=>{for(const p of ['android/app/src/main/assets/web/index.html','android/app/src/main/assets/web/app.js','android/app/src/main/assets/web/styles.css'])assert.ok(fs.existsSync(p),p);});
