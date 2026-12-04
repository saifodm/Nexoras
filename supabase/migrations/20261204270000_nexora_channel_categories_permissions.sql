-- Discord-style channel categories and inherited permission overwrites for Nexora.
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS category_id uuid,
  ADD COLUMN IF NOT EXISTS slowmode_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS content_visibility text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS video_quality text NOT NULL DEFAULT 'auto';

CREATE TABLE IF NOT EXISTS public.community_channel_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  position integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, community_id)
);

ALTER TABLE public.channels
  DROP CONSTRAINT IF EXISTS channels_category_community_fk;
ALTER TABLE public.channels
  ADD CONSTRAINT channels_category_community_fk
  FOREIGN KEY (category_id, community_id)
  REFERENCES public.community_channel_categories(id, community_id)
  ON DELETE SET NULL (category_id);

CREATE TABLE IF NOT EXISTS public.community_channel_permission_overwrites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.community_channel_categories(id) ON DELETE CASCADE,
  channel_id uuid REFERENCES public.channels(id) ON DELETE CASCADE,
  role_id uuid REFERENCES public.community_roles(id) ON DELETE CASCADE,
  member_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (permission IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode')),
  effect text NOT NULL CHECK (effect IN ('allow','deny')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((category_id IS NOT NULL)::integer + (channel_id IS NOT NULL)::integer = 1),
  CHECK ((role_id IS NOT NULL)::integer + (member_id IS NOT NULL)::integer = 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS community_channel_overwrite_category_role_uidx
  ON public.community_channel_permission_overwrites(category_id, role_id, permission)
  WHERE category_id IS NOT NULL AND role_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_channel_overwrite_category_member_uidx
  ON public.community_channel_permission_overwrites(category_id, member_id, permission)
  WHERE category_id IS NOT NULL AND member_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_channel_overwrite_channel_role_uidx
  ON public.community_channel_permission_overwrites(channel_id, role_id, permission)
  WHERE channel_id IS NOT NULL AND role_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_channel_overwrite_channel_member_uidx
  ON public.community_channel_permission_overwrites(channel_id, member_id, permission)
  WHERE channel_id IS NOT NULL AND member_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS community_channel_categories_community_position_idx
  ON public.community_channel_categories(community_id, position);
CREATE INDEX IF NOT EXISTS community_channel_overwrites_community_idx
  ON public.community_channel_permission_overwrites(community_id);

ALTER TABLE public.community_channel_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_channel_permission_overwrites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Community members can view channel categories" ON public.community_channel_categories;
CREATE POLICY "Community members can view channel categories"
  ON public.community_channel_categories FOR SELECT TO authenticated
  USING (public.nexora_is_community_member(community_id, auth.uid()));

DROP POLICY IF EXISTS "Community members can view channel permission overwrites" ON public.community_channel_permission_overwrites;
CREATE POLICY "Community members can view channel permission overwrites"
  ON public.community_channel_permission_overwrites FOR SELECT TO authenticated
  USING (public.nexora_is_community_member(community_id, auth.uid()));

CREATE OR REPLACE FUNCTION public.nexora_has_channel_permission(
  _channel_id uuid,
  _permission text
) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_community_id uuid;
  v_category_id uuid;
  v_base boolean := false;
  v_member_effect text;
  v_role_allow boolean := false;
  v_role_deny boolean := false;
  v_effect text;
BEGIN
  IF auth.uid() IS NULL OR _permission NOT IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode') THEN
    RETURN false;
  END IF;

  SELECT c.community_id, c.category_id INTO v_community_id, v_category_id
  FROM public.channels c WHERE c.id = _channel_id;
  IF v_community_id IS NULL THEN RETURN false; END IF;
  IF NOT public.nexora_is_community_member(v_community_id, auth.uid()) THEN RETURN false; END IF;

  IF public.nexora_can_manage_community(v_community_id) THEN RETURN true; END IF;

  SELECT COALESCE(bool_or(COALESCE((cr.permissions ->> _permission)::boolean, false)), false)
  INTO v_base
  FROM public.community_member_roles cmr
  JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
  WHERE cmr.community_id = v_community_id AND cmr.user_id = auth.uid();

  IF _permission IN ('view_channel','send_messages','connect','speak') THEN
    v_base := true;
  END IF;

  SELECT o.effect INTO v_member_effect
  FROM public.community_channel_permission_overwrites o
  WHERE o.community_id = v_community_id
    AND o.member_id = auth.uid()
    AND o.permission = _permission
    AND (
      (o.channel_id = _channel_id)
      OR (o.channel_id IS NULL AND o.category_id = v_category_id)
    )
  ORDER BY (o.channel_id IS NOT NULL) DESC
  LIMIT 1;
  IF v_member_effect IS NOT NULL THEN RETURN v_member_effect = 'allow'; END IF;

  SELECT
    COALESCE(bool_or(o.effect = 'allow'), false),
    COALESCE(bool_or(o.effect = 'deny'), false)
  INTO v_role_allow, v_role_deny
  FROM public.community_channel_permission_overwrites o
  JOIN public.community_member_roles cmr
    ON cmr.community_id = o.community_id AND cmr.role_id = o.role_id
  WHERE o.community_id = v_community_id
    AND cmr.user_id = auth.uid()
    AND o.permission = _permission
    AND (
      (o.channel_id = _channel_id)
      OR (o.channel_id IS NULL AND o.category_id = v_category_id)
    )
    AND (o.channel_id IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM public.community_channel_permission_overwrites direct_o
      JOIN public.community_member_roles direct_cmr
        ON direct_cmr.community_id = direct_o.community_id AND direct_cmr.role_id = direct_o.role_id
      WHERE direct_o.channel_id = _channel_id
        AND direct_o.permission = _permission
        AND direct_cmr.user_id = auth.uid()
    ));
  IF v_role_allow THEN RETURN true; END IF;
  IF v_role_deny THEN RETURN false; END IF;
  RETURN v_base;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_manage_channel_category(
  _community_id uuid, _category_id uuid, _name text, _position integer
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = _community_id AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    ) THEN RAISE EXCEPTION 'You do not have permission to manage categories'; END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Category name must be between 1 and 80 characters';
  END IF;
  IF _category_id IS NULL THEN
    INSERT INTO public.community_channel_categories(community_id,name,position,created_by)
    VALUES (_community_id,btrim(_name),GREATEST(COALESCE(_position,0),0),auth.uid())
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.community_channel_categories
    SET name=btrim(_name), position=GREATEST(COALESCE(_position,0),0), updated_at=now()
    WHERE id=_category_id AND community_id=_community_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Category not found'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_delete_channel_category(
  _community_id uuid, _category_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = _community_id AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    ) THEN RAISE EXCEPTION 'You do not have permission to manage categories'; END IF;
  DELETE FROM public.community_channel_categories WHERE id=_category_id AND community_id=_community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Category not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_set_channel_overwrite(
  _community_id uuid, _category_id uuid, _channel_id uuid,
  _role_id uuid, _member_id uuid, _permission text, _effect text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_target_community uuid;
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = _community_id AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    ) THEN RAISE EXCEPTION 'You do not have permission to manage channel permissions'; END IF;
  IF ((_category_id IS NOT NULL)::integer + (_channel_id IS NOT NULL)::integer) <> 1
    OR ((_role_id IS NOT NULL)::integer + (_member_id IS NOT NULL)::integer) <> 1
    OR _permission NOT IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode')
    OR (_effect IS NOT NULL AND _effect NOT IN ('allow','deny')) THEN
    RAISE EXCEPTION 'Invalid permission overwrite';
  END IF;
  IF _category_id IS NOT NULL THEN
    SELECT community_id INTO v_target_community FROM public.community_channel_categories WHERE id=_category_id;
  ELSE
    SELECT community_id INTO v_target_community FROM public.channels WHERE id=_channel_id;
  END IF;
  IF v_target_community IS DISTINCT FROM _community_id THEN RAISE EXCEPTION 'Target does not belong to this community'; END IF;
  IF _role_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.community_roles WHERE id=_role_id AND community_id=_community_id) THEN
    RAISE EXCEPTION 'Role does not belong to this community';
  END IF;
  IF _member_id IS NOT NULL AND NOT public.nexora_is_community_member(_community_id,_member_id) THEN
    RAISE EXCEPTION 'Member does not belong to this community';
  END IF;
  IF _category_id IS NOT NULL THEN
    DELETE FROM public.community_channel_permission_overwrites
    WHERE category_id=_category_id AND role_id IS NOT DISTINCT FROM _role_id
      AND member_id IS NOT DISTINCT FROM _member_id AND permission=_permission;
    IF _effect IS NOT NULL THEN
      INSERT INTO public.community_channel_permission_overwrites(community_id,category_id,role_id,member_id,permission,effect)
      VALUES (_community_id,_category_id,_role_id,_member_id,_permission,_effect);
    END IF;
  ELSE
    DELETE FROM public.community_channel_permission_overwrites
    WHERE channel_id=_channel_id AND role_id IS NOT DISTINCT FROM _role_id
      AND member_id IS NOT DISTINCT FROM _member_id AND permission=_permission;
    IF _effect IS NOT NULL THEN
      INSERT INTO public.community_channel_permission_overwrites(community_id,channel_id,role_id,member_id,permission,effect)
      VALUES (_community_id,_channel_id,_role_id,_member_id,_permission,_effect);
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_update_channel_settings(
  _community_id uuid, _channel_id uuid, _name text, _description text,
  _slowmode_seconds integer, _content_visibility text, _bitrate integer,
  _video_quality text, _user_limit integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id=cmr.role_id AND cr.community_id=cmr.community_id
      WHERE cmr.community_id=_community_id AND cmr.user_id=auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean,false)
    ) THEN RAISE EXCEPTION 'You do not have permission to manage channels'; END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'Channel name must be 1–40 characters'; END IF;
  IF _content_visibility NOT IN ('default','spoiler') OR _video_quality NOT IN ('auto','720p') THEN RAISE EXCEPTION 'Invalid channel setting'; END IF;
  UPDATE public.channels SET
    name=btrim(_name), description=COALESCE(_description,''),
    slowmode_seconds=GREATEST(0,LEAST(COALESCE(_slowmode_seconds,0),21600)),
    content_visibility=_content_visibility,
    bitrate=GREATEST(8000,LEAST(COALESCE(_bitrate,64000),128000)),
    video_quality=_video_quality,
    user_limit=GREATEST(0,LEAST(COALESCE(_user_limit,0),99))
  WHERE id=_channel_id AND community_id=_community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;

