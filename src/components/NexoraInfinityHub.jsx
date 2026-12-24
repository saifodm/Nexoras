import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, Bot, Bell, Bookmark, Check, ChevronRight, CircleHelp, Code2, Copy,
  ExternalLink, Gamepad2, Github, Heart, Link2, MessageCircle, MessageSquare,
  MonitorPlay, Plus, Radio, RefreshCw, Rocket, Send, ShieldCheck, Sparkles,
  Store, Twitch, Users, Video, Youtube, Zap
} from 'lucide-react'

const modules = [
  ['assistant','AI Assistant',Bot,'Community knowledge base and answer search.'],
  ['automod','Advanced AutoMod',ShieldCheck,'Manage existing automatic protection rules.'],
  ['groups','Group DMs & Calls',Users,'Private group conversations with friends.'],
  ['overlay','Stream Overlay',MonitorPlay,'Create a browser-source overlay for streams.'],
  ['integrations','Integrations Hub',Link2,'Manage community integration connections.'],
  ['automation','Automation Builder',Zap,'Design and save workflow drafts.'],
  ['social','Nexora Social',Activity,'Share updates and react to community posts.'],
  ['updates','Update Center',Rocket,'See what is new in Nexora.'],
  ['creator','Creator Monetization',Store,'Prepare creator offers for payment activation.'],
  ['mobile','Mobile Companion',Video,'Use a compact layout on smaller screens.']
]
const providers = [
  ['github','GitHub',Github,'Issues, repository and release updates.'],
  ['twitch','Twitch',Twitch,'Live stream notifications.'],
  ['youtube','YouTube',Youtube,'New video and live stream notifications.'],
  ['reddit','Reddit',MessageCircle,'Community discussion notifications.'],
  ['webhook','Custom webhook',Code2,'External event delivery endpoint.']
]
const updates = [
  ['Nexora Infinity','A new workspace for AI knowledge, group conversations, creator tools and community integrations.'],
  ['Nexora Evolution','Leaderboards, creator profiles, event RSVPs, forum replies and community tools.'],
  ['Nexora Universe','Social activity, events, voice shortcuts, forums, marketplace and account tools.'],
  ['Nexora Bot','Inline commands, moderation tools, polls, reminders and welcome automation.'],
  ['Plus Max','Advanced profiles, themes, customization and creator-focused tools.']
]

