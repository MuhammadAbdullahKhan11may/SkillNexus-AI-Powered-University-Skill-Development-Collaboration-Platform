import {DEMO,request,json} from '../lib/api';import {demo} from './demo';import type {Roadmap} from '../types';
export const roadmapApi={
 get:()=>DEMO?demo.roadmap():request<Roadmap|null>('/roadmaps/latest'),
 generate:()=>DEMO?demo.generate():request<Roadmap>('/roadmaps/generate',json('POST')),
 complete:(id:string,completed:boolean)=>DEMO?demo.complete(id,completed):request<Roadmap>('/roadmaps/steps/'+encodeURIComponent(id),json('PATCH',{completed}))
};
