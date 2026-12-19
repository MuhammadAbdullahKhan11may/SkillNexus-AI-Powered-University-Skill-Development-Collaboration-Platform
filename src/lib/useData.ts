import {useCallback,useEffect,useState} from 'react';
export function useData<T>(load:()=>Promise<T>){
 const [data,setData]=useState<T|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [revision,setRevision]=useState(0);const reload=useCallback(()=>setRevision(x=>x+1),[]);
 useEffect(()=>{let alive=true;setLoading(true);setError('');load().then(x=>{if(alive)setData(x)}).catch(e=>{if(alive)setError(e.message||'Something went wrong.')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false;}},[load,revision]);
 return {data,setData,loading,error,reload};
}
