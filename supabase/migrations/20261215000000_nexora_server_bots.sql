-- Official Nexora server bot catalog and per-community installations.
CREATE TABLE IF NOT EXISTS public.nexora_bot_catalog (
  bot_key text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  avatar_style text NOT NULL DEFAULT 'bot',
  commands jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_official boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (jsonb_typeof(commands) = 'array')
);

INSERT INTO public.nexora_bot_catalog (bot_key, name, description, avatar_style, commands, is_official)
VALUES
  ('nexora-music', 'Nexora Music', 'Official Nexora music bot. Plays music in voice rooms and manages the shared queue.', 'music',
   '[{"name":"play","description":"Play a direct audio URL in a voice room","usage":"/play <audio URL>"},{"name":"pause","description":"Pause the current track","usage":"/pause"},{"name":"resume","description":"Resume the current track","usage":"/resume"},{"name":"skip","description":"Skip to the next queued track","usage":"/skip"},{"name":"stop","description":"Stop playback","usage":"/stop"},{"name":"queue","description":"Show the current music queue","usage":"/queue"}]'::jsonb, true),
  ('nexora-bot', 'Nexora Bot', 'Official Nexora server assistant with helpful information and community tools.', 'assistant',
   '[{"name":"help","description":"Show available Nexora Bot commands","usage":"/help"},{"name":"about","description":"Learn about Nexora","usage":"/about"}]'::jsonb, true)
ON CONFLICT (bot_key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  avatar_style = EXCLUDED.avatar_style,
  commands = EXCLUDED.commands,
  is_official = EXCLUDED.is_official;

CREATE TABLE IF NOT EXISTS public.community_bots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  bot_key text NOT NULL REFERENCES public.nexora_bot_catalog(bot_key) ON DELETE CASCADE,
  added_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  installed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, bot_key)
);

CREATE INDEX IF NOT EXISTS community_bots_community_idx
  ON public.community_bots (community_id, installed_at);

ALTER TABLE public.nexora_bot_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_bots ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.nexora_bot_catalog TO authenticated;
GRANT SELECT ON public.community_bots TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can view official bot catalog" ON public.nexora_bot_catalog;
CREATE POLICY "Authenticated users can view official bot catalog"
  ON public.nexora_bot_catalog FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Community members can view installed bots" ON public.community_bots;
CREATE POLICY "Community members can view installed bots"
  ON public.community_bots FOR SELECT TO authenticated
  USING (public.nexora_is_community_member(community_id, auth.uid()));

CREATE OR REPLACE FUNCTION public.nexora_install_server_bot(_community_id uuid, _bot_key text)
RETURNS public.community_bots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_install public.community_bots;
BEGIN
  IF auth.uid() IS NULL OR NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to add bots to this community';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.nexora_bot_catalog WHERE bot_key = _bot_key) THEN
    RAISE EXCEPTION 'Bot not found';
  END IF;

  INSERT INTO public.community_bots (community_id, bot_key, added_by)
  VALUES (_community_id, _bot_key, auth.uid())
  ON CONFLICT (community_id, bot_key) DO UPDATE SET bot_key = EXCLUDED.bot_key
  RETURNING * INTO v_install;

  RETURN v_install;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_uninstall_server_bot(_community_id uuid, _bot_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to remove bots from this community';
  END IF;

  DELETE FROM public.community_bots
  WHERE community_id = _community_id AND bot_key = _bot_key;
END;
$$;

GRANT EXECUTE ON FUNCTION public.nexora_install_server_bot(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_uninstall_server_bot(uuid, text) TO authenticated;
