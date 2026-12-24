import { useEffect, useState } from 'react'
import { Activity, CalendarDays, Gamepad2, MessageSquare, Radio, ShoppingBag, ShieldCheck, Sparkles, Video, Compass, Plus, RefreshCw, Star, Folder } from 'lucide-react'

const tabs = [
  ['activity','Social Activity',Activity],['events','Events',CalendarDays],['voice','Voice Channels',Radio],['streaming','Streaming Center',Video],
  ['forums','Forum Channels',MessageSquare],['achievements','Achievements',Sparkles],['marketplace','Marketplace',ShoppingBag],
  ['inbox','Inbox',Folder],['discovery','Discovery',Compass],['security','Security',ShieldCheck]
]
export default function NexoraCommunityUniverse({supabase,userId,profile,community,onlineMembers=[],friends=[],onNotice,onOpenDiscovery,onOpenVoice,onOpenSettings}) {
  const [tab,setTab]=useState('activity'),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false)
  const [events,setEvents]=useState([]),[posts,setPosts]=useState([]),[streams,setStreams]=useState([]),[listings,setListings]=useState([]),[folders,setFolders]=useState([]),[earned,setEarned]=useState([]),[reviews,setReviews]=useState([])
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[extra,setExtra]=useState(''),[folder,setFolder]=useState(''),[starts,setStarts]=useState(''),[rating,setRating]=useState('5')
  const cid=community?.id
  async function load(){
    setLoading(true)
    const jobs=await Promise.all([
      cid?supabase.from('nexora_events').select('*').eq('community_id',cid).order('starts_at').limit(50):Promise.resolve({data:[]}),
      cid?supabase.from('nexora_forum_posts').select('*').eq('community_id',cid).order('created_at',{ascending:false}).limit(50):Promise.resolve({data:[]}),
      cid?supabase.from('nexora_stream_sessions').select('*').eq('community_id',cid).order('created_at',{ascending:false}).limit(20):Promise.resolve({data:[]}),
      supabase.from('nexora_marketplace_listings').select('*').eq('status','approved').order('created_at',{ascending:false}).limit(50),
      supabase.from('nexora_inbox_folders').select('*').eq('user_id',userId).order('position'),
      supabase.from('nexora_user_achievements').select('*').eq('user_id',userId).order('earned_at',{ascending:false}),
      cid?supabase.from('nexora_community_reviews').select('*').eq('community_id',cid).order('created_at',{ascending:false}).limit(30):Promise.resolve({data:[]})
    ])
    setEvents(jobs[0].data||[]);setPosts(jobs[1].data||[]);setStreams(jobs[2].data||[]);setListings(jobs[3].data||[]);setFolders(jobs[4].data||[]);setEarned(jobs[5].data||[]);setReviews(jobs[6].data||[])
    const err=jobs.find(x=>x.error)?.error
    if(err&&!String(err.message||'').includes('does not exist')) onNotice?.('Universe data: '+err.message)
    setLoading(false)
  }
  useEffect(()=>{if(userId)load()},[userId,cid])
  async function insert(table,row,message){
    if(busy)return
    setBusy(true);const {error}=await supabase.from(table).insert(row);setBusy(false)
    if(error){onNotice?.(error.message);return}
    setTitle('');setDescription('');setExtra('');setFolder('');setStarts('');onNotice?.(message);load()
  }
  const input=(value,set,placeholder,type='text')=><input type={type} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder}/>
  const empty=msg=><div className="nexora-universe-empty">{msg}</div>
  const friendsOnline=onlineMembers.filter(x=>friends.length===0||friends.includes(x.user_id))
  return <main className="nexora-universe-page">
    <header className="nexora-universe-header"><div><small>NEXORA UNIVERSE</small><h1>Everything happening on Nexora.</h1><p>Social, community, creator and account experiences.</p></div><button onClick={load} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing':'Refresh'}</button></header>
    <nav className="nexora-universe-tabs">{tabs.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
    {tab==='activity'&&<section><h2>Friends activity</h2><p>Live presence shared by friends.</p><div className="nexora-universe-grid">{friendsOnline.map(x=><article key={x.user_id}><strong>{x.display_name||'Nexora member'}</strong><small>{x.status||'Online'}</small>{x.game_activity?.name?<span><Gamepad2 size={14}/> {x.game_activity.name}</span>:<small>Available on Nexora</small>}</article>)}</div>{!friendsOnline.length&&empty('No friends are sharing activity right now.')}</section>}
    {tab==='events'&&<section><h2>Community Events</h2><form onSubmit={e=>{e.preventDefault();if(!cid)return onNotice?.('Select a community first.');insert('nexora_events',{community_id:cid,created_by:userId,title,description,starts_at:new Date(starts).toISOString()},'Event created.')}}>{input(title,setTitle,'Event title')}{input(starts,setStarts,'','datetime-local')}{input(description,setDescription,'Description')}<button disabled={busy||!cid}><Plus size={14}/> Create event</button></form>{events.map(x=><article key={x.id}><strong>{x.title}</strong><p>{x.description}</p><small>{new Date(x.starts_at).toLocaleString()}</small></article>)}{!events.length&&empty('No events yet.')}</section>}
    {tab==='voice'&&<section><h2>Voice & Streaming Center</h2><p>Use existing Nexora voice channels and screen sharing, or schedule a community stream.</p><button onClick={onOpenVoice}>Open voice channels</button><form onSubmit={e=>{e.preventDefault();if(!cid)return onNotice?.('Select a community first.');insert('nexora_stream_sessions',{community_id:cid,host_id:userId,title,stream_url:extra||null},'Stream scheduled.')}}>{input(title,setTitle,'Stream title')}{input(extra,setExtra,'Stream URL (optional)')}<button disabled={busy||!cid}>Schedule stream</button></form>{streams.map(x=><article key={x.id}><strong>{x.title}</strong><small>{x.status}</small>{x.stream_url&&<a href={x.stream_url} target="_blank" rel="noreferrer">Open stream</a>}</article>)}</section>}
    {tab==='streaming'&&<section><h2>Streaming Center</h2><p>Schedule a stream and share its link with your community. Existing screen sharing remains available in voice channels.</p><form onSubmit={e=>{e.preventDefault();if(!cid)return onNotice?.('Select a community first.');insert('nexora_stream_sessions',{community_id:cid,host_id:userId,title,stream_url:extra||null},'Stream scheduled.')}}>{input(title,setTitle,'Stream title')}{input(extra,setExtra,'Stream URL (optional)')}<button disabled={busy||!cid}>Schedule stream</button></form>{streams.map(x=><article key={x.id}><strong>{x.title}</strong><small>{x.status}</small>{x.stream_url&&<a href={x.stream_url} target="_blank" rel="noreferrer">Open stream</a>}</article>)}{!streams.length&&empty('No scheduled streams yet.')}</section>}
    {tab==='forums'&&<section><h2>Forum Channels</h2><form onSubmit={e=>{e.preventDefault();if(!cid)return onNotice?.('Select a community first.');insert('nexora_forum_posts',{community_id:cid,author_id:userId,title,body:description,tags:extra.split(',').map(x=>x.trim()).filter(Boolean)},'Discussion published.')}}>{input(title,setTitle,'Discussion title')}{input(extra,setExtra,'Tags, separated by commas')}<textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Write your discussion…"/><button disabled={busy||!cid}>Publish discussion</button></form>{posts.map(x=><article key={x.id}><strong>{x.title}</strong><p>{x.body}</p><small>{(x.tags||[]).join(' · ')}</small></article>)}{!posts.length&&empty('No forum discussions yet.')}</section>}
    {tab==='achievements'&&<section><h2>Achievements & Collectibles</h2><p>Earned rewards from your Nexora activity.</p><div className="nexora-universe-grid">{earned.map(x=><article key={x.id}><Sparkles/><strong>{x.achievement_key.replaceAll('_',' ')}</strong><small>{new Date(x.earned_at).toLocaleDateString()}</small></article>)}</div>{!earned.length&&empty('Your unlocked achievements will appear here.')}</section>}
    {tab==='marketplace'&&<section><h2>Nexora Creator Marketplace</h2><p>Discover creator-made themes, decorations and sound packs.</p><form onSubmit={e=>{e.preventDefault();insert('nexora_marketplace_listings',{seller_id:userId,title,description,category:extra||'Creator assets',price_minor:0,status:'pending'},'Listing submitted for review.')}}>{input(title,setTitle,'Listing title')}{input(description,setDescription,'Description')}{input(extra,setExtra,'Category')}<button disabled={busy}>Submit listing</button></form><div className="nexora-universe-grid">{listings.map(x=><article key={x.id}><ShoppingBag/><strong>{x.title}</strong><p>{x.description}</p><small>{x.category}</small></article>)}</div>{!listings.length&&empty('No approved listings yet.')}</section>}
    {tab==='inbox'&&<section><h2>Advanced Inbox</h2><p>Create personal folders to organize your direct messages.</p><form onSubmit={e=>{e.preventDefault();insert('nexora_inbox_folders',{user_id:userId,name:folder,position:folders.length},'Inbox folder created.')}}>{input(folder,setFolder,'Folder name')}<button disabled={busy}><Plus size={14}/> Add folder</button></form><div className="nexora-universe-grid">{folders.map(x=><article key={x.id}><Folder/><strong>{x.name}</strong></article>)}</div>{!folders.length&&empty('No folders yet. Your existing DMs are unchanged.')}</section>}
    {tab==='discovery'&&<section><h2>Community Discovery 2.0</h2><p>Explore public communities and meet new people.</p><button onClick={onOpenDiscovery}>Open Community Discovery</button><h3>Community reviews</h3><form onSubmit={e=>{e.preventDefault();if(!cid)return onNotice?.('Select a community first.');insert('nexora_community_reviews',{community_id:cid,user_id:userId,rating:Number(rating),review:description},'Review submitted.')}}><select value={rating} onChange={e=>setRating(e.target.value)}><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select>{input(description,setDescription,'Write a review')}<button disabled={busy||!cid}>Submit review</button></form>{reviews.map(x=><article key={x.id}>{'★'.repeat(x.rating)}{'☆'.repeat(5-x.rating)}<p>{x.review}</p></article>)}</section>}
    {tab==='security'&&<section><h2>Security Center</h2><p>Manage your account security and privacy.</p><button onClick={onOpenSettings}><ShieldCheck size={15}/> Open Security Settings</button><article><strong>{profile?.display_name||'Your account'}</strong><small>Signed in. Session tokens are never displayed here.</small><p>Review your password and privacy settings regularly. Never share sign-in codes.</p></article></section>}
  </main>
}
