import React from 'react'
import './NexoraServerInviteCard.css'

export default function NexoraServerInviteCard({ invite, onJoin }) {
  const created = invite.created_at ? new Date(invite.created_at).toLocaleDateString([], { month: 'short', year: 'numeric' }) : 'Date unavailable'
  return <article className="nexora-server-invite-card">
    <div className="nexora-server-invite-banner" style={invite.banner_url ? { backgroundImage: `linear-gradient(180deg, transparent, rgba(0,0,0,.62)), url("${invite.banner_url}")` } : undefined}>
      {invite.icon_url ? <img className="nexora-server-invite-icon" src={invite.icon_url} alt="" /> : <div className="nexora-server-invite-icon fallback">{String(invite.name || 'N').slice(0,1).toUpperCase()}</div>}
    </div>
    <div className="nexora-server-invite-body">
      <strong className="nexora-server-invite-name">{invite.name || 'Nexora Server'}</strong>
      <div className="nexora-server-invite-stats"><span><i className="online-dot"/> {Number(invite.online_count) || 0} Online</span><span>● {Number(invite.member_count) || 0} Members</span></div>
      <div className="nexora-server-invite-created">Est. {created}</div>
      <button type="button" className="nexora-server-invite-join" onClick={onJoin}>Go to Server</button>
    </div>
  </article>
}
