import { useCallback, useEffect, useMemo, useState } from 'react'
import { Award, CalendarDays, Check, Compass, Crown, Gamepad2, Headphones, MapPin, Music2, Plus, Radio, RefreshCw, Shield, Sparkles, Swords, Trophy, Users, Video } from 'lucide-react'

const modules = [
  ['clans','Clans',Shield,'Create teams, recruit members and manage clan identity.'],
  ['tournaments','Tournaments',Trophy,'Publish competitions and track match results.'],
  ['watch','Watch Together',Video,'Schedule shared viewing sessions and post supported video links.'],
  ['collectibles','Collectibles',Award,'Showcase community cards and earned collectibles.'],
  ['quests','Community Quests',Sparkles,'Publish shared goals and track progress.'],
  ['lfg','Team Finder',Users,'Find teammates by game, region and playstyle.'],
  ['spaces','Nexora Spaces',Gamepad2,'Create themed community rooms and hangouts.'],
  ['reputation','Reputation',Crown,'Give endorsements and recognize helpful members.'],
  ['music','Music Lounge',Music2,'Build a shared music queue from supported audio links.'],
  ['map','Network Map',MapPin,'Share a community region and discover other participating communities.']
]
const defaults = {
  clans:['Clan name','Game / focus','Recruitment status'],
  tournaments:['Tournament name','Game, format and rules','Start date / time'],
  watch:['Watch party title','Supported video URL','Start date / time'],
  collectibles:['Collectible title','Description / edition','Rarity'],
  quests:['Quest title','Goal / instructions','Target progress'],
  lfg:['Looking for teammates','Game, rank and playstyle','Region / preferred time'],
  spaces:['Space name','Topic / room description','Access note'],
  reputation:['Member to recognize','What they contributed','Recognition type'],
  music:['Track title','Supported audio URL','Requested by'],
  map:['Community / group name','Region or city (optional)','Community page URL']
}
const kindLabels = Object.fromEntries(modules.map(([id,label])=>[id,label]))
export default function NexoraGamingHub({supabase,userId,community,onNotice}) {
  const [active,setActive]=useState('clans')
  const [rows,setRows]=useState([])
  const [loading,setLoading]=useState(false)
  const [busy,setBusy]=useState(false)
  const [values,setValues]=useState(['','',''])
  const [search,setSearch]=useState('')
  const cid=community?.id
  const module=modules.find(x=>x[0]===active)||modules[0]
  const refresh=useCallback(async()=>{
    if(!cid){setRows([]);return}
    setLoading(true)
    try{
      const {data,error}=await supabase.from('nexora_gaming_hub_items').select('*').eq('community_id',cid).order('created_at',{ascending:false}).limit(250)
      if(error)throw error
      setRows(data||[])
    }catch(error){
      setRows([])
      onNotice?.('Gaming suite: '+(error.message||'Unable to load community entries.'))
    }finally{
      setLoading(false)
    }
  },[supabase,cid,onNotice])
  useEffect(()=>{refresh()},[refresh])
  useEffect(()=>{setValues(['','','']);setSearch('')},[active,cid])
  const visible=useMemo(()=>rows.filter(x=>x.kind===active && [x.title,x.description,x.metadata?.detail,x.metadata?.extra].join(' ').toLowerCase().includes(search.toLowerCase())),[rows,active,search])
  async function create(event){
    event.preventDefault()
    if(!cid)return onNotice?.('Select a server first.')
    if(!values[0].trim())return
    setBusy(true)
    try{
      const [title,description,extra]=values
      const {error}=await supabase.from('nexora_gaming_hub_items').insert({community_id:cid,created_by:userId,kind:active,title:title.trim(),description:description.trim(),metadata:{detail:extra.trim()}})
      if(error)throw error
      setValues(['','',''])
      onNotice?.(kindLabels[active]+' published.')
      await refresh()
    }catch(error){onNotice?.(error.message||'Unable to publish this entry.')}
    finally{setBusy(false)}
  }
  async function participate(item,action){
    if(busy)return
    setBusy(true)
    try{
      const {error}=await supabase.from('nexora_gaming_hub_items').insert({community_id:cid,created_by:userId,kind:active+'_activity',title:action,description:item.title,metadata:{parent_id:item.id}})
      if(error)throw error
      onNotice?.('Your participation was recorded.')
      await refresh()
    }catch(error){onNotice?.(error.message||'Unable to record participation.')}
    finally{setBusy(false)}
  }
  async function remove(item){
    if(busy)return
    setBusy(true)
    try{
      const {error}=await supabase.from('nexora_gaming_hub_items').delete().eq('id',item.id)
      if(error)throw error
      onNotice?.('Entry removed.')
      await refresh()
    }catch(error){onNotice?.(error.message||'Unable to remove this entry.')}
    finally{setBusy(false)}
  }
  const input=(index,placeholder)=><input value={values[index]} onChange={e=>setValues(v=>v.map((x,i)=>i===index?e.target.value:x))} placeholder={placeholder} maxLength={index===0?100:500}/>
  return <main className="nexora-gaming-hub">
    <header className="nexora-gaming-header"><div><span>NEXORA GAMING & COMMUNITY</span><h1>Play together. Build together.</h1><p>Ten community experiences, managed from this server.</p></div><button type="button" onClick={refresh} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing':'Refresh'}</button></header>
    <div className="nexora-gaming-layout">
      <nav className="nexora-gaming-nav" aria-label="Gaming and community features">
        {modules.map(([id,label,Icon,description])=><button type="button" key={id} className={active===id?'active':''} onClick={()=>setActive(id)}><Icon size={16}/><span>{label}</span></button>)}
      </nav>
      <section className="nexora-gaming-content">
        <div className="nexora-gaming-section-head"><div><small>COMMUNITY FEATURE</small><h2>{module[1]}</h2><p>{module[3]}</p></div><span>{visible.length} {visible.length===1?'entry':'entries'}</span></div>
        {!cid?<div className="nexora-gaming-empty">Select a community to use these features.</div>:<>
          <form className="nexora-gaming-create" onSubmit={create}>
            <strong><Plus size={16}/> Create {module[1].toLowerCase()} entry</strong>
            <label>{defaults[active][0]}{input(0,defaults[active][0])}</label>
            <label>{defaults[active][1]}{input(1,defaults[active][1])}</label>
            <label>{defaults[active][2]}{input(2,defaults[active][2])}</label>
            <button type="submit" disabled={busy||!values[0].trim()}>{busy?'Saving…':'Publish'}</button>
          </form>
          <div className="nexora-gaming-list-tools"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={'Search '+module[1].toLowerCase()+'…'}/><button type="button" onClick={refresh} disabled={loading}><RefreshCw size={14}/></button></div>
          <div className="nexora-gaming-list">
            {visible.map(item=>{
              const participants=rows.filter(row=>row.kind===active+'_activity'&&row.metadata?.parent_id===item.id)
              const alreadyParticipating=participants.some(row=>row.created_by===userId)
              const actionLabel=active==='reputation'?'Endorse':active==='collectibles'?'Save':'Join'
              const completedLabel=active==='reputation'?'Endorsed':active==='collectibles'?'Saved':'Joined'
              return <article key={item.id}>
                <div className="nexora-gaming-card-top"><strong>{item.title}</strong><small>{new Date(item.created_at).toLocaleDateString()}</small></div>
                {item.description&&<p>{item.description}</p>}
                {item.metadata?.detail&&<span className="nexora-gaming-meta">{item.metadata.detail}</span>}
                <footer><span>By {item.created_by===userId?'you':'community member'} · {participants.length} {active==='reputation'?'endorsements':'participants'}</span><div><button type="button" disabled={busy||alreadyParticipating} onClick={()=>participate(item,active==='reputation'?'Endorsed':active==='collectibles'?'Saved':'Joined')}>{alreadyParticipating?completedLabel:actionLabel}</button>{item.created_by===userId&&<button type="button" className="subtle" disabled={busy} onClick={()=>remove(item)}>Delete</button>}</div></footer>
              </article>
            })}
            {!loading&&visible.length===0&&<div className="nexora-gaming-empty">Nothing here yet. Create the first {module[1].toLowerCase()} entry for this community.</div>}
            {loading&&<div className="nexora-gaming-empty">Loading community entries…</div>}
          </div>
          {active==='watch'&&<p className="nexora-gaming-note"><Video size={14}/> Watch parties currently schedule a shared session and store a video link. Synchronized playback requires a future provider integration.</p>}
          {active==='music'&&<p className="nexora-gaming-note"><Headphones size={14}/> This is a shared request queue. Playback uses the existing Nexora Music bot and supported audio sources; external streaming providers are not embedded.</p>}
          {active==='map'&&<p className="nexora-gaming-note"><Compass size={14}/> This first version uses user-entered region text, not live GPS. Never post a private home address.</p>}
          {active==='tournaments'&&<p className="nexora-gaming-note"><CalendarDays size={14}/> Entries organize tournament announcements. Automated brackets and match verification are future upgrades.</p>}
        </>}
      </section>
    </div>
  </main>
}
