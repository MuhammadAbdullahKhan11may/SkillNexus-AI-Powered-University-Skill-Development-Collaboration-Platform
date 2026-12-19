import {DEMO,request,json} from '../lib/api';import {demo} from './demo';import type {Session} from '../types';
export const authApi={
 login: (email:string,password:string)=>DEMO?demo.login(email,password):request<Session>('/auth/login',json('POST',{email,password})),
 signup: (name:string,email:string,password:string)=>DEMO?demo.signup(name,email):request<Session>('/auth/register',json('POST',{name,email,password})),
 explore:()=>demo.explore()
};
