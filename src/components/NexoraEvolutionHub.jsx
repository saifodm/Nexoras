import { useCallback, useEffect, useState } from 'react'
import {
  Activity, Award, Bell, Bookmark, CalendarDays, Check, ChevronRight, CircleHelp,
  Crown, FileDown, FolderArchive, Gamepad2, Heart, MessageSquare, Palette, Plus,
  Radio, RefreshCw, ShieldCheck, Sparkles, Star, Store, ThumbsUp, Trophy, Users,
  Video, X
} from 'lucide-react'

const features = [
  ['levels','Leveling & Leaderboards',Trophy,'Progress, XP and community rankings.'],
  ['events','Events 2.0',CalendarDays,'RSVPs, attendance and upcoming events.'],
  ['forums','Advanced Forums',MessageSquare,'Replies, reactions and saved discussions.'],
  ['achievements','Achievements',Award,'Your XP milestones and official badges.'],
  ['creator','Creator Studio',Crown,'Build a public creator profile and portfolio.'],
  ['analytics','Community Analytics',Activity,'Understand growth and community activity.'],
  ['notifications','Smart Notifications',Bell,'Choose which updates reach you.'],
  ['onboarding','Onboarding Builder',Users,'Configure the welcome and rules experience.'],
  ['themes','Theme Marketplace',Palette,'Open Nexora’s existing theme collection.'],
  ['backups','Backup & Restore',FolderArchive,'Protect and restore community structure.']
]
const defaultPreferences = { community_events:true, forum_replies:true, friend_activity:true, creator_updates:false, weekly_digest:false }

