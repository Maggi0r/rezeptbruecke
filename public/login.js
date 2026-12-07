document.querySelector('#loginForm').onsubmit=async event=>{
  event.preventDefault();const button=document.querySelector('#loginButton'),error=document.querySelector('#loginError');button.disabled=true;error.hidden=true;
  try{const response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Rezeptbruecke':'1'},body:JSON.stringify({username:document.querySelector('#username').value,password:document.querySelector('#password').value})});const result=await response.json();if(!response.ok)throw Error(result.error||'Anmeldung fehlgeschlagen.');location.replace('/');}catch(e){error.textContent=e.message;error.hidden=false;button.disabled=false;}
};
