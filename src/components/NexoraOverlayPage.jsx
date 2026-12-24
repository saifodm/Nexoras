import { useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function NexoraOverlayPage(){
  const [state,setState]=useState({loading:true,data:null,error:''})
  useEffect(()=>{
    let live=true
    const token=new URLSearchParams(window.location.search).get('token')
    if(!isSupabaseConfigured||!token){setState({loading:false,data:null,error:'This overlay link is incomplete or unavailable.'});return}
    supabase.rpc('nexora_overlay_public_config',{_token:token}).then(({data,error})=>{
      if(!live)return
      const row=Array.isArray(data)?data[0]:data
      setState({loading:false,data:row||null,error:error?.message||(row? '':'This overlay is disabled or the link has expired.')})
    })
    return()=>{live=false}
  },[])
  if(state.loading)return <main className="nexora-overlay-screen"><div className="nexora-overlay-card">Loading Nexora overlay…</div></main>
  if(state.error||!state.data)return <main className="nexora-overlay-screen"><div className="nexora-overlay-card"><strong>NEXORA</strong><p>{state.error||'Overlay unavailable.'}</p></div></main>
  return <main className="nexora-overlay-screen"><div className="nexora-overlay-card"><div className="nexora-overlay-brand"><span>N</span><strong>NEXORA LIVE</strong></div><h1>{state.data.title}</h1><div className="nexora-overlay-details">{state.data.show_display_name&&<span>Creator stream</span>}{state.data.show_game_activity&&<span>Game activity enabled</span>}{state.data.show_community_name&&<span>Community overlay</span>}</div></div></main>
}
