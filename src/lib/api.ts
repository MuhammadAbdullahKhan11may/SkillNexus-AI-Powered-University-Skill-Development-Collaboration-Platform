export const DEMO = import.meta.env.VITE_DEMO_MODE !== 'false';
const BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/$/,'');
export const TOKEN_KEY='skillnexus.session';
export class ApiError extends Error {
  fields:Record<string,string>;
  constructor(message:string, public status:number, fields:Record<string,string>={}) {super(message);this.fields=fields;}
}
export async function request<T>(path:string,options:RequestInit={}):Promise<T>{
 const token=sessionStorage.getItem(TOKEN_KEY);
 let response:Response;
 try { response=await fetch(BASE+path,{...options, headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...options.headers}}); }
 catch {throw new ApiError('Cannot connect to the server. Check the API connection and try again.',0);}
 if(response.status===401){sessionStorage.removeItem(TOKEN_KEY);window.dispatchEvent(new Event('skillnexus:unauthorized'));}
 const data=await response.json().catch(()=>null);
 if(!response.ok){
  const fields:Record<string,string>={};
  if(Array.isArray(data?.detail)) for(const item of data.detail){const key=item.loc?.at(-1);if(key)fields[key]=item.msg;}
  throw new ApiError(typeof data?.detail==='string'?data.detail:data?.message||'Request failed. Please try again.',response.status,fields);
 }
 return data as T;
}
export const json=(method:string,body?:unknown):RequestInit=>({method,...(body===undefined?{}:{body:JSON.stringify(body)})});
