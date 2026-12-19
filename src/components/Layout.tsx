import {useState} from 'react';
import {NavLink,Link,Outlet,useLocation,useNavigate} from 'react-router-dom';
import {LayoutDashboard,UserRound,Compass,ChartNoAxesCombined,Map,FolderKanban,UsersRound,Search,ChevronDown,LogOut,Menu,X,ArrowUpRight,Sparkles,PanelLeftClose,MoreHorizontal,GraduationCap} from 'lucide-react';
import {useAuth} from '../app/auth';
import {DEMO} from '../lib/api';
import {Avatar,Logo} from './UI';
const nav=[{to:'/dashboard',label:'Dashboard',icon:LayoutDashboard},{to:'/profile',label:'My Profile',icon:UserRound},{to:'/careers',label:'Career Paths',icon:Compass},{to:'/skill-gap',label:'Skill Gap Analysis',icon:ChartNoAxesCombined},{to:'/roadmap',label:'Learning Roadmap',icon:Map},{to:'/projects',label:'Projects',icon:FolderKanban},{to:'/matches',label:'Team Matches',icon:UsersRound}];
export function Layout(){
 const {user,signOut}=useAuth();const navigate=useNavigate(),location=useLocation();
 const [menu,setMenu]=useState(false),[account,setAccount]=useState(false),[query,setQuery]=useState('');
 const filtered=nav.filter(n=>n.label.toLowerCase().includes(query.toLowerCase().trim()));
 const go=(to:string)=>{navigate(to);setQuery('');setMenu(false);setAccount(false)};
 const doLogout=()=>{signOut();navigate('/login');setAccount(false);setMenu(false)};
 return <div className="app-shell">
  {menu&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
  <aside className={'sidebar '+(menu?'sidebar-open':'')}><Link to="/dashboard" className="brand" onClick={()=>setMenu(false)}><Logo/></Link><button className="mobile-close icon-btn" aria-label="Close menu" onClick={()=>setMenu(false)}><X/></button><div className="nav-label">WORKSPACE</div>
   <nav>{nav.map((n,i)=><div key={n.to}>{i===5&&<div className="nav-label second">COLLABORATION</div>}<NavLink to={n.to} onClick={()=>setMenu(false)} className={({isActive})=>'nav-item '+(isActive?'active':'')}><n.icon size={20} strokeWidth={1.75}/><span>{n.label}</span></NavLink></div>)}</nav>
   <div className="sidebar-bottom"><div className="sidebar-callout"><div className="sidebar-icon"><Sparkles size={19}/></div><strong>Your future starts here.</strong><p>Build skills that take you further.</p><Link to="/careers" onClick={()=>setMenu(false)}>Explore careers <ArrowUpRight size={14}/></Link></div><button className="nav-item logout" onClick={doLogout}><LogOut size={19}/> Sign out</button></div>
  </aside>
  <div className="workspace"><header className="topbar"><div className="header-left"><button className="icon-btn menu-toggle" onClick={()=>setMenu(true)} aria-label="Open navigation"><Menu/></button><Link className="mobile-brand" to="/dashboard"><Logo/></Link><div className="search-wrap"><Search size={19}/><input aria-label="Search pages" placeholder="Search skills, careers, projects…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&filtered[0])go(filtered[0].to);if(e.key==='Escape')setQuery('')}}/>{query&&<div className="search-results">{filtered.length?filtered.map(n=><button key={n.to} onClick={()=>go(n.to)}><n.icon size={17}/>{n.label}</button>):<p>No matching pages</p>}</div>}</div></div>
   <div className="header-right">{DEMO&&<span className="demo-pill"><span/> Demo mode</span>}<div className="account-wrap"><button className="account-btn" onClick={()=>setAccount(x=>!x)} aria-expanded={account}><Avatar name={user?.name||'Student'}/><span className="account-name"><strong>{user?.name}</strong><small>Student</small></span><ChevronDown size={16}/></button>{account&&<div className="account-menu"><button onClick={()=>go('/profile')}><UserRound size={16}/> My profile</button><button onClick={doLogout}><LogOut size={16}/> Sign out</button></div>}</div></div></header>
   <main className="main-content" key={location.pathname}><Outlet/></main><footer className="app-footer">SkillNexus <span>·</span> Your next step starts here.</footer>
  </div>
  <nav className="bottom-nav" aria-label="Mobile navigation">{[nav[0],nav[2],nav[4],nav[5]].map(n=><NavLink key={n.to} to={n.to} className={({isActive})=>isActive?'active':''}><n.icon size={22}/><span>{n.to==='/dashboard'?'Home':n.to==='/careers'?'Careers':n.to==='/roadmap'?'Roadmap':'Projects'}</span></NavLink>)}<button onClick={()=>setMenu(true)}><MoreHorizontal size={23}/><span>More</span></button></nav>
 </div>
}