-- Restrictive policies layer channel access on top of existing membership/ownership policies.
DROP POLICY IF EXISTS "Nexora channel visibility permission" ON public.channels;
CREATE POLICY "Nexora channel visibility permission"
  ON public.channels AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.nexora_has_channel_permission(id,'view_channel'));

DROP POLICY IF EXISTS "Nexora message visibility permission" ON public.messages;
CREATE POLICY "Nexora message visibility permission"
  ON public.messages AS RESTRICTIVE FOR SELECT TO authenticated
  USING (channel_id IS NULL OR public.nexora_has_channel_permission(channel_id,'view_channel'));

DROP POLICY IF EXISTS "Nexora message send permission" ON public.messages;
CREATE POLICY "Nexora message send permission"
  ON public.messages AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (channel_id IS NULL OR public.nexora_has_channel_permission(channel_id,'send_messages'));

REVOKE ALL ON FUNCTION public.nexora_has_channel_permission(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_manage_channel_category(uuid,uuid,text,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_delete_channel_category(uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_set_channel_overwrite(uuid,uuid,uuid,uuid,uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_update_channel_settings(uuid,uuid,text,text,integer,text,integer,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_has_channel_permission(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_manage_channel_category(uuid,uuid,text,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_delete_channel_category(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_set_channel_overwrite(uuid,uuid,uuid,uuid,uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_update_channel_settings(uuid,uuid,text,text,integer,text,integer,text,integer) TO authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.community_channel_categories;
EXCEPTION WHEN duplicate_object THEN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_move_channel_category(
  _community_id uuid, _channel_id uuid, _category_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id=cmr.role_id AND cr.community_id=cmr.community_id
      WHERE cmr.community_id=_community_id AND cmr.user_id=auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean,false)
    ) THEN RAISE EXCEPTION 'You do not have permission to move channels'; END IF;
  IF _category_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_channel_categories
    WHERE id=_category_id AND community_id=_community_id
  ) THEN RAISE EXCEPTION 'Category not found'; END IF;
  UPDATE public.channels SET category_id=_category_id
  WHERE id=_channel_id AND community_id=_community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.nexora_move_channel_category(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_move_channel_category(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.nexora_enforce_channel_slowmode()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_seconds integer;
BEGIN
  IF NEW.channel_id IS NULL OR NEW.user_id IS NULL THEN RETURN NEW; END IF;
  SELECT slowmode_seconds INTO v_seconds FROM public.channels WHERE id=NEW.channel_id;
  IF COALESCE(v_seconds,0) <= 0
    OR public.nexora_has_channel_permission(NEW.channel_id,'bypass_slowmode') THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.messages m
    WHERE m.channel_id=NEW.channel_id AND m.user_id=NEW.user_id
      AND m.created_at > COALESCE(NEW.created_at,now()) - make_interval(secs => v_seconds)
    LIMIT 1
  ) THEN
    RAISE EXCEPTION 'Slowmode is enabled for this channel. Please wait before sending another message.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS nexora_channel_slowmode_guard ON public.messages;
CREATE TRIGGER nexora_channel_slowmode_guard
BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.nexora_enforce_channel_slowmode();

GRANT SELECT ON public.community_channel_categories TO authenticated;
GRANT SELECT ON public.community_channel_permission_overwrites TO authenticated;
