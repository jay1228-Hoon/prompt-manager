const detectBase = () => {
  const m = window.location.pathname.match(/^\/apps\/([^/]+)/)
  return m ? `/api/apps/${m[1]}/api` : '/api'
}
export const API_BASE = detectBase()
const getToken = () => { try { return localStorage.getItem('pm_token') } catch { return null } }
export const authHeaders = (extra={}) => ({'Content-Type':'application/json',...(getToken()?{'x-auth-token':getToken()}:{}),...extra})
const req = async (method, path, body) => {
  const res = await fetch(`${API_BASE}${path}`,{method,headers:authHeaders(),...(body!==undefined?{body:JSON.stringify(body)}:{})})
  if(!res.ok){if(res.status===401&&path!=='/login')localStorage.removeItem('pm_token');const e=await res.json().catch(()=>({error:res.statusText}));throw new Error(e.error||`HTTP ${res.status}`)}
  return res.json()
}
export const api = {
  login:(u,p)=>req('POST','/login',{username:u,password:p}),
  logout:()=>req('POST','/logout'),
  authCheck:()=>req('GET','/auth/check'),
  health:()=>req('GET','/health'),
  getPrompts:()=>req('GET','/prompts'),
  getPrompt:(key)=>req('GET',`/prompts/${key}`),
  getPromptsByAge:(ageId)=>req('GET',`/prompts-by-age/${ageId}`),
  addVersion:(key,data)=>req('POST',`/prompts/${key}/versions`,data),
  updateVersion:(key,vId,data)=>req('PUT',`/prompts/${key}/versions/${vId}`,data),
  setActive:(key,versionId)=>req('PUT',`/prompts/${key}/active`,{versionId}),
  deleteVersion:(key,vId)=>req('DELETE',`/prompts/${key}/versions/${vId}`),
  deletePrompt:(key)=>req('DELETE',`/prompts/${key}`),
  recommendPrompt:(data)=>req('POST','/ai/recommend-prompt',data),
}
