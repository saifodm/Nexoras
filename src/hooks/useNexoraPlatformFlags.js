import { useEffect, useState } from 'react'

const DEFAULT_FLAGS = {
  theme_marketplace: true,
  cloud_media_gallery: true,
  premium_cosmetics: true,
  creator_tools: true,
  nexora_elevate: true,
  new_community_creation: true
}

// Fail open while loading or if the flags table is temporarily unavailable.
// This prevents a permissions or network issue from locking members out.
export default function useNexoraPlatformFlags(supabase, userId) {
  const [flags, setFlags] = useState(DEFAULT_FLAGS)

  useEffect(() => {
    if (!supabase || !userId) return undefined
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase
        .from('nexora_platform_feature_flags')
        .select('flag_key, enabled')
      if (cancelled || error || !data) return
      setFlags(current => ({
        ...current,
        ...Object.fromEntries(data.map(row => [row.flag_key, row.enabled !== false]))
      }))
    }
    load()
    const channel = supabase.channel('nexora-platform-feature-flags')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nexora_platform_feature_flags' }, load)
      .subscribe()
    const refreshId = window.setInterval(load, 45000)
    return () => {
      cancelled = true
      window.clearInterval(refreshId)
      supabase.removeChannel(channel)
    }
  }, [supabase, userId])

  return flags
}
