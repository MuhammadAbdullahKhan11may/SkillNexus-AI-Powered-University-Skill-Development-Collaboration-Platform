import {DEMO,request,json} from '../lib/api';import {demo} from './demo';import type {Project,Match} from '../types';
export const projectApi={
 list:()=>DEMO?demo.projects():request<Project[]>('/projects'),
 detail:(id:string)=>DEMO?demo.project(id):request<Project>('/projects/'+encodeURIComponent(id)),
 create:(project:Pick<Project,'title'|'description'|'skills'|'category'>)=>DEMO?demo.createProject(project):request<Project>('/projects',json('POST',project)),
 matches:()=>DEMO?demo.matches():request<Match[]>('/matches')
};
