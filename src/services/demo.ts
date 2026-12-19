// Local mock server for the standalone demonstration. Never used in live API mode.
import {ApiError} from '../lib/api';
import type {Profile,GapResult,Roadmap,Project,Session,GapItem} from '../types';
import {careers,sampleProfile,sampleProjects,sampleMatches} from './data';
type State={profile:Profile; gap:GapResult|null; roadmap:Roadmap|null; projects:Project[]};
const KEY='skillnexus.demo.v1';
function exampleGap(profile:Profile,careerId:string):GapResult{
 const career=careers.find(c=>c.id===careerId);if(!career)throw new ApiError('Choose a target career.',400);
 const items:GapItem[]=career.required.map(r=>{const current=profile.skills.find(s=>s.name===r.name)?.level||0;return {name:r.name,current,target:r.level,status:current>=r.level?'matched':current===0?'missing':'below'}});
 return {careerId,careerTitle:career.title,percentage:Math.round(items.filter(i=>i.status==='matched').length/items.length*100),items,analyzedAt:new Date().toISOString()};
}
const links:Record<string,string>={'Python':'https://docs.python.org/3/tutorial/','SQL':'https://www.w3schools.com/sql/','Machine Learning':'https://developers.google.com/machine-learning/crash-course','Data Visualization':'https://matplotlib.org/stable/tutorials/index.html','React':'https://react.dev/learn','JavaScript':'https://developer.mozilla.org/en-US/docs/Web/JavaScript','HTML & CSS':'https://developer.mozilla.org/en-US/docs/Learn_web_development','TypeScript':'https://www.typescriptlang.org/docs/','Git':'https://git-scm.com/book/en/v2','Docker':'https://docs.docker.com/get-started/','TensorFlow':'https://www.tensorflow.org/tutorials','Figma':'https://help.figma.com/'};
function exampleRoadmap(gap:GapResult):Roadmap{
 const gaps=gap.items.filter(i=>i.status!=='matched');
 const steps=(gaps.length?gaps.map((g,i)=>({id:'step-'+i,title:'Build '+g.name+' proficiency',description:'Study core concepts, practice with exercises, and complete a small portfolio task to reach your target level.',duration:'1–2 weeks',resources:links[g.name]?[{title:g.name+' learning resource',url:links[g.name]}]:[],completed:false})):[]) ;
 steps.push({id:'capstone',title:'Complete a portfolio project',description:'Apply your skills in a practical project and document your process, decisions and results.',duration:'2 weeks',resources:[],completed:false});
 return {id:'demo-roadmap-'+Date.now(),careerTitle:gap.careerTitle,steps,source:'demo'};
}
function initial():State{const profile=structuredClone(sampleProfile);const gap=exampleGap(profile,profile.careerId!);return {profile,gap,roadmap:exampleRoadmap(gap),projects:structuredClone(sampleProjects)};}
function get():State{try{const raw=localStorage.getItem(KEY);if(raw)return JSON.parse(raw);}catch{}const state=initial();save(state);return state;}
function save(state:State){localStorage.setItem(KEY,JSON.stringify(state));}
export const delay=<T>(val:T,ms=250)=>new Promise<T>(resolve=>setTimeout(()=>resolve(structuredClone(val)),ms));
const session=(profile:Profile):Session=>({access_token:'demo-session',user:profile});
export const demo={
 login(email:string,password:string){if(email.toLowerCase()!==sampleProfile.email||password!=='Demo1234')throw new ApiError('Use the sample credentials or select Explore demo. For real accounts, connect the backend.',400);const s=initial();save(s);return delay(session(s.profile));},
 explore(){const s=initial();save(s);return delay(session(s.profile));},
 signup(name:string,email:string){const s:State={profile:{id:crypto.randomUUID(),name,email,education:'',bio:'',skills:[],interests:[],careerId:null},gap:null,roadmap:null,projects:structuredClone(sampleProjects)};save(s);return delay(session(s.profile));},
 profile(){return delay(get().profile);},
 dashboard(){const s=get();return delay({...s,matches:sampleMatches});},
 updateProfile(p:Partial<Profile>){const s=get();s.profile={...s.profile,...p};if(p.skills||Object.hasOwn(p,'careerId')){s.gap=null;s.roadmap=null;}save(s);return delay(s.profile);},
 careers(){return delay(careers);},
 gap(){return delay(get().gap);},
 analyze(careerId:string){const s=get();s.profile.careerId=careerId;s.gap=exampleGap(s.profile,careerId);s.roadmap=null;save(s);return delay(s.gap,450);},
 roadmap(){return delay(get().roadmap);},
 generate(){const s=get();if(!s.gap)throw new ApiError('Complete a skill-gap analysis first.',400);s.roadmap=exampleRoadmap(s.gap);save(s);return delay(s.roadmap,850);},
 complete(id:string,completed:boolean){const s=get();if(!s.roadmap)throw new ApiError('Generate a roadmap first.',400);s.roadmap.steps=s.roadmap.steps.map(x=>x.id===id?{...x,completed}:x);save(s);return delay(s.roadmap);},
 projects(){return delay(get().projects);},
 project(id:string){const p=get().projects.find(x=>x.id===id);if(!p)throw new ApiError('Project not found.',404);return delay(p);},
 createProject(p:Pick<Project,'title'|'description'|'skills'|'category'>){const s=get();const project:Project={...p,id:crypto.randomUUID(),owner:s.profile.name,members:1};s.projects.unshift(project);save(s);return delay(project);},
 matches(){return delay(sampleMatches);}
};
