import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import type {Profile,Session} from '../types';
import {TOKEN_KEY} from '../lib/api';
import {profileApi} from '../services/profileApi';
type Auth={user:Profile|null;ready:boolean;signIn:(s:Session)=>void;signOut:()=>void;refresh:()=>Promise<void>};
const Context=createContext<Auth|null>(null);
export function AuthProvider({children}:{children:ReactNode}){
 const [user,setUser]=useState<Profile|null>(null);const [ready,setReady]=useState(!sessionStorage.getItem(TOKEN_KEY));
 function signOut(){sessionStorage.removeItem(TOKEN_KEY);setUser(null);setReady(true);}
 function signIn(s:Session){sessionStorage.setItem(TOKEN_KEY,s.access_token);setUser(s.user);setReady(true);}
 async function refresh(){setUser(await profileApi.get());}
 useEffect(()=>{let alive=true;if(sessionStorage.getItem(TOKEN_KEY))profileApi.get().then(p=>{if(alive)setUser(p)}).catch(()=>{if(alive)signOut()}).finally(()=>{if(alive)setReady(true)});const unauthorized=()=>signOut();window.addEventListener('skillnexus:unauthorized',unauthorized);return()=>{alive=false;window.removeEventListener('skillnexus:unauthorized',unauthorized);};},[]);
 return <Context.Provider value={{user,ready,signIn,signOut,refresh}}>{children}</Context.Provider>
}
export const useAuth=()=>{const auth=useContext(Context);if(!auth)throw Error('AuthProvider missing');return auth};
