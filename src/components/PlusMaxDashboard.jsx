import React from 'react'
import { Crown, Palette, UserRound, Server, Images, Sparkles, ArrowRight, Lock } from 'lucide-react'
import './PlusMaxDashboard.css'

function DashboardCard({ icon: Icon, title, description, detail, onClick, disabled = false }) {
  return <button type="button" className="nexora-plusmax-dashboard-card" onClick={onClick} disabled={disabled}>
    <span className="nexora-plusmax-dashboard-card-icon"><Icon size={20}/></span>
    <span className="nexora-plusmax-dashboard-card-copy"><strong>{title}</strong><small>{description}</small><em>{detail}</em></span>
    {disabled ? <Lock size={16}/> : <ArrowRight size={17}/>}
  </button>
}

export default function PlusMaxDashboard({ onOpenThemeStudio, onOpenMarketplace, onOpenMediaGallery, onOpenProfile, onOpenServerSettings, activeCommunityName, canManageServer }) {
  return <section className="nexora-voice-settings-content nexora-plusmax-dashboard">
    <header className="nexora-plusmax-dashboard-hero"><span><Crown size={17}/> NEXORA PLUS MAX</span><h1>Your premium space</h1><p>One place to personalize your Nexora experience, profile, and community.</p></header>
    <div className="nexora-plusmax-dashboard-stats"><div><strong>4</strong><small>Customization areas</small></div><div><strong>30</strong><small>Saved theme presets</small></div><div><strong>MAX</strong><small>Membership tier</small></div></div>
    <div className="nexora-plusmax-dashboard-section-heading"><div><h2>Personalize Nexora</h2><p>Open a tool to continue where you left off.</p></div><Sparkles size={20}/></div>
    <div className="nexora-plusmax-dashboard-grid">
      <DashboardCard icon={Palette} title="Animated Theme Studio" description="Build custom colors and subtle animated backgrounds." detail="Appearance settings" onClick={onOpenThemeStudio}/>
      <DashboardCard icon={UserRound} title="Advanced Profile" description="Edit profile effects, animated backgrounds, games and showcase." detail="Your account profile" onClick={onOpenProfile}/>
      <DashboardCard icon={Server} title="Server Customization" description={activeCommunityName ? `Customize ${activeCommunityName} using its existing server settings.` : 'Select a community to customize its icon, banner and server tag.'} detail={canManageServer ? 'Community settings' : 'Select a community with management access'} onClick={onOpenServerSettings} disabled={!canManageServer}/>
      <DashboardCard icon={Images} title="Cloud Media Gallery" description="Organize your uploaded images and videos in albums." detail="Media gallery" onClick={onOpenMediaGallery}/>
      <DashboardCard icon={Sparkles} title="Theme Marketplace" description="Browse curated Nexora themes and apply a preset." detail="Explore themes" onClick={onOpenMarketplace}/>
    </div>
    <p className="nexora-plusmax-dashboard-note">Premium controls continue to use Nexora's existing membership checks, profile editor, community permissions and media storage rules.</p>
  </section>
}