export default function NexoraInfinityHub({supabase,userId,community,profile,allMembers=[],friends=[],userRole,onNotice,onOpenVoice}) {
  const [active,setActive]=useState('assistant')
  const [busy,setBusy]=useState(false)
  const [loading,setLoading]=useState(false)
  const [knowledge,setKnowledge]=useState([])
  const [question,setQuestion]=useState('')
  const [answer,setAnswer]=useState(null)
  const [knowledgeTitle,setKnowledgeTitle]=useState('')
  const [knowledgeBody,setKnowledgeBody]=useState('')
  const [automod,setAutomod]=useState({block_invites:false,block_external_links:false,block_banned_words:false,anti_spam:false,max_messages_per_10_seconds:6,banned_words:[],block_mass_mentions:false,max_mentions_per_message:5})
  const [automodWords,setAutomodWords]=useState('')
  const [automodEvents,setAutomodEvents]=useState([])
  const [groupRows,setGroupRows]=useState([])
  const [groupMembers,setGroupMembers]=useState({})
  const [selectedGroup,setSelectedGroup]=useState('')
  const [groupMessages,setGroupMessages]=useState([])
  const [groupDraft,setGroupDraft]=useState('')
  const [groupName,setGroupName]=useState('')
  const [selectedFriends,setSelectedFriends]=useState([])
  const [overlays,setOverlays]=useState([])
  const [overlayTitle,setOverlayTitle]=useState('My Nexora Overlay')
  const [integrations,setIntegrations]=useState([])
  const [automationDrafts,setAutomationDrafts]=useState([])
  const [workflowName,setWorkflowName]=useState('')
  const [workflowTrigger,setWorkflowTrigger]=useState('member_joins')
  const [workflowAction,setWorkflowAction]=useState('post_message')
  const [socialPosts,setSocialPosts]=useState([])
  const [socialDraft,setSocialDraft]=useState('')
  const [offerRows,setOfferRows]=useState([])
  const [offerTitle,setOfferTitle]=useState('')
  const [offerDescription,setOfferDescription]=useState('')
  const [offerPrice,setOfferPrice]=useState('')

  const cid=community?.id
  const canManage=Boolean(community && (community.owner_id===userId || ['owner','admin'].includes(userRole)))
  const friendMembers=useMemo(()=>allMembers.filter(member=>friends.includes(member.id)&&member.id!==userId),[allMembers,friends,userId])
  const refresh=useCallback(async()=>{
    if(!userId)return
    setLoading(true)
    const jobs=await Promise.all([
      cid?supabase.from('nexora_ai_knowledge_entries').select('*').eq('community_id',cid).order('updated_at',{ascending:false}):Promise.resolve({data:[]}),
      cid?supabase.from('nexora_automod_settings').select('*').eq('community_id',cid).maybeSingle():Promise.resolve({data:null}),
      cid?supabase.from('nexora_automod_events').select('id,rule_key,reason,created_at').eq('community_id',cid).order('created_at',{ascending:false}).limit(15):Promise.resolve({data:[]}),
      supabase.from('nexora_group_members').select('group_id,user_id').eq('user_id',userId),
      supabase.from('nexora_stream_overlays').select('*').eq('owner_id',userId).order('created_at',{ascending:false}),
      cid?supabase.from('nexora_integration_connections').select('*').eq('community_id',cid).order('created_at',{ascending:false}):Promise.resolve({data:[]}),
      cid?supabase.from('nexora_automation_drafts').select('*').eq('community_id',cid).order('created_at',{ascending:false}):Promise.resolve({data:[]}),
      supabase.from('nexora_social_posts').select('*').order('created_at',{ascending:false}).limit(30),
      supabase.from('nexora_creator_offers').select('*').eq('creator_id',userId).order('created_at',{ascending:false})
    ])
    setKnowledge(jobs[0].data||[])
    if(jobs[1].data){setAutomod(jobs[1].data);setAutomodWords((jobs[1].data.banned_words||[]).join('\n'))}
    setAutomodEvents(jobs[2].data||[])
    const memberships=jobs[3].data||[]
    if(memberships.length){
      const ids=[...new Set(memberships.map(x=>x.group_id))]
      const [groups,members]=await Promise.all([
        supabase.from('nexora_group_conversations').select('*').in('id',ids).order('updated_at',{ascending:false}),
        supabase.from('nexora_group_members').select('group_id,user_id').in('group_id',ids)
      ])
      setGroupRows(groups.data||[])
      const map={};(members.data||[]).forEach(x=>(map[x.group_id]??=[]).push(x.user_id));setGroupMembers(map)
    }else{setGroupRows([]);setGroupMembers({})}
    setOverlays(jobs[4].data||[]);setIntegrations(jobs[5].data||[]);setAutomationDrafts(jobs[6].data||[]);setSocialPosts(jobs[7].data||[]);setOfferRows(jobs[8].data||[])
    const err=jobs.find((x,i)=>x?.error && ![1,2].includes(i))?.error
    if(err && !String(err.message||'').includes('does not exist'))onNotice?.(err.message)
    setLoading(false)
  },[supabase,userId,cid,onNotice])
  useEffect(()=>{refresh()},[refresh])

  useEffect(()=>{
    if(!selectedGroup)return
    let live=true
    const loadMessages=async()=>{
      const {data,error}=await supabase.from('nexora_group_messages').select('*').eq('group_id',selectedGroup).order('created_at',{ascending:true}).limit(100)
      if(!live)return
      if(error)onNotice?.(error.message);else setGroupMessages(data||[])
    }
    loadMessages()
    const channel=supabase.channel('nexora-group-'+selectedGroup).on('postgres_changes',{event:'INSERT',schema:'public',table:'nexora_group_messages',filter:'group_id=eq.'+selectedGroup},payload=>setGroupMessages(current=>current.some(x=>x.id===payload.new.id)?current:[...current,payload.new])).subscribe()
    return()=>{live=false;supabase.removeChannel(channel)}
  },[selectedGroup,supabase,onNotice])

  async function perform(action,success){
    if(busy)return
    setBusy(true)
    try{const result=await action();if(result?.error)throw result.error;onNotice?.(success);await refresh()}
    catch(error){onNotice?.(error?.message||'The action could not be completed.')}
    finally{setBusy(false)}
  }
  async function saveKnowledge(e){
    e.preventDefault();if(!cid||!knowledgeTitle.trim()||!knowledgeBody.trim())return
    await perform(()=>supabase.from('nexora_ai_knowledge_entries').insert({community_id:cid,created_by:userId,title:knowledgeTitle.trim(),content:knowledgeBody.trim(),is_published:true}), 'Knowledge article published.')
    setKnowledgeTitle('');setKnowledgeBody('')
  }
  function searchKnowledge(e){
    e.preventDefault()
    const words=question.toLowerCase().split(/\W+/).filter(x=>x.length>2)
    const ranked=knowledge.filter(x=>x.is_published).map(item=>({item,score:words.reduce((n,w)=>n+((item.title+' '+item.content).toLowerCase().includes(w)?1:0),0)})).sort((a,b)=>b.score-a.score)
    setAnswer(ranked[0]?.score?ranked[0].item:null)
  }
  async function saveAutomod(){
    if(!cid)return
    const words=[...new Set(automodWords.split(/[\n,]/).map(x=>x.trim().toLowerCase()).filter(Boolean))].slice(0,30)
    await perform(async()=>{const base=await supabase.rpc('nexora_automod_save_settings',{_community_id:cid,_block_invites:automod.block_invites,_block_external_links:automod.block_external_links,_block_banned_words:automod.block_banned_words,_anti_spam:automod.anti_spam,_max_messages_per_10_seconds:Number(automod.max_messages_per_10_seconds)||6,_banned_words:words});if(base.error)throw base.error;return supabase.rpc('nexora_automod_save_advanced_settings',{_community_id:cid,_block_mass_mentions:!!automod.block_mass_mentions,_max_mentions_per_message:Number(automod.max_mentions_per_message)||5})}, 'AutoMod settings saved.')
  }
  async function createGroup(e){
    e.preventDefault()
    if(!selectedFriends.length)return onNotice?.('Choose at least one friend.')
    await perform(async()=>{const {data,error}=await supabase.rpc('nexora_group_create',{_name:groupName,_member_ids:selectedFriends});if(error)throw error;setSelectedGroup(data);setSelectedFriends([]);setGroupName('');return {data}},'Group conversation created.')
  }
  async function sendGroupMessage(e){
    e.preventDefault();const body=groupDraft.trim();if(!body||!selectedGroup)return
    setGroupDraft('')
    const {error}=await supabase.from('nexora_group_messages').insert({group_id:selectedGroup,author_id:userId,body})
    if(error){setGroupDraft(body);onNotice?.(error.message)}
  }
  async function createOverlay(e){
    e.preventDefault()
    const token=crypto.randomUUID().replaceAll('-','')
    await perform(()=>supabase.from('nexora_stream_overlays').insert({owner_id:userId,title:overlayTitle.trim()||'My Nexora Overlay',public_token:token,enabled:true}), 'Overlay created. Copy its browser-source URL below.')
  }
  async function addIntegration(provider){
    if(!cid)return onNotice?.('Select a community first.')
    await perform(()=>supabase.from('nexora_integration_connections').upsert({community_id:cid,provider,label:'Default',status:'not_connected',created_by:userId,public_config:{}},{onConflict:'community_id,provider,label'}),'Integration entry added. Provider authorization is not connected yet.')
  }
  async function saveWorkflow(e){
    e.preventDefault();if(!cid)return
    await perform(()=>supabase.from('nexora_automation_drafts').insert({community_id:cid,created_by:userId,name:workflowName,trigger_key:workflowTrigger,action_key:workflowAction,status:'draft',config:{}}),'Workflow draft saved. It will not run until an automation worker is configured.')
    setWorkflowName('')
  }
  async function createSocialPost(e){
    e.preventDefault();if(!socialDraft.trim())return
    await perform(()=>supabase.from('nexora_social_posts').insert({author_id:userId,community_id:cid||null,body:socialDraft.trim(),visibility:cid?'community':'friends'}),'Your update was posted.')
    setSocialDraft('')
  }
  async function react(postId){
    const {error}=await supabase.from('nexora_social_reactions').upsert({post_id:postId,user_id:userId,reaction:'like'})
    if(error)onNotice?.(error.message);else refresh()
  }
  async function createOffer(e){
    e.preventDefault()
    const price=Math.round(Number(offerPrice)*100)
    if(!offerTitle.trim()||!Number.isFinite(price)||price<0||price>1000000)return onNotice?.('Enter a valid offer and price.')
    await perform(()=>supabase.from('nexora_creator_offers').insert({creator_id:userId,title:offerTitle.trim(),description:offerDescription,price_minor:price,currency:'eur',status:'draft'}),'Creator offer saved as a draft. Payments are not enabled for creator offers yet.')
    setOfferTitle('');setOfferDescription('');setOfferPrice('')
  }
  const overlayUrl=id=>window.location.origin+'/nexora-overlay.html?token='+encodeURIComponent(id)
  const module=modules.find(x=>x[0]===active)
  const button=(label,fn,disabled=false)=><button type="button" className="nexora-infinity-button" onClick={fn} disabled={disabled||busy}>{label}</button>

  function renderModule(){
    if(active==='assistant')return <section className="nexora-infinity-panel"><h2><Bot size={19}/> Community Knowledge Assistant</h2><p>Search verified articles saved by your community team. This is a knowledge search tool, not a connected generative AI model yet.</p>{canManage&&<form className="nexora-infinity-form" onSubmit={saveKnowledge}><input value={knowledgeTitle} onChange={e=>setKnowledgeTitle(e.target.value)} placeholder="Article title" maxLength={120}/><textarea value={knowledgeBody} onChange={e=>setKnowledgeBody(e.target.value)} placeholder="Add an answer, guide or community FAQ…" maxLength={12000}/><button disabled={busy||!cid}><Plus size={14}/> Publish knowledge article</button></form>}<form className="nexora-infinity-search" onSubmit={searchKnowledge}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about this community…"/><button><Sparkles size={15}/> Search answers</button></form>{answer&&<article className="nexora-infinity-card"><small>BEST MATCH · {answer.title}</small><p>{answer.content}</p></article>}{question&&answer===null&&<p className="nexora-infinity-muted">No matching answer selected yet. Try a different phrase.</p>}<div className="nexora-infinity-list">{knowledge.filter(x=>x.is_published).map(item=><article key={item.id}><strong>{item.title}</strong><p>{item.content}</p></article>)}</div>{!knowledge.length&&<p className="nexora-infinity-empty">No knowledge articles published for this community yet.</p>}</section>
    if(active==='automod')return <section className="nexora-infinity-panel"><h2><ShieldCheck size={19}/> Advanced AutoMod</h2><p>Uses Nexora's existing database-level message filter. Only community owners and authorized platform staff can save rules.</p>{cid?<><div className="nexora-infinity-toggles">{[['block_invites','Block invite links'],['block_external_links','Block external links'],['block_banned_words','Block configured words'],['anti_spam','Anti-spam rate limit'],['block_mass_mentions','Block mass mentions']].map(([key,label])=><label key={key}><span>{label}</span><input type="checkbox" checked={!!automod[key]} onChange={e=>setAutomod(v=>({...v,[key]:e.target.checked}))}/></label>)}</div><label className="nexora-infinity-label">MESSAGE LIMIT PER 10 SECONDS<input type="number" min="3" max="12" value={automod.max_messages_per_10_seconds} onChange={e=>setAutomod(v=>({...v,max_messages_per_10_seconds:e.target.value}))}/></label><label className="nexora-infinity-label">MAX MENTIONS PER MESSAGE<input type="number" min="2" max="20" value={automod.max_mentions_per_message||5} onChange={e=>setAutomod(v=>({...v,max_mentions_per_message:e.target.value}))}/></label><label className="nexora-infinity-label">BLOCKED WORDS / PHRASES<textarea value={automodWords} onChange={e=>setAutomodWords(e.target.value)} placeholder="One phrase per line"/></label>{button('Save AutoMod rules',saveAutomod,!canManage)}<h3>Recent AutoMod events</h3>{automodEvents.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.rule_key.replaceAll('_',' ')}</strong><p>{x.reason}</p><small>{new Date(x.created_at).toLocaleString()}</small></article>)}</>:<p className="nexora-infinity-empty">Select a community to configure AutoMod.</p>}</section>
    if(active==='groups')return <section className="nexora-infinity-panel"><h2><Users size={19}/> Group DMs</h2><p>Private group conversations are limited to accepted friends. Group voice uses your existing Nexora voice channels.</p><form className="nexora-infinity-form" onSubmit={createGroup}><input value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Group name (optional)" maxLength={80}/><div className="nexora-infinity-friend-picker">{friendMembers.map(member=><label key={member.id}><input type="checkbox" checked={selectedFriends.includes(member.id)} onChange={e=>setSelectedFriends(v=>e.target.checked?[...v,member.id]:v.filter(id=>id!==member.id))}/>{member.display_name||'Nexora friend'}</label>)}</div><button disabled={busy||!selectedFriends.length}><Plus size={14}/> Create group</button></form><div className="nexora-infinity-two-col"><div className="nexora-infinity-list">{groupRows.map(g=><button key={g.id} className={selectedGroup===g.id?'active':''} onClick={()=>setSelectedGroup(g.id)}><strong>{g.name||'Group conversation'}</strong><small>{(groupMembers[g.id]||[]).length} members</small></button>)}</div><div className="nexora-infinity-chat"><div className="nexora-infinity-chat-log">{groupMessages.map(m=><article key={m.id}><strong>{m.author_id===userId?(profile?.display_name||'You'):(allMembers.find(x=>x.id===m.author_id)?.display_name||'Nexora member')}</strong><p>{m.body}</p><small>{new Date(m.created_at).toLocaleTimeString()}</small></article>)}</div>{selectedGroup?<form onSubmit={sendGroupMessage}><input value={groupDraft} onChange={e=>setGroupDraft(e.target.value)} placeholder="Message this group…"/><button><Send size={15}/></button></form>:<p className="nexora-infinity-empty">Choose a group to view its messages.</p>}</div></div>{button('Open existing voice channels',onOpenVoice)}</section>
    if(active==='overlay')return <section className="nexora-infinity-panel"><h2><MonitorPlay size={19}/> Stream Overlay</h2><p>Create a Nexora-branded browser source for OBS or another streaming tool.</p><form className="nexora-infinity-form" onSubmit={createOverlay}><input value={overlayTitle} onChange={e=>setOverlayTitle(e.target.value)} maxLength={80}/><button disabled={busy}><Plus size={14}/> Create overlay</button></form>{overlays.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.title}</strong><small>{x.enabled?'Enabled':'Disabled'}</small><input readOnly value={overlayUrl(x.public_token)}/><div className="nexora-infinity-actions"><button onClick={()=>navigator.clipboard?.writeText(overlayUrl(x.public_token)).then(()=>onNotice?.('Overlay URL copied.')).catch(()=>onNotice?.('Copy failed.'))}><Copy size={14}/> Copy browser source</button><button onClick={()=>supabase.from('nexora_stream_overlays').update({enabled:!x.enabled}).eq('id',x.id).then(({error})=>error?onNotice?.(error.message):refresh())}>{x.enabled?'Disable':'Enable'}</button></div></article>)}{!overlays.length&&<p className="nexora-infinity-empty">No overlays created yet.</p>}</section>
    if(active==='integrations')return <section className="nexora-infinity-panel"><h2><Link2 size={19}/> Integrations Hub</h2><p>Choose services to register for your community. OAuth authorization and webhook delivery require provider credentials and are not activated by adding a catalogue entry.</p><div className="nexora-infinity-provider-grid">{providers.map(([key,label,Icon,description])=><article key={key}><Icon size={22}/><strong>{label}</strong><p>{description}</p>{button(integrations.some(x=>x.provider===key)?'Registered':'Add integration',()=>addIntegration(key),!cid||integrations.some(x=>x.provider===key)||!canManage)}</article>)}</div><h3>Community connections</h3>{integrations.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.provider.toUpperCase()}</strong><small>{x.status.replaceAll('_',' ')}</small><p>{x.label} · Provider authorization still required.</p></article>)}</section>
    if(active==='automation')return <section className="nexora-infinity-panel"><h2><Zap size={19}/> Automation Builder</h2><p>Design and save workflows. These are drafts only until a server-side automation runner is deployed.</p>{cid?<form className="nexora-infinity-form" onSubmit={saveWorkflow}><input required value={workflowName} onChange={e=>setWorkflowName(e.target.value)} placeholder="Workflow name"/><select value={workflowTrigger} onChange={e=>setWorkflowTrigger(e.target.value)}><option value="member_joins">When a member joins</option><option value="message_contains">When a message contains a phrase</option><option value="event_starts">When an event starts</option><option value="scheduled">On a schedule</option></select><select value={workflowAction} onChange={e=>setWorkflowAction(e.target.value)}><option value="post_message">Post a message</option><option value="assign_role">Assign a role</option><option value="notify_staff">Notify moderators</option><option value="create_reminder">Create a reminder</option></select><button disabled={busy||!canManage}><Plus size={14}/> Save workflow draft</button></form>:<p className="nexora-infinity-empty">Select a community first.</p>}{automationDrafts.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.name}</strong><p>{x.trigger_key.replaceAll('_',' ')} → {x.action_key.replaceAll('_',' ')}</p><small>DRAFT · Not running</small></article>)}</section>
    if(active==='social')return <section className="nexora-infinity-panel"><h2><Activity size={19}/> Nexora Social</h2><p>Share a short update with your current community. Community posts are visible to its members.</p><form className="nexora-infinity-form" onSubmit={createSocialPost}><textarea value={socialDraft} onChange={e=>setSocialDraft(e.target.value)} maxLength={3000} placeholder="What's happening?"/><button disabled={busy||!socialDraft.trim()}><Send size={14}/> Post update</button></form>{socialPosts.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.author_id===userId?(profile?.display_name||'You'):(allMembers.find(m=>m.id===x.author_id)?.display_name||'Nexora member')}</strong><p>{x.body}</p><small>{new Date(x.created_at).toLocaleString()} · {x.visibility}</small><div className="nexora-infinity-actions"><button onClick={()=>react(x.id)}><Heart size={14}/> Like</button></div></article>)}{!socialPosts.length&&<p className="nexora-infinity-empty">No social updates yet.</p>}</section>
    if(active==='updates')return <section className="nexora-infinity-panel"><h2><Rocket size={19}/> Nexora Update Center</h2><p>Product highlights and release notes for this Nexora build.</p>{updates.map((x,i)=><article className="nexora-infinity-card" key={x[0]}><small>RELEASE NOTE · {i===0?'LATEST':'NEXORA'}</small><strong>{x[0]}</strong><p>{x[1]}</p></article>)}</section>
    if(active==='creator')return <section className="nexora-infinity-panel"><h2><Store size={19}/> Creator Monetization</h2><p>Prepare draft offers for future paid memberships or creator perks. Payment collection is not enabled for these offers until a dedicated creator payment flow is configured.</p><form className="nexora-infinity-form" onSubmit={createOffer}><input required value={offerTitle} onChange={e=>setOfferTitle(e.target.value)} placeholder="Offer title"/><textarea value={offerDescription} onChange={e=>setOfferDescription(e.target.value)} placeholder="Describe what supporters receive…"/><input required type="number" min="0" max="10000" step="0.01" value={offerPrice} onChange={e=>setOfferPrice(e.target.value)} placeholder="Monthly price (EUR)"/><button disabled={busy}><Plus size={14}/> Save offer draft</button></form>{offerRows.map(x=><article className="nexora-infinity-card" key={x.id}><strong>{x.title}</strong><p>{x.description}</p><small>{(x.price_minor/100).toFixed(2)} {x.currency.toUpperCase()} · {x.status.toUpperCase()}</small></article>)}</section>
    return <section className="nexora-infinity-panel"><h2><Video size={19}/> Mobile Companion</h2><p>Nexora's responsive companion layout keeps the main tools usable on smaller screens. It uses the same account and community data.</p><div className="nexora-infinity-mobile-preview"><div className="nexora-infinity-mobile-top"><span>N</span><strong>Nexora</strong><small>Mobile view</small></div><div className="nexora-infinity-mobile-content"><div><MessageSquare/><strong>Messages</strong></div><div><Users/><strong>Communities</strong></div><div><Bell/><strong>Notifications</strong></div></div></div><p className="nexora-infinity-muted">Resize the window or open Nexora in a mobile browser to use the compact layout.</p></section>
  }

  return <main className="nexora-infinity-page">
    <header className="nexora-infinity-header"><div><small>NEXORA INFINITY</small><h1>One platform. More possibilities.</h1><p>AI knowledge, community safety, group conversations, creator tools and integrations.</p></div><button onClick={refresh} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing':'Refresh'}</button></header>
    <div className="nexora-infinity-layout"><nav className="nexora-infinity-nav">{modules.map(([id,label,Icon,sub])=><button key={id} className={active===id?'active':''} onClick={()=>setActive(id)}><Icon size={17}/><span><strong>{label}</strong><small>{sub}</small></span><ChevronRight size={14}/></button>)}</nav><div className="nexora-infinity-content"><div className="nexora-infinity-title"><div><small>{module[1]}</small><h2>{module[3]}</h2></div>{community&&<span>{community.name}</span>}</div>{renderModule()}</div></div>
  </main>
}
