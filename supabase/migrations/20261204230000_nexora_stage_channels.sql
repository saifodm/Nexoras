-- Nexora Stage Channels: persisted speaker/audience roles and hand-raise requests.
-- Extend an existing channel-type check, if the base schema defines one.
DO $$
DECLARE
  v_constraint record;
  v_has_stage_check boolean := false;
BEGIN
  FOR v_constraint IN
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%type%'
      AND pg_get_constraintdef(oid) ILIKE '%text%'
      AND pg_get_constraintdef(oid) ILIKE '%voice%'
  LOOP
    IF v_constraint.definition ILIKE '%stage%' THEN
      v_has_stage_check := true;
    ELSE
      EXECUTE format('ALTER TABLE public.channels DROP CONSTRAINT %I', v_constraint.conname);
    END IF;
  END LOOP;
  IF NOT v_has_stage_check THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_type_check
      CHECK (type IN ('text', 'voice', 'stage')) NOT VALID;
    ALTER TABLE public.channels VALIDATE CONSTRAINT channels_type_check;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.stage_participants (
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'audience' CHECK (role IN ('speaker', 'audience')),
  hand_raised boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);

CREATE INDEX IF NOT EXISTS stage_participants_community_channel_idx
  ON public.stage_participants (community_id, channel_id, role, hand_raised);

ALTER TABLE public.stage_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Stage members can view participants" ON public.stage_participants;
CREATE POLICY "Stage members can view participants"
  ON public.stage_participants FOR SELECT TO authenticated
  USING (public.nexora_is_community_member(community_id, auth.uid()));

CREATE OR REPLACE FUNCTION public.nexora_stage_join(_channel_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_community_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'You must sign in first'; END IF;
  SELECT c.community_id INTO v_community_id
  FROM public.channels c WHERE c.id = _channel_id AND c.type = 'stage';
  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Stage channel not found'; END IF;
  IF NOT public.nexora_is_community_member(v_community_id, auth.uid()) THEN
    RAISE EXCEPTION 'You are not a member of this community';
  END IF;
  INSERT INTO public.stage_participants (channel_id, community_id, user_id)
  VALUES (_channel_id, v_community_id, auth.uid())
  ON CONFLICT (channel_id, user_id) DO UPDATE SET updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_stage_leave(_channel_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  DELETE FROM public.stage_participants
  WHERE channel_id = _channel_id AND user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_stage_raise_hand(_channel_id uuid, _raised boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'You must sign in first'; END IF;
  UPDATE public.stage_participants
  SET hand_raised = CASE WHEN role = 'speaker' THEN false ELSE COALESCE(_raised, false) END,
      updated_at = now()
  WHERE channel_id = _channel_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Join the stage before raising your hand'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_stage_set_role(
  _channel_id uuid, _target_user_id uuid, _role text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_community_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'You must sign in first'; END IF;
  IF _role NOT IN ('speaker', 'audience') THEN RAISE EXCEPTION 'Invalid stage role'; END IF;
  SELECT c.community_id INTO v_community_id
  FROM public.channels c WHERE c.id = _channel_id AND c.type = 'stage';
  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Stage channel not found'; END IF;
  IF NOT (
    public.nexora_can_manage_community(v_community_id)
    OR EXISTS (
      SELECT 1 FROM public.nexora_user_roles r
      WHERE r.user_id = auth.uid() AND r.role = 'moderator'
    )
    OR EXISTS (
      SELECT 1
      FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id
      WHERE cmr.community_id = v_community_id
        AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    )
  ) THEN RAISE EXCEPTION 'You do not have permission to manage this stage'; END IF;
  IF NOT public.nexora_is_community_member(v_community_id, _target_user_id) THEN
    RAISE EXCEPTION 'The selected user is not a community member';
  END IF;
  UPDATE public.stage_participants
  SET role = _role, hand_raised = false, updated_at = now()
  WHERE channel_id = _channel_id AND user_id = _target_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'The selected member has not joined this stage'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.nexora_stage_join(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_stage_leave(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_stage_raise_hand(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_stage_set_role(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_stage_join(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_stage_leave(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_stage_raise_hand(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_stage_set_role(uuid, uuid, text) TO authenticated;
GRANT SELECT ON public.stage_participants TO authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stage_participants;
EXCEPTION WHEN duplicate_object THEN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_manage_community_channel(
  _community_id uuid, _channel_id uuid, _name text, _description text,
  _type text, _position integer, _user_limit integer, _bitrate integer
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to manage channels';
  END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'Channel name must be between 1 and 40 characters';
  END IF;
  IF _type NOT IN ('text', 'voice', 'stage') THEN RAISE EXCEPTION 'Invalid channel type'; END IF;
  UPDATE public.channels
  SET name = btrim(_name),
      description = COALESCE(_description, ''),
      type = _type,
      position = GREATEST(COALESCE(_position, 0), 0),
      user_limit = CASE WHEN _type IN ('voice', 'stage') THEN GREATEST(0, LEAST(COALESCE(_user_limit, 0), 99)) ELSE 0 END,
      bitrate = GREATEST(8000, LEAST(COALESCE(_bitrate, 64000), 128000))
  WHERE id = _channel_id AND community_id = _community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.nexora_manage_community_channel(uuid, uuid, text, text, text, integer, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_manage_community_channel(uuid, uuid, text, text, text, integer, integer, integer) TO authenticated;
