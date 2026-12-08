-- Nexora server channel and invite management
-- Adds channel descriptions/order and revocable, configurable invitations.

ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS position integer NOT NULL DEFAULT 0;

WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY community_id ORDER BY created_at, id) - 1 AS new_position
  FROM public.channels
)
UPDATE public.channels c SET position = ranked.new_position
FROM ranked WHERE ranked.id = c.id;

ALTER TABLE public.community_invites
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

CREATE OR REPLACE FUNCTION public.nexora_can_manage_community(_community_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.communities c WHERE c.id = _community_id AND c.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.nexora_user_roles r WHERE r.user_id = auth.uid() AND r.role IN ('owner', 'admin'))
  );
$$;

DROP FUNCTION IF EXISTS public.create_community_invite(uuid);
CREATE OR REPLACE FUNCTION public.create_community_invite(
  _community_id uuid,
  _expires_in_hours integer DEFAULT NULL,
  _max_uses integer DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text;
  v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'You must sign in first'; END IF;
  IF NOT public.nexora_is_community_member(_community_id, auth.uid()) THEN
    RAISE EXCEPTION 'You are not a member of this community';
  END IF;
  IF _expires_in_hours IS NOT NULL AND (_expires_in_hours < 1 OR _expires_in_hours > 8760) THEN
    RAISE EXCEPTION 'Invite expiration must be between 1 hour and 1 year';
  END IF;
  IF _max_uses IS NOT NULL AND _max_uses < 1 THEN
    RAISE EXCEPTION 'Invite use limit must be positive';
  END IF;
  v_expires_at := CASE WHEN _expires_in_hours IS NULL THEN NULL ELSE now() + make_interval(hours => _expires_in_hours) END;
  INSERT INTO public.community_invites (community_id, created_by, expires_at, max_uses)
  VALUES (_community_id, auth.uid(), v_expires_at, _max_uses)
  RETURNING code INTO v_code;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_community_by_invite(_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_community_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'You must sign in first'; END IF;
  SELECT i.community_id INTO v_community_id
  FROM public.community_invites i
  WHERE i.code = _code
    AND i.revoked_at IS NULL
    AND (i.expires_at IS NULL OR i.expires_at > now())
    AND (i.max_uses IS NULL OR i.uses < i.max_uses)
  FOR UPDATE;
  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Invalid or expired invitation'; END IF;
  IF EXISTS (SELECT 1 FROM public.community_bans b WHERE b.community_id = v_community_id AND b.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'You are banned from this community';
  END IF;
  UPDATE public.community_invites SET uses = uses + 1 WHERE code = _code;
  INSERT INTO public.community_members (community_id, user_id)
  VALUES (v_community_id, auth.uid())
  ON CONFLICT DO NOTHING;
  RETURN v_community_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_list_community_invites(_community_id uuid)
RETURNS TABLE (
  id uuid, code text, created_by uuid, created_at timestamptz,
  expires_at timestamptz, max_uses integer, uses integer, revoked_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to view invitations';
  END IF;
  RETURN QUERY
  SELECT i.id, i.code, i.created_by, i.created_at, i.expires_at, i.max_uses, i.uses, i.revoked_at
  FROM public.community_invites i
  WHERE i.community_id = _community_id
  ORDER BY i.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_revoke_community_invite(_community_id uuid, _invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to revoke invitations';
  END IF;
  UPDATE public.community_invites
  SET revoked_at = COALESCE(revoked_at, now())
  WHERE id = _invite_id AND community_id = _community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_manage_community_channel(
  _community_id uuid, _channel_id uuid, _name text, _description text,
  _type text, _position integer, _user_limit integer, _bitrate integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to manage channels';
  END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'Channel name must be between 1 and 40 characters';
  END IF;
  IF _type NOT IN ('text', 'voice') THEN RAISE EXCEPTION 'Invalid channel type'; END IF;
  UPDATE public.channels
  SET name = btrim(_name),
      description = COALESCE(_description, ''),
      type = _type,
      position = GREATEST(COALESCE(_position, 0), 0),
      user_limit = CASE WHEN _type = 'voice' THEN GREATEST(0, LEAST(COALESCE(_user_limit, 0), 99)) ELSE 0 END,
      bitrate = GREATEST(8000, LEAST(COALESCE(_bitrate, 64000), 128000))
  WHERE id = _channel_id AND community_id = _community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_delete_community_channel(_community_id uuid, _channel_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id) THEN
    RAISE EXCEPTION 'You do not have permission to delete channels';
  END IF;
  DELETE FROM public.channels WHERE id = _channel_id AND community_id = _community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.nexora_can_manage_community(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_list_community_invites(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_revoke_community_invite(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_manage_community_channel(uuid, uuid, text, text, text, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_delete_community_channel(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_list_community_invites(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_revoke_community_invite(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_manage_community_channel(uuid, uuid, text, text, text, integer, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_delete_community_channel(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_community_invite(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_community_by_invite(text) TO authenticated;
