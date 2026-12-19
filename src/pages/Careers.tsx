import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight,Check,Target} from 'lucide-react';
import {careerApi} from '../services/careerApi';
import {useData} from '../lib/useData';
import {useAuth} from '../app/auth';
import {ButtonLink,CardTitle,Empty,ErrorState,IconTile,Loading,PageTitle,Status,Tags} from '../components/UI';
export function Careers(){
 const {user,refresh}=useAuth();const {data,loading,error,reload}=useData(careerApi.list);const [selected,setSelected]=useState(user?.careerId||'');const [pending,setPending]=useState(false),[err,setErr]=useState(''),[filter,setFilter]=useState('All');const navigate=useNavigate();
 async function analyze(){if(!selected)return;setPending(true);setErr('');try{await careerApi.analyze(selected);await refresh();navigate('/skill-gap')}catch(e:any){setErr(e.message||'Analysis failed.')}finally{setPending(false)}}
 if(loading)return <Loading/>;if(error||!data)return <ErrorState message={error} retry={reload}/>;
 const categories=['All',...new Set(data.map(c=>c.category))];const visible=data.filter(c=>filter==='All'||c.category===filter);
 return <><PageTitle title="Explore career paths" subtitle="Choose a career goal and discover the skills you'll need."/><div className="info-banner"><IconTile name="target"/><div><h3>Find your direction</h3><p>SkillNexus compares your current skill profile to the requirements of your chosen career.</p></div></div><div className="filter-tabs">{categories.map(c=><button key={c} type="button" className={c===filter?'active':''} onClick={()=>setFilter(c)}>{c}</button>)}</div><div className="career-grid">{visible.map(c=><button className={'career-card '+(selected===c.id?'selected':'')} key={c.id} onClick={()=>setSelected(c.id)} aria-pressed={selected===c.id}><div className="career-top"><IconTile name={c.icon} color={c.color}/><span className="radio-indicator">{selected===c.id&&<Check size={17}/>}</span></div><span className="eyebrow">{c.category}</span><h2>{c.title}</h2><p>{c.description}</p><Tags values={c.required.map(s=>s.name)}/><span className="career-count">{c.required.length} required skills</span></button>)}</div>{!visible.length&&<Empty title="No careers found" description="Try another category."/>}<Status message={err} error/><div className="action-bar"><div><strong>{data.find(c=>c.id===selected)?.title||'No career selected'}</strong><p>Select a career to unlock your skill-gap analysis.</p></div><button className="btn btn-primary" disabled={!selected||pending} onClick={analyze}>{pending?'Analyzing…':'Analyze my skills'}<ArrowRight size={18}/></button></div></>
}
