import {useEffect,useState,FormEvent} from 'react'
import {onAuthStateChanged,signInWithEmailAndPassword,signOut,User} from 'firebase/auth'
import {doc,getDoc} from 'firebase/firestore'
import {auth,db} from './firebase'
import {useRows,Editor,Row,VEHICLE,LEAD} from './data'
import {Extra} from './extra'
import {Followups,Rentals} from './ops'

const ghs=(n:number)=>'GHS '+Number(n||0).toLocaleString('en-GH')
const title=(v:Row)=>`${v.year||''} ${v.make} ${v.model}`
export default function App(){return location.pathname.startsWith('/admin')?<Admin/>:<Public/>}

function Public(){
  const {rows,error}=useRows('vehicles',true,true),[q,setQ]=useState('')
  const id=location.pathname.split('/vehicle/')[1]
  const path=location.pathname,info=path==='/about'||path==='/contact'
  const list=info?[]:rows.filter(v=>id?v.id===id:(path!=='/rentals'||v.rentalRate>0)&&title(v).toLowerCase().includes(q.toLowerCase()))
  const car=id?list[0]:undefined
  const heading=car?title(car)+' for sale':({'/sale':'Vehicles for sale','/rentals':'Vehicle rentals','/about':'About us','/contact':'Contact us'} as Record<string,string>)[path]??'Cars for sale and rent'
  useEffect(()=>{
    document.title=heading+' | Westcoast Automobile, Ghana'
    document.querySelector('meta[name=description]')?.setAttribute('content',car?`${title(car)}, ${ghs(car.price)}${car.location?', '+car.location:''}. Enquire with Westcoast Automobile.`:heading+' from Westcoast Automobile in Ghana.')
    const link=document.querySelector<HTMLLinkElement>('link[rel=canonical]')??document.head.appendChild(Object.assign(document.createElement('link'),{rel:'canonical'}))
    link.href=location.origin+path
    if(!car)return
    const s=Object.assign(document.createElement('script'),{type:'application/ld+json',text:JSON.stringify({'@context':'https://schema.org','@type':'Car',name:title(car),image:car.photos,offers:{'@type':'Offer',price:car.price,priceCurrency:'GHS',availability:'https://schema.org/InStock'}})})
    document.head.appendChild(s);return()=>s.remove()
  },[heading,car,path])
  return <main className="max-w-5xl mx-auto p-4">
    <header className="bg-black text-white p-5 mb-4"><a href="/"><h1 className="text-4xl">Westcoast Automobile</h1></a><p>Vehicles available now in Ghana</p></header>
    <nav className="flex flex-wrap gap-4 mb-4 font-semibold">{[['/','Home'],['/sale','For sale'],['/rentals','Rentals'],['/about','About'],['/contact','Contact']].map(([h,t])=><a key={h} href={h}>{t}</a>)}</nav>
    {!id&&<h2 className="text-3xl mb-3">{heading}</h2>}
    {path==='/about'&&<p>Westcoast Automobile is a vehicle dealership and rental business in Ghana.</p>}
    {path==='/contact'&&(import.meta.env.VITE_WHATSAPP?<a className="btn" href={'https://wa.me/'+import.meta.env.VITE_WHATSAPP}>Message us on WhatsApp</a>:<p>Contact details are coming soon.</p>)}
    {!id&&!info&&<input className="in mb-4" placeholder="Search make or model" value={q} onChange={e=>setQ(e.target.value)}/>}
    {error&&<p role="alert">Vehicles could not load. {error}</p>}
    {!info&&!list.length&&!error&&<p>No available vehicles to show.</p>}
    <div className={id?'':'grid gap-5 sm:grid-cols-2'}>{list.map(v=><article key={v.id}>
      {(id?v.photos:v.photos?.slice(0,1))?.map((p:string)=><img key={p} src={p} alt={title(v)} loading="lazy" className="w-full mb-2"/>)}
      <a href={'/vehicle/'+v.id}><h2 className="text-2xl">{title(v)}</h2></a>
      <p className="plate num text-xl">{ghs(v.price)}</p>
      <p>{[v.transmission,v.fuel,v.location].filter(Boolean).join(', ')}</p>
      {id&&<><p>{v.mileage} km, {v.colour}, {v.engine}, {v.condition}</p><p>{v.description}</p><p>{v.features}</p>
        {v.rentalRate>0&&<p>Rental: {ghs(v.rentalRate)} per day</p>}
        {import.meta.env.VITE_WHATSAPP&&<a className="btn mt-3" href={`https://wa.me/${import.meta.env.VITE_WHATSAPP}?text=${encodeURIComponent('I am interested in the '+title(v)+' '+location.href)}`}>Enquire on WhatsApp</a>}</>}
    </article>)}</div>
  </main>
}

