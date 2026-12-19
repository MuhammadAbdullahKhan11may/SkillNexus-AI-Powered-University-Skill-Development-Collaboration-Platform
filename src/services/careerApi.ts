import {DEMO,request,json} from '../lib/api';import {demo} from './demo';import type {Career,GapResult} from '../types';
export const careerApi={
 list:()=>DEMO?demo.careers():request<Career[]>('/careers'),
 gap:()=>DEMO?demo.gap():request<GapResult|null>('/skill-gap/latest'),
 analyze:(careerId:string)=>DEMO?demo.analyze(careerId):request<GapResult>('/skill-gap/analyze',json('POST',{careerId}))
};
