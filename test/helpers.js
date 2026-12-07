import assert from 'node:assert/strict';
export async function login(base,username='admin',password='long-test-password'){
  const res=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Rezeptbruecke':'1'},body:JSON.stringify({username,password})});assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0];
}
