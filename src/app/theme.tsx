import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
export type Theme = 'light'|'dark';
const KEY='skillnexus.theme';
type ThemeContext={theme:Theme;setTheme:(t:Theme)=>void;toggle:()=>void};
const Context=createContext<ThemeContext|null>(null);
function readInitial():Theme{try{return localStorage.getItem(KEY)==='dark'?'dark':'light'}catch{return 'light'}}
export function ThemeProvider({children}:{children:ReactNode}){
 const [theme,setThemeState]=useState<Theme>(readInitial);
 useEffect(()=>{
  document.documentElement.setAttribute('data-theme',theme);
  document.documentElement.style.colorScheme=theme;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',theme==='dark'?'#0c1220':'#19233e');
  try{localStorage.setItem(KEY,theme)}catch{}
 },[theme]);
 const setTheme=(t:Theme)=>setThemeState(t);
 const toggle=()=>setThemeState(t=>t==='dark'?'light':'dark');
 return <Context.Provider value={{theme,setTheme,toggle}}>{children}</Context.Provider>;
}
export const useTheme=()=>{const ctx=useContext(Context);if(!ctx)throw Error('ThemeProvider missing');return ctx};
