import { useEffect, useMemo, useState } from 'react'
import { Compass, Users, Search, RefreshCw, UserPlus, Check, Globe2, Lock, Sparkles, Gamepad2, ArrowRight, ShieldCheck, X, CalendarDays } from 'lucide-react'

const cleanTags = value => [...new Set(String(value || '').split(',').map(tag => tag.trim().replace(/^#/, '').slice(0, 30)).filter(Boolean))].slice(0, 10)

function Avatar({ member }) {
  return <span className="nexora-discovery-avatar">{member?.avatar_url ? <img src={member.avatar_url} alt="" /> : (member?.display_name || 'N').slice(0, 1).toUpperCase()}</span>
}

export default function NexoraSocialDiscovery({
  supabase, userId, profile, allMembers = [], communitiesJoined = [], friends = [], friendRequests = [],
  blockedUserIds = [], onOpenProfile = () => {}, onSendFriendRequest = () => {},
  onJoinedCommunity = () => {}, onNotice = () => {}
}) {
  const [tab, setTab] = useState('communities')
  const [query, setQuery] = useState('')
  const [communities, setCommunities] = useState([])
  const [ownedCommunities, setOwnedCommunities] = useState([])
  const [discoveryProfiles, setDiscoveryProfiles] = useState([])
  const [mySettings, setMySettings] = useState({ discoverable: false, interests: [] })
  const [interestDraft, setInterestDraft] = useState('')
  const [communityTags, setCommunityTags] = useState({})
  const [category, setCategory] = useState('all')
  const [sort, setSort] = useState('featured')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [joiningId, setJoiningId] = useState('')
  const [previewCommunity, setPreviewCommunity] = useState(null)

  async function loadDiscovery() {
    setLoading(true)
    const [communityResult, profileResult, ownResult, mineResult] = await Promise.all([
      supabase.rpc('nexora_get_discoverable_communities'),
      supabase.from('nexora_discovery_profiles').select('user_id,interests').eq('discoverable', true).limit(200),
      supabase.from('communities').select('id,name,description,icon_url,is_discoverable,is_public,discovery_tags,discovery_category').eq('owner_id', userId).order('created_at', { ascending: false }).limit(100),
      supabase.from('nexora_discovery_profiles').select('discoverable,interests').eq('user_id', userId).maybeSingle()
    ])
    if (communityResult.error) onNotice('Could not load discoverable communities: ' + communityResult.error.message)
    else setCommunities(communityResult.data || [])
    if (profileResult.error && profileResult.error.code !== '42P01') onNotice('Could not load people discovery: ' + profileResult.error.message)
    else setDiscoveryProfiles(profileResult.data || [])
    if (ownResult.error && ownResult.error.code !== '42P01') onNotice('Could not load your communities: ' + ownResult.error.message)
    else {
      setOwnedCommunities(ownResult.data || [])
      setCommunityTags(Object.fromEntries((ownResult.data || []).map(item => [item.id, (item.discovery_tags || []).join(', ')])))
    }
    if (mineResult.error && mineResult.error.code !== '42P01') onNotice('Could not load your discovery preferences: ' + mineResult.error.message)
    else {
      const next = { discoverable: mineResult.data?.discoverable === true, interests: mineResult.data?.interests || [] }
      setMySettings(next)
      setInterestDraft(next.interests.join(', '))
    }
    setLoading(false)
  }

  useEffect(() => { if (userId) loadDiscovery() }, [userId])

  const joinedIds = useMemo(() => new Set(communitiesJoined.map(item => item.id)), [communitiesJoined])
  const categories = ['Gaming', 'Art & Design', 'Music', 'Technology', 'Education', 'Community', 'Entertainment', 'Other']
  const filteredCommunities = useMemo(() => {
    const term = query.trim().toLowerCase()
    const rows = communities.filter(item => (category === 'all' || (item.discovery_category || 'Other') === category) && (!term || [item.name, item.description, item.discovery_category, ...(item.discovery_tags || [])].join(' ').toLowerCase().includes(term)))
    return rows.sort((a,b) => sort === 'members' ? (b.member_count || 0) - (a.member_count || 0) : sort === 'newest' ? new Date(b.created_at || 0) - new Date(a.created_at || 0) : Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (b.member_count || 0) - (a.member_count || 0))
  }, [communities, query, category, sort])
  const profileMap = useMemo(() => new Map(allMembers.map(member => [member.id, member])), [allMembers])
  const friendSet = useMemo(() => new Set(friends), [friends])
  const pendingSet = useMemo(() => new Set(friendRequests.flatMap(request => [request.user_id, request.friend_id])), [friendRequests])
  const blockedSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds])
  const people = useMemo(() => discoveryProfiles
    .filter(item => item.user_id !== userId && !friendSet.has(item.user_id) && !pendingSet.has(item.user_id) && !blockedSet.has(item.user_id))
    .map(item => ({ ...profileMap.get(item.user_id), interests: item.interests || [] }))
    .filter(item => item.id)
    .filter(item => !query.trim() || [item.display_name, item.user_tag, item.about_me, ...(item.interests || []), ...(item.profile_showcase?.games || []), ...(item.profile_showcase?.activities || [])].join(' ').toLowerCase().includes(query.trim().toLowerCase())),
  [discoveryProfiles, profileMap, userId, friendSet, pendingSet, blockedSet, query])

  async function saveMySettings(next) {
    setSaving(true)
    const { error } = await supabase.from('nexora_discovery_profiles').upsert({
      user_id: userId, discoverable: next.discoverable, interests: next.interests, updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' })
    setSaving(false)
    if (error) { onNotice('Could not save discovery preferences: ' + error.message); return }
    setMySettings(next)
    onNotice('Your discovery preferences were saved.')
    await loadDiscovery()
  }

  async function toggleCommunityDiscovery(community) {
    const nextEnabled = !community.is_discoverable
    const tags = cleanTags(communityTags[community.id] || (community.discovery_tags || []).join(', '))
    const { data, error } = await supabase.rpc('nexora_set_community_discoverability_v2', { _community_id: community.id, _enabled: nextEnabled, _tags: tags, _category: community.discovery_category || 'Other' })
    if (error || data !== true) { onNotice('Could not update community discovery: ' + (error?.message || 'The database did not confirm the change.')); return }
    setOwnedCommunities(current => current.map(item => item.id === community.id ? { ...item, is_discoverable: nextEnabled, discovery_tags: tags } : item))
    onNotice(nextEnabled ? 'Your community is now discoverable.' : 'Your community was removed from discovery.')
    await loadDiscovery()
  }

  async function joinCommunity(community) {
    if (joiningId) return
    setJoiningId(community.id)
    const { error } = await supabase.rpc('nexora_join_discoverable_community', { _community_id: community.id })
    setJoiningId('')
    if (error) { onNotice('Could not join this community: ' + error.message); return }
    onJoinedCommunity(community)
    onNotice('You joined ' + community.name + '.')
  }

  return <section className="nexora-discovery">
    <header className="nexora-discovery-header">
      <div><span className="nexora-discovery-eyebrow">FIND YOUR PEOPLE</span><h1>Social Discovery</h1><p>Explore communities and meet Nexora members who share your interests.</p></div>
      <button type="button" className="nexora-discovery-refresh" onClick={loadDiscovery} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    </header>
    <div className="nexora-discovery-tabs">
      <button type="button" className={tab === 'communities' ? 'active' : ''} onClick={() => { setTab('communities'); setQuery('') }}><Globe2 size={16}/> Communities</button>
      <button type="button" className={tab === 'people' ? 'active' : ''} onClick={() => { setTab('people'); setQuery('') }}><Users size={16}/> People</button>
      <button type="button" className={tab === 'profile' ? 'active' : ''} onClick={() => { setTab('profile'); setQuery('') }}><ShieldCheck size={16}/> My discovery profile</button>
    </div>
    {tab !== 'profile' && <label className="nexora-discovery-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder={tab === 'communities' ? 'Search communities and interests…' : 'Search people and interests…'}/></label>}
    {loading ? <div className="nexora-discovery-empty"><RefreshCw size={20}/> Loading discovery…</div> : tab === 'communities' ? <>
      <div className="nexora-discovery-section-heading"><div><h2>Discover communities</h2><p>Explore featured servers, popular communities and categories.</p></div><span>{filteredCommunities.length} FOUND</span></div>
      <div className="nexora-discovery-filters"><div>{['all', ...categories].map(item => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item === 'all' ? 'All communities' : item}</button>)}</div><select aria-label="Sort communities" value={sort} onChange={event => setSort(event.target.value)}><option value="featured">Featured</option><option value="members">Most members</option><option value="newest">Newest</option></select></div>
      <div className="nexora-discovery-community-grid">{filteredCommunities.map(community => {
        const alreadyJoined = joinedIds.has(community.id)
        return <article className="nexora-discovery-community-card" key={community.id} role="button" tabIndex={0} aria-label={`Preview ${community.name}`} onClick={() => setPreviewCommunity(community)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setPreviewCommunity(community) } }}>
          <div className="nexora-discovery-community-banner" style={community.banner_url ? { backgroundImage: 'url("' + community.banner_url + '")' } : undefined}>
            <span className="nexora-discovery-community-icon">{community.icon_url ? <img src={community.icon_url} alt=""/> : (community.name || 'N').slice(0,1).toUpperCase()}</span>
            <span className="nexora-discovery-public"><Globe2 size={12}/> PUBLIC</span>{community.featured && <span className="nexora-discovery-featured"><Sparkles size={11}/> FEATURED</span>}
          </div>
          <div className="nexora-discovery-community-copy">
            <div className="nexora-discovery-community-title-row"><h3>{community.name}</h3>{community.featured && <span className="nexora-discovery-community-level"><Sparkles size={11}/> FEATURED</span>}</div>
            <div className="nexora-discovery-community-stats"><span><Users size={13}/>{Number(community.member_count || 0).toLocaleString()} Members</span><span>Est. {community.created_at ? new Date(community.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Recently'}</span></div>
            <p>{community.description || 'A Nexora community.'}</p>
            <div className="nexora-discovery-community-details"><span>{community.discovery_category || 'Community'}</span>{(community.discovery_tags || []).slice(0, 4).map(tag => <span key={tag}>#{tag}</span>)}</div>
            <button type="button" disabled={alreadyJoined || joiningId === community.id} onClick={event => { event.stopPropagation(); if (alreadyJoined) onJoinedCommunity(community); else joinCommunity(community) }}>{alreadyJoined ? <><Check size={15}/> Go to Server</> : joiningId === community.id ? 'Joining…' : <>Go to Server <ArrowRight size={15}/></>}</button>
          </div>
        </article>
      })}{!filteredCommunities.length && <div className="nexora-discovery-empty"><Compass size={24}/><strong>No communities found</strong><span>Try another search, or check back as more communities become discoverable.</span></div>}</div>
    {previewCommunity && <div className="nexora-discovery-preview-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreviewCommunity(null) }}>
      <section className="nexora-discovery-preview-modal" role="dialog" aria-modal="true" aria-label={previewCommunity.name + ' server preview'}>
        <button type="button" className="nexora-discovery-preview-close" aria-label="Close preview" onClick={() => setPreviewCommunity(null)}><X size={19}/></button>
        <div className="nexora-discovery-preview-banner" style={previewCommunity.banner_url ? { backgroundImage: 'url("' + previewCommunity.banner_url + '")' } : undefined}>
          <span className="nexora-discovery-preview-avatar">{previewCommunity.icon_url ? <img src={previewCommunity.icon_url} alt=""/> : (previewCommunity.name || 'N').slice(0,1).toUpperCase()}</span>
        </div>
        <div className="nexora-discovery-preview-body">
          <div className="nexora-discovery-preview-title"><h2>{previewCommunity.name}</h2>{previewCommunity.featured && <span><Sparkles size={12}/> FEATURED</span>}</div>
          <div className="nexora-discovery-preview-stats"><span><span className="nexora-discovery-online-dot"/> Public community</span><span><Users size={14}/>{Number(previewCommunity.member_count || 0).toLocaleString()} Members</span><span><CalendarDays size={14}/> Est. {previewCommunity.created_at ? new Date(previewCommunity.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'Recently'}</span></div>
          <p className="nexora-discovery-preview-description">{previewCommunity.description || 'A Nexora community.'}</p>
          <div className="nexora-discovery-preview-tags"><span>{previewCommunity.discovery_category || 'Community'}</span>{(previewCommunity.discovery_tags || []).map(tag => <span key={tag}>#{tag}</span>)}</div>
          <button type="button" className="nexora-discovery-preview-join" disabled={joiningId === previewCommunity.id} onClick={() => { const joined = joinedIds.has(previewCommunity.id); if (joined) { onJoinedCommunity(previewCommunity); setPreviewCommunity(null) } else joinCommunity(previewCommunity) }}>{joiningId === previewCommunity.id ? 'Joining…' : joinedIds.has(previewCommunity.id) ? 'Go to Server' : 'Go to Server'}</button>
        </div>
      </section>
    </div>}
    </> : tab === 'people' ? <>
      <div className="nexora-discovery-section-heading"><div><h2>People you may like</h2><p>Members who chose to appear in People Discovery.</p></div><span>{people.length} FOUND</span></div>
      <div className="nexora-discovery-people-grid">{people.map(member => <article className="nexora-discovery-person-card" key={member.id}>
        <button type="button" className="nexora-discovery-person-main" onClick={event => onOpenProfile(member, event)}><Avatar member={member}/><span><strong>{member.display_name || 'Nexora member'}</strong><small>#{member.user_tag || '----'}</small></span></button>
        {member.about_me && <p>{member.about_me}</p>}
        <div className="nexora-discovery-tags">{[...(member.interests || []), ...(member.profile_showcase?.games || []).slice(0,2)].slice(0,5).map(tag => <span key={tag}>{tag}</span>)}</div>
        <button type="button" className="nexora-discovery-add" onClick={() => onSendFriendRequest(member.id)}><UserPlus size={15}/> Add friend</button>
      </article>)}{!people.length && <div className="nexora-discovery-empty"><Users size={24}/><strong>No people found</strong><span>Members appear here only after opting in to discovery.</span></div>}</div>
    </> : <>
      <section className="nexora-discovery-preferences">
        <div><span className="nexora-discovery-eyebrow">YOUR VISIBILITY</span><h2>People Discovery</h2><p>When enabled, other members can find your public profile, display name, avatar, bio and selected interests. Your email and private messages are never shown.</p></div>
        <label className="nexora-discovery-toggle"><input type="checkbox" checked={mySettings.discoverable} disabled={saving} onChange={event => saveMySettings({ ...mySettings, discoverable: event.target.checked })}/><span>{mySettings.discoverable ? 'Visible' : 'Hidden'}</span></label>
      </section>
      <label className="nexora-discovery-interest-field">YOUR INTERESTS <small>Separate interests with commas · Up to 10</small><input value={interestDraft} onChange={event => setInterestDraft(event.target.value)} maxLength={300} placeholder="Gaming, art, music, programming…"/></label>
      <button type="button" className="nexora-discovery-save" disabled={saving} onClick={() => saveMySettings({ ...mySettings, interests: cleanTags(interestDraft) })}>{saving ? 'Saving…' : 'Save interests'}</button>
      <div className="nexora-discovery-privacy-note"><Lock size={16}/><span>Discovery is opt-in. You can hide your profile at any time. Blocking and friend-request protections still apply.</span></div>
      <section className="nexora-discovery-owned">
        <div className="nexora-discovery-section-heading"><div><h2>Your communities</h2><p>Community owners can choose which communities appear in public discovery.</p></div></div>
        {ownedCommunities.map(community => <article key={community.id}><div><strong>{community.name}</strong><small>{community.is_discoverable && community.is_public !== false ? 'Listed publicly in discovery' : community.is_public === false ? 'Private server · hidden from discovery' : 'Not listed · enable discovery'}</small><input value={communityTags[community.id] || ''} onChange={event => setCommunityTags(current => ({ ...current, [community.id]: event.target.value }))} placeholder="Tags: gaming, art, music"/><select value={community.discovery_category || 'Other'} onChange={event => setOwnedCommunities(current => current.map(item => item.id === community.id ? { ...item, discovery_category: event.target.value } : item))}>{['Gaming', 'Art & Design', 'Music', 'Technology', 'Education', 'Community', 'Entertainment', 'Other'].map(value => <option key={value} value={value}>{value}</option>)}</select></div><button type="button" onClick={() => toggleCommunityDiscovery(community)}>{community.is_discoverable ? 'Remove from discovery' : 'Make discoverable'}</button></article>)}
        {!ownedCommunities.length && <p className="nexora-discovery-muted">You do not own any communities yet.</p>}
      </section>
    </>}
  </section>
}