export default function NexoraEvolutionHub({supabase,userId,profile,community,onNotice,onOpenThemes}) {
  const [active,setActive]=useState('levels')
  const [busy,setBusy]=useState(false)
  const [loading,setLoading]=useState(false)
  const [xp,setXp]=useState(null),[leaderboard,setLeaderboard]=useState([]),[badges,setBadges]=useState([])
  const [events,setEvents]=useState([]),[rsvps,setRsvps]=useState([])
  const [posts,setPosts]=useState([]),[replies,setReplies]=useState([]),[reactions,setReactions]=useState([]),[bookmarks,setBookmarks]=useState([])
  const [creator,setCreator]=useState({handle:'',bio:'',website_url:'',is_public:true})
  const [prefs,setPrefs]=useState(defaultPreferences)
  const [onboarding,setOnboarding]=useState({welcome_title:'Welcome to our community',welcome_message:'',rules:[],require_rules_acceptance:true})
  const [rulesText,setRulesText]=useState('')
  const [analytics,setAnalytics]=useState(null),[backups,setBackups]=useState([])
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[starts,setStarts]=useState(''),[replyDraft,setReplyDraft]=useState({})
  const cid=community?.id

  const load = useCallback(async () => {
    if(!userId)return
    setLoading(true)
    const tasks = await Promise.all([
      supabase.from('nexora_xp_profiles').select('user_id,xp,level').eq('user_id',userId).maybeSingle(),
      supabase.from('nexora_xp_profiles').select('user_id,xp,level').order('xp',{ascending:false}).limit(10),
      supabase.from('nexora_user_badges').select('*').eq('user_id',userId).order('granted_at',{ascending:false}),
      cid ? supabase.from('nexora_community_events').select('*').eq('community_id',cid).order('starts_at').limit(40) : Promise.resolve({data:[]}),
      cid ? supabase.from('nexora_forum_posts').select('*').eq('community_id',cid).order('created_at',{ascending:false}).limit(40) : Promise.resolve({data:[]}),
      supabase.from('nexora_creator_profiles').select('*').eq('user_id',userId).maybeSingle(),
      supabase.from('nexora_notification_preferences').select('preferences').eq('user_id',userId).maybeSingle(),
      cid ? supabase.from('nexora_community_onboarding').select('*').eq('community_id',cid).maybeSingle() : Promise.resolve({data:null}),
      cid ? supabase.rpc('nexora_community_get_suite_analytics',{_community_id:cid}) : Promise.resolve({data:null}),
      cid ? supabase.from('nexora_community_backups').select('id,label,created_at').eq('community_id',cid).order('created_at',{ascending:false}).limit(20) : Promise.resolve({data:[]}),
      supabase.from('nexora_forum_bookmarks').select('post_id').eq('user_id',userId)
    ])
    setXp(tasks[0].data||{xp:0,level:1});setLeaderboard(tasks[1].data||[]);setBadges(tasks[2].data||[])
    setEvents(tasks[3].data||[]);setPosts(tasks[4].data||[])
    if(tasks[5].data)setCreator({handle:tasks[5].data.handle||'',bio:tasks[5].data.bio||'',website_url:tasks[5].data.website_url||'',is_public:tasks[5].data.is_public})
    if(tasks[6].data?.preferences)setPrefs({...defaultPreferences,...tasks[6].data.preferences})
    if(tasks[7].data){setOnboarding(tasks[7].data);setRulesText((tasks[7].data.rules||[]).join('\n'))}
    setAnalytics(tasks[8].data||null);setBackups(tasks[9].data||[]);setBookmarks((tasks[10].data||[]).map(x=>x.post_id))
    const firstError=tasks.filter((_,index)=>index!==8).find(x=>x.error)?.error
    if(firstError && !String(firstError.message||'').includes('does not exist')) onNotice?.(firstError.message)
    setLoading(false)
  },[supabase,userId,cid,onNotice])

  useEffect(()=>{load()},[load])
  useEffect(()=>{
    let live=true
    async function loadFeatureDetails(){
      if(!userId||!cid)return
      if(active==='events'){
        const ids=events.map(x=>x.id)
        if(ids.length){const {data}=await supabase.from('nexora_community_event_rsvps').select('event_id,user_id,response').in('event_id',ids);if(live)setRsvps(data||[])}
      }
      if(active==='forums'){
        const ids=posts.map(x=>x.id)
        if(ids.length){
          const [r,a]=await Promise.all([
            supabase.from('nexora_forum_replies').select('*').in('post_id',ids).order('created_at'),
            supabase.from('nexora_forum_reactions').select('*').in('post_id',ids)
          ])
          if(live){setReplies(r.data||[]);setReactions(a.data||[])}
        }
      }
    }
    loadFeatureDetails()
    return()=>{live=false}
  },[active,userId,cid,events,posts,supabase])

  async function run(action,success){
    if(busy)return
    setBusy(true)
    try{await action();onNotice?.(success);await load()}
    catch(e){onNotice?.(e.message||'Something went wrong.')}
    finally{setBusy(false)}
  }
  async function createEvent(e){
    e.preventDefault()
    if(!cid)return onNotice?.('Select a community first.')
    if(!title.trim()||!starts)return onNotice?.('Enter an event title and start time.')
    await run(async()=>{const {error}=await supabase.rpc('nexora_community_create_event',{_community_id:cid,_title:title,_description:description,_starts_at:new Date(starts).toISOString(),_ends_at:null,_location:'',_channel_id:null});if(error)throw error;setTitle('');setDescription('');setStarts('')},'Event created.')
  }
  async function rsvp(eventId,response){await run(async()=>{const {error}=await supabase.rpc('nexora_community_rsvp_event',{_event_id:eventId,_response:response});if(error)throw error},'Your RSVP has been saved.')}
  async function reply(postId,e){
    e.preventDefault();const body=(replyDraft[postId]||'').trim();if(!body)return
    await run(async()=>{const {error}=await supabase.from('nexora_forum_replies').insert({post_id:postId,author_id:userId,body});if(error)throw error;setReplyDraft(v=>({...v,[postId]:''}))},'Reply posted.')
  }
  async function toggleReaction(postId,reaction){
    const exists=reactions.some(x=>x.post_id===postId&&x.user_id===userId&&x.reaction===reaction)
    await run(async()=>{const q=exists?supabase.from('nexora_forum_reactions').delete().match({post_id:postId,user_id:userId,reaction}):supabase.from('nexora_forum_reactions').insert({post_id:postId,user_id:userId,reaction});const {error}=await q;if(error)throw error},exists?'Reaction removed.':'Reaction added.')
  }
  async function toggleBookmark(postId){
    const exists=bookmarks.includes(postId)
    await run(async()=>{const q=exists?supabase.from('nexora_forum_bookmarks').delete().match({post_id:postId,user_id:userId}):supabase.from('nexora_forum_bookmarks').insert({post_id:postId,user_id:userId});const {error}=await q;if(error)throw error},exists?'Bookmark removed.':'Discussion saved.')
  }
  async function saveCreator(e){
    e.preventDefault()
    await run(async()=>{const {error}=await supabase.from('nexora_creator_profiles').upsert({user_id:userId,...creator,handle:creator.handle.trim().replace(/^@/,''),updated_at:new Date().toISOString()});if(error)throw error},'Creator profile saved.')
  }
  async function savePreferences(next){setPrefs(next);await run(async()=>{const {error}=await supabase.from('nexora_notification_preferences').upsert({user_id:userId,preferences:next,updated_at:new Date().toISOString()});if(error)throw error},'Notification preferences saved.')}
  async function saveOnboarding(e){
    e.preventDefault();if(!cid)return
    const rules=rulesText.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,20)
    await run(async()=>{const {error}=await supabase.rpc('nexora_community_save_onboarding',{_community_id:cid,_welcome_title:onboarding.welcome_title,_welcome_message:onboarding.welcome_message,_rules:rules,_require_rules_acceptance:onboarding.require_rules_acceptance});if(error)throw error},'Onboarding settings saved.')
  }
  async function createBackup(){if(!cid)return onNotice?.('Select a community first.');await run(async()=>{const {error}=await supabase.rpc('nexora_community_create_backup',{_community_id:cid,_label:'Manual backup'});if(error)throw error},'Community backup created.')}
  async function restoreBackup(id){await run(async()=>{const {error}=await supabase.rpc('nexora_community_restore_backup',{_backup_id:id});if(error)throw error},'Backup restored. Existing channels with matching names were preserved.')}

  const currentXp=Number(xp?.xp||0),level=Number(xp?.level||1),nextLevel=level*level*100,previousLevel=(level-1)*(level-1)*100
  const progress=Math.max(0,Math.min(100,((currentXp-previousLevel)/Math.max(1,nextLevel-previousLevel))*100))
  const tabContent = () => {
    if(active==='levels')return <section className="nexora-evolution-panel"><div className="nexora-evolution-level-card"><div><small>YOUR NEXORA LEVEL</small><strong>Level {level}</strong><p>{currentXp.toLocaleString()} total XP · {(Math.max(0,nextLevel-currentXp)).toLocaleString()} XP to next level</p><div className="nexora-evolution-progress"><i style={{width:progress+'%'}}/></div></div><Trophy size={42}/></div><h2>Top 10 members</h2><div className="nexora-evolution-list">{leaderboard.map((x,i)=><article key={x.user_id}><b>#{i+1}</b><span>{x.user_id===userId?(profile?.display_name||'You'):'Nexora member'}</span><strong>Lv. {x.level} · {Number(x.xp).toLocaleString()} XP</strong></article>)}</div>{!leaderboard.length&&<p className="nexora-evolution-empty">No XP rankings yet.</p>}</section>
    if(active==='events')return <section className="nexora-evolution-panel"><h2>Community Events 2.0</h2>{cid?<form className="nexora-evolution-form" onSubmit={createEvent}><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Event title" maxLength={120}/><input type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)}/><textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="What is this event about?"/><button disabled={busy}><Plus size={15}/> Create event</button></form>:<p className="nexora-evolution-empty">Choose a community to manage its events.</p>}{events.map(x=>{const mine=rsvps.find(r=>r.event_id===x.id&&r.user_id===userId);const count=rsvps.filter(r=>r.event_id===x.id&&r.response==='going').length;return <article className="nexora-evolution-card" key={x.id}><strong>{x.title}</strong><p>{x.description}</p><small>{new Date(x.starts_at).toLocaleString()} · {count} going</small><div className="nexora-evolution-actions"><button onClick={()=>rsvp(x.id,'going')} disabled={busy||mine?.response==='going'}><Check size={14}/> Going</button><button onClick={()=>rsvp(x.id,'interested')} disabled={busy||mine?.response==='interested'}>Interested</button></div></article>})}{!events.length&&<p className="nexora-evolution-empty">No community events scheduled.</p>}</section>
    if(active==='forums')return <section className="nexora-evolution-panel"><h2>Advanced Forums</h2>{posts.map(p=><article className="nexora-evolution-card" key={p.id}><div className="nexora-evolution-card-heading"><strong>{p.title}</strong><button title="Save discussion" onClick={()=>toggleBookmark(p.id)}><Bookmark size={15} fill={bookmarks.includes(p.id)?'currentColor':'none'}/></button></div><p>{p.body}</p><small>{(p.tags||[]).join(' · ')}</small><div className="nexora-evolution-actions"><button onClick={()=>toggleReaction(p.id,'like')}><ThumbsUp size={14}/> {reactions.filter(x=>x.post_id===p.id&&x.reaction==='like').length}</button><button onClick={()=>toggleReaction(p.id,'helpful')}><Star size={14}/> Helpful</button><button onClick={()=>toggleReaction(p.id,'celebrate')}><Heart size={14}/> Celebrate</button></div><div className="nexora-evolution-replies">{replies.filter(r=>r.post_id===p.id).map(r=><p key={r.id}>{r.body}</p>)}</div><form className="nexora-evolution-inline-form" onSubmit={e=>reply(p.id,e)}><input value={replyDraft[p.id]||''} onChange={e=>setReplyDraft(v=>({...v,[p.id]:e.target.value}))} placeholder="Write a reply…"/><button disabled={busy||!(replyDraft[p.id]||'').trim()}><Plus size={14}/></button></form></article>)}{!posts.length&&<p className="nexora-evolution-empty">No forum discussions in this community yet. Create one in Nexora Universe → Forum Channels.</p>}</section>
    if(active==='achievements')return <section className="nexora-evolution-panel"><h2>Achievements & Badge Showcase</h2><div className="nexora-evolution-badge-grid">{badges.map(b=><article key={b.id}><Award size={22}/><strong>{b.badge_key.replaceAll('-',' ')}</strong><small>{b.source==='admin'?'Official Nexora badge':'XP milestone'} · {new Date(b.granted_at).toLocaleDateString()}</small></article>)}</div>{!badges.length&&<p className="nexora-evolution-empty">Your earned badges will appear here as you reach milestones or receive an official award.</p>}<p className="nexora-evolution-note">Your existing XP and badge system is reused. This page does not grant itself rewards.</p></section>
    if(active==='creator')return <section className="nexora-evolution-panel"><h2>Creator Studio</h2><p>Set up a public creator card that other Nexora members can discover.</p><form className="nexora-evolution-form" onSubmit={saveCreator}><label>CREATOR HANDLE<input required minLength={3} maxLength={24} value={creator.handle} onChange={e=>setCreator(v=>({...v,handle:e.target.value.replace(/[^a-zA-Z0-9_]/g,'')}))} placeholder="your_creator_name"/></label><label>ABOUT YOU<textarea maxLength={500} value={creator.bio} onChange={e=>setCreator(v=>({...v,bio:e.target.value}))} placeholder="What do you create?"/></label><label>WEBSITE OR PORTFOLIO<input type="url" maxLength={300} value={creator.website_url} onChange={e=>setCreator(v=>({...v,website_url:e.target.value}))} placeholder="https://example.com"/></label><label className="nexora-evolution-check"><input type="checkbox" checked={creator.is_public} onChange={e=>setCreator(v=>({...v,is_public:e.target.checked}))}/> Show my creator profile to Nexora members</label><button disabled={busy}><Check size={15}/> Save creator profile</button></form></section>
    if(active==='analytics')return <section className="nexora-evolution-panel"><h2>Community Analytics</h2>{cid&&analytics?<div className="nexora-evolution-stats">{[['Members',analytics.members],['Channels',analytics.channels],['Upcoming events',analytics.upcoming_events],['Event RSVPs',analytics.event_rsvps],['Onboarding completions',analytics.onboarding_completions]].map(([k,v])=><article key={k}><small>{k}</small><strong>{Number(v||0).toLocaleString()}</strong></article>)}</div>:<p className="nexora-evolution-empty">Select a community where you have management permissions to view analytics.</p>}</section>
    if(active==='notifications')return <section className="nexora-evolution-panel"><h2>Smart Notifications</h2><p>Choose the types of updates Nexora should include in your notification experience.</p><div className="nexora-evolution-preferences">{[['community_events','Community event reminders'],['forum_replies','Replies to my forum discussions'],['friend_activity','Friends activity'],['creator_updates','Creator updates'],['weekly_digest','Weekly activity digest']].map(([key,label])=><label key={key}><span>{label}</span><input type="checkbox" checked={!!prefs[key]} onChange={e=>savePreferences({...prefs,[key]:e.target.checked})}/></label>)}</div><small className="nexora-evolution-note">These preferences are saved to your Nexora account. Delivery channels depend on the notification services enabled by Nexora.</small></section>
    if(active==='onboarding')return <section className="nexora-evolution-panel"><h2>Community Onboarding Builder</h2>{cid?<form className="nexora-evolution-form" onSubmit={saveOnboarding}><label>WELCOME TITLE<input value={onboarding.welcome_title} maxLength={100} onChange={e=>setOnboarding(v=>({...v,welcome_title:e.target.value}))}/></label><label>WELCOME MESSAGE<textarea value={onboarding.welcome_message} maxLength={1500} onChange={e=>setOnboarding(v=>({...v,welcome_message:e.target.value}))}/></label><label>COMMUNITY RULES <small>One rule per line, up to 20.</small><textarea value={rulesText} onChange={e=>setRulesText(e.target.value)} placeholder="Be respectful…&#10;Keep content in the right channels…"/></label><label className="nexora-evolution-check"><input type="checkbox" checked={onboarding.require_rules_acceptance} onChange={e=>setOnboarding(v=>({...v,require_rules_acceptance:e.target.checked}))}/> Require members to accept the rules</label><button disabled={busy}><Check size={15}/> Save onboarding</button></form>:<p className="nexora-evolution-empty">Select a community to configure onboarding.</p>}</section>
    if(active==='themes')return <section className="nexora-evolution-panel"><h2>Theme Marketplace</h2><p>Nexora already includes an official theme collection with Plus and Plus Max access controls.</p><button onClick={onOpenThemes}><Palette size={15}/> Open Theme Marketplace</button></section>
    return <section className="nexora-evolution-panel"><h2>Community Backup & Restore</h2>{cid?<><p>Backups include community categories and channel structure. Restoring adds missing items and keeps existing channels with matching names.</p><button onClick={createBackup} disabled={busy}><FileDown size={15}/> Create backup</button><div className="nexora-evolution-list">{backups.map(b=><article key={b.id}><span><strong>{b.label}</strong><small>{new Date(b.created_at).toLocaleString()}</small></span><button onClick={()=>restoreBackup(b.id)} disabled={busy}>Restore</button></article>)}</div>{!backups.length&&<p className="nexora-evolution-empty">No backups yet.</p>}</>:<p className="nexora-evolution-empty">Select a community where you have management permissions to create or restore backups.</p>}</section>
  }
  const activeFeature=features.find(x=>x[0]===active)
  return <main className="nexora-evolution-page">
    <header className="nexora-evolution-header"><div><small>NEXORA EVOLUTION</small><h1>Make your community thrive.</h1><p>Progress, creator tools, community insights and better experiences.</p></div><button onClick={load} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing':'Refresh'}</button></header>
    <div className="nexora-evolution-layout">
      <nav className="nexora-evolution-nav">{features.map(([id,label,Icon,sub])=><button key={id} className={active===id?'active':''} onClick={()=>setActive(id)}><Icon size={17}/><span><strong>{label}</strong><small>{sub}</small></span><ChevronRight size={14}/></button>)}</nav>
      <div className="nexora-evolution-content"><div className="nexora-evolution-title"><div><small>{activeFeature?.[1]}</small><h2>{activeFeature?.[3]}</h2></div>{cid&&<span>{community?.name||'Selected community'}</span>}</div>{tabContent()}</div>
    </div>
  </main>
}
