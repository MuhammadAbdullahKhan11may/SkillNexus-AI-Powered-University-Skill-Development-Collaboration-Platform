import {DEMO,request,json} from '../lib/api';import {demo} from './demo';import type {Profile,Skill,Dashboard} from '../types';
export const profileApi={
 get:()=>DEMO?demo.profile():request<Profile>('/profile'),
 update:(profile:Pick<Profile,'name'|'education'|'bio'|'avatar'|'avatarColor'>)=>DEMO?demo.updateProfile(profile):request<Profile>('/profile',json('PUT',profile)),
 skills:(skills:Skill[])=>DEMO?demo.updateProfile({skills}):request<Profile>('/profile/skills',json('PUT',{skills})),
 interests:(interests:string[])=>DEMO?demo.updateProfile({interests}):request<Profile>('/profile/interests',json('PUT',{interests})),
 dashboard:()=>DEMO?demo.dashboard():request<Dashboard>('/dashboard')
};
