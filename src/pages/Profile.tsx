import {useRef,useState} from 'react';
import {Camera,Check,Plus,Save,Trash2,Upload} from 'lucide-react';
import type {Profile,Skill,Level} from '../types';
import {profileApi} from '../services/profileApi';
import {useAuth} from '../app/auth';
import {skillNames,interests,levels} from '../services/data';
import {Avatar,PageTitle,CardTitle,Status,Progress,initial} from '../components/UI';
const avatarColors=['purple','teal','orange','blue','pink','green'] as const;
const ALLOWED_IMAGE_TYPES=['image/png','image/jpeg','image/webp','image/gif'];
function resizeAvatar(file:File):Promise<string>{
 return new Promise((resolve,reject)=>{
  if(!ALLOWED_IMAGE_TYPES.includes(file.type)){reject(new Error('Please choose a PNG, JPG, WebP, or GIF image.'));return;}
  if(file.size>5*1024*1024){reject(new Error('Image must be 5 MB or smaller.'));return;}
  const reader=new FileReader();
  reader.onerror=()=>reject(new Error('Could not read the selected image.'));
  reader.onload=()=>{
   const src=String(reader.result||'');
   const img=new Image();
   img.onerror=()=>reject(new Error('The selected file is not a valid image.'));
   img.onload=()=>{
    try{
     const size=256,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
     const ctx=canvas.getContext('2d');if(!ctx){resolve(src);return;}
     const side=Math.min(img.naturalWidth,img.naturalHeight);
     const sx=(img.naturalWidth-side)/2,sy=(img.naturalHeight-side)/2;
     ctx.drawImage(img,sx,sy,side,side,0,0,size,size);
     resolve(canvas.toDataURL('image/jpeg',0.85));
    }catch{resolve(src);}
   };
   img.src=src;
  };
  reader.readAsDataURL(file);
 });
}
export function ProfilePage(){const {user}=useAuth();return user?<ProfileEditor key={user.id} user={user}/>:null}
function ProfileEditor({user}:{user:Profile}){
 const {refresh}=useAuth();const fileRef=useRef<HTMLInputElement>(null);
 const [name,setName]=useState(user.name),[education,setEducation]=useState(user.education),[bio,setBio]=useState(user.bio),[skills,setSkills]=useState<Skill[]>(user.skills),[selected,setSelected]=useState(user.interests),[avatar,setAvatar]=useState(user.avatar||''),[avatarColor,setAvatarColor]=useState(user.avatarColor||'purple'),[newSkill,setNewSkill]=useState(''),[newLevel,setNewLevel]=useState<Level>(2),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const available=skillNames.filter(s=>!skills.some(x=>x.name===s));function add(){if(newSkill&&!skills.some(s=>s.name===newSkill)){setSkills([...skills,{name:newSkill,level:newLevel}]);setNewSkill('');}}
 async function onAvatarChange(e:React.ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  setError('');setMessage('');
  try{const dataUrl=await resizeAvatar(file);setAvatar(dataUrl);setMessage('Photo ready — click "Save profile" to apply.');}
  catch(err:any){setError(err.message||'Could not load that image.');}
 }
 async function save(e:React.FormEvent){e.preventDefault();setSaving(true);setError('');setMessage('');try{await profileApi.update({name:name.trim(),education:education.trim(),bio:bio.trim(),avatar,avatarColor});if(JSON.stringify(skills)!==JSON.stringify(user.skills))await profileApi.skills(skills);if(JSON.stringify(selected)!==JSON.stringify(user.interests))await profileApi.interests(selected);await refresh();setMessage(JSON.stringify(skills)!==JSON.stringify(user.skills)?'Your profile has been saved. Re-run skill-gap analysis after changing skills.':'Your profile has been saved.')}catch(e:any){setError(e.message||'Could not save profile. Some changes may have saved; retry to finish.')}finally{setSaving(false)}}
 return <><PageTitle title="My profile" subtitle="Showcase your strengths, skills and interests."/><form className="profile-form" onSubmit={save}><section className="panel profile-banner"><div className="profile-banner-main"><div className="profile-avatar-wrap"><Avatar name={name||'Student'} color={avatarColor} src={avatar}/><button type="button" className="avatar-camera-btn" aria-label="Change profile picture" onClick={()=>fileRef.current?.click()}><Camera size={15}/></button><input ref={fileRef} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={onAvatarChange}/></div><div><h2>{name||'Your name'}</h2><p>{education||'University student'}</p><span className="soft-badge">Student account</span></div></div><div className="avatar-controls"><div className="avatar-actions"><button type="button" className="btn btn-secondary" onClick={()=>fileRef.current?.click()}><Upload size={16}/>{avatar?'Change photo':'Upload photo'}</button>{avatar&&<button type="button" className="btn btn-secondary" onClick={()=>{setAvatar('');setMessage('Photo removed — click "Save profile" to apply.');}}><Trash2 size={16}/> Remove photo</button>}</div><div className="avatar-swatches" role="group" aria-label="Avatar color"><span className="muted">Avatar color:</span>{avatarColors.map(c=><button key={c} type="button" aria-label={'Use '+c+' avatar'} aria-pressed={!avatar&&avatarColor===c} className={'avatar-swatch '+c+(!avatar&&avatarColor===c?' active':'')} onClick={()=>{setAvatar('');setAvatarColor(c);}}>{!avatar&&avatarColor===c?<Check size={14}/>:initial(name||'S')}</button>)}</div></div></section><div className="profile-grid"><section className="panel"><CardTitle title="Personal information" subtitle="Manage your student details."/><div className="form-stack"><label>Full name<input required value={name} onChange={e=>setName(e.target.value)} maxLength={100}/></label><label>Email address<input type="email" value={user.email} disabled/></label><label>Education<input value={education} onChange={e=>setEducation(e.target.value)} placeholder="e.g. BS Computer Science · Semester 5" maxLength={150}/></label><label>About you<textarea rows={4} value={bio} onChange={e=>setBio(e.target.value)} placeholder="Tell collaborators about yourself" maxLength={500}/></label></div></section><section className="panel"><CardTitle title="Career interests" subtitle="Select the areas you want to explore."/><div className="interest-grid">{interests.map(i=><button type="button" key={i} className={'interest-option '+(selected.includes(i)?'selected':'')} onClick={()=>setSelected(selected.includes(i)?selected.filter(x=>x!==i):[...selected,i])}>{i}{selected.includes(i)&&<Check size={16}/>}</button>)}</div></section></div><section className="panel"><CardTitle title="My skills" subtitle="Choose one proficiency level for each skill."/><div className="add-skill"><label>Skill<select value={newSkill} onChange={e=>setNewSkill(e.target.value)}><option value="">Select a skill</option>{available.map(s=><option key={s}>{s}</option>)}</select></label><label>Proficiency<select value={newLevel} onChange={e=>setNewLevel(Number(e.target.value) as Level)}>{levels.map((l,i)=><option key={l} value={i+1}>{l}</option>)}</select></label><button type="button" className="btn btn-secondary" disabled={!newSkill} onClick={add}><Plus size={18}/> Add skill</button></div><div className="editable-skills">{skills.map(s=><div key={s.name}><strong>{s.name}</strong><Progress value={s.level*20}/><select aria-label={s.name+' proficiency'} value={s.level} onChange={e=>setSkills(skills.map(x=>x.name===s.name?{...x,level:Number(e.target.value) as Level}:x))}>{levels.map((l,i)=><option value={i+1} key={l}>{l}</option>)}</select><button type="button" className="icon-btn danger" aria-label={'Remove '+s.name} onClick={()=>setSkills(skills.filter(x=>x.name!==s.name))}><Trash2 size={18}/></button></div>)}{skills.length===0&&<p className="muted">Add your first skill using the selector above.</p>}</div></section><Status message={error} error/><Status message={message}/><div className="form-actions"><button className="btn btn-primary" disabled={saving}><Save size={18}/>{saving?'Saving…':'Save profile'}</button></div></form></>
}