function Admin(){
  const [user,setUser]=useState<User|null>(null),[role,setRole]=useState(''),[error,setError]=useState('')
  useEffect(()=>onAuthStateChanged(auth,async u=>{
    setUser(u);setRole('')
    if(u){const s=await getDoc(doc(db,'users',u.uid));setRole(s.data()?.role??'none')}
  }),[])
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const f=new FormData(e.currentTarget)
    try{await signInWithEmailAndPassword(auth,String(f.get('email')),String(f.get('password')))}catch(x){setError('Sign-in failed: '+(x as {code?:string}).code)}
  }
  if(!user)return <form onSubmit={login} className="max-w-sm mx-auto p-6 grid gap-3"><h1 className="text-3xl">Staff sign in</h1>
    <input name="email" type="email" placeholder="Email" className="in" required/><input name="password" type="password" placeholder="Password" className="in" required/>
    <button className="btn">Sign in</button><p role="alert">{error}</p></form>
  if(!role)return <p className="p-6">Loading…</p>
  if(role==='none')return <p className="p-6">This account has no staff role. Create users / {user.uid} with field role = owner, in project {db.app.options.projectId}. <button className="underline" onClick={()=>signOut(auth)}>Sign out</button></p>
  return <Panel role={role}/>
}

function Panel({role}:{role:string}){
  const crm=role!=='marketing'
  const vehicles=useRows('vehicles'),leads=useRows('leads',crm)
  const [tab,setTab]=useState('Dashboard'),[edit,setEdit]=useState<Partial<Row>|null>(null),[q,setQ]=useState('')
  const count=(r:Row[],k:string,v:string)=>r.filter(x=>x[k]===v).length
  const today=new Date().toLocaleDateString('en-CA')
  const isV=tab==='Vehicles',data=isV?vehicles:leads
  const list=data.rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
  const cards:[string,number][]=[['Total vehicles',vehicles.rows.length],...['Available','Rented','Sold'].map(s=>[s,count(vehicles.rows,'status',s)] as [string,number])]
  if(crm)cards.push(['New leads',count(leads.rows,'stage','New')],['Qualified leads',count(leads.rows,'stage','Qualified')],['Follow-ups due',leads.rows.filter(l=>l.followUp&&l.followUp<=today&&l.consent!=='Opted out'&&!['Won','Lost'].includes(l.stage)).length],['Leads won',count(leads.rows,'stage','Won')])
  function exportCsv(){
    const keys=(isV?VEHICLE:LEAD).map(f=>f[0])
    // Leading quote stops spreadsheet formula injection
    const cell=(v:any)=>`"${String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([[keys,...list.map(r=>keys.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\n')],{type:'text/csv'}))
    a.download=tab+'.csv';a.click()
  }
  return <div className="md:flex min-h-screen">
    <nav className="bg-black text-white p-3 flex flex-wrap gap-2 md:flex-col md:w-52">
      {['Dashboard','Vehicles',...(crm?['Leads','Follow-ups','Rentals']:[]),'Approvals',...(role==='owner'?['Reports','Settings']:[])].map(t=><button key={t} onClick={()=>{setTab(t);setEdit(null);setQ('')}} className={`p-2 text-left ${t===tab?'text-[#d4a62a] font-semibold':''}`}>{t}</button>)}
      <button className="p-2 ml-auto md:ml-0 text-left" onClick={()=>signOut(auth)}>Sign out</button>
    </nav>
    <main className="flex-1 p-4"><h1 className="text-3xl mb-3">{tab}</h1>
      {(vehicles.error||leads.error)&&<p role="alert" className="text-red-700">{vehicles.error||leads.error}</p>}
      {tab==='Dashboard'?<div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{cards.map(([l,n])=><div key={l} className="border-t-4 border-[#d4a62a] bg-neutral-100 p-3"><div className="num text-4xl">{n}</div>{l}</div>)}</div>
      :tab==='Follow-ups'?<Followups leads={leads.rows}/>:tab==='Rentals'?<Rentals vehicles={vehicles.rows}/>
      :!['Vehicles','Leads'].includes(tab)?<Extra key={tab} tab={tab} role={role} vehicles={vehicles.rows} leads={leads.rows}/>
      :edit?<Editor name={isV?'vehicles':'leads'} fields={isV?VEHICLE:LEAD} row={edit} done={()=>setEdit(null)}/>
      :<>
        <div className="flex gap-2 mb-3"><input className="in" placeholder="Search or filter" value={q} onChange={e=>setQ(e.target.value)}/>
          {crm&&<button className="btn" onClick={()=>setEdit({})}>Add</button>}{role==='owner'&&<button onClick={exportCsv}>Export</button>}</div>
        {!list.length&&<p>Nothing here yet.</p>}
        {list.map(r=><button key={r.id} disabled={!crm} onClick={()=>setEdit(r)} className="w-full text-left border-b py-3 flex justify-between gap-3">
          <span><b>{isV?title(r):r.name}</b><br/>{isV?ghs(r.price):r.phone}</span><span className="text-sm">{isV?r.status:r.stage}</span></button>)}
      </>}
    </main>
  </div>
}
