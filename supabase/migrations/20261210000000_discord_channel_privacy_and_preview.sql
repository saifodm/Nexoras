-- Discord-style private channel defaults and effective permission previews.
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS is_private boolean NOT NULL DEFAULT false;

ALTER TABLE public.community_channel_permission_overwrites
  DROP CONSTRAINT IF EXISTS community_channel_permission_overwrites_permission_check;
ALTER TABLE public.community_channel_permission_overwrites
  ADD CONSTRAINT community_channel_permission_overwrites_permission_check
  CHECK (permission IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode','read_message_history'));

CREATE OR REPLACE FUNCTION public.nexora_has_channel_permission(
  _channel_id uuid,
  _permission text
) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_community_id uuid;
  v_category_id uuid;
  v_is_private boolean := false;
  v_base boolean := false;
  v_member_effect text;
  v_role_allow boolean := false;
  v_role_deny boolean := false;
  v_can_manage_channels boolean := false;
BEGIN
  IF auth.uid() IS NULL OR _permission NOT IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode','read_message_history') THEN
    RETURN false;
  END IF;

  SELECT c.community_id, c.category_id, COALESCE(c.is_private, false)
  INTO v_community_id, v_category_id, v_is_private
  FROM public.channels c WHERE c.id = _channel_id;
  IF v_community_id IS NULL THEN RETURN false; END IF;

  IF public.nexora_can_manage_community(v_community_id) THEN RETURN true; END IF;
  IF NOT public.nexora_is_community_member(v_community_id, auth.uid()) THEN RETURN false; END IF;

  SELECT COALESCE(bool_or(COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)), false)
  INTO v_can_manage_channels
  FROM public.community_member_roles cmr
  JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
  WHERE cmr.community_id = v_community_id AND cmr.user_id = auth.uid();
  IF v_can_manage_channels THEN RETURN true; END IF;

  SELECT COALESCE(bool_or(COALESCE((cr.permissions ->> _permission)::boolean, false)), false)
  INTO v_base
  FROM public.community_member_roles cmr
  JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
  WHERE cmr.community_id = v_community_id AND cmr.user_id = auth.uid();

  IF _permission = 'view_channel' THEN
    v_base := NOT v_is_private;
  ELSIF _permission IN ('send_messages','connect','speak','read_message_history') THEN
    v_base := true;
  END IF;

  SELECT o.effect INTO v_member_effect
  FROM public.community_channel_permission_overwrites o
  WHERE o.community_id = v_community_id
    AND o.member_id = auth.uid()
    AND o.permission = _permission
    AND (o.channel_id = _channel_id OR (o.channel_id IS NULL AND o.category_id = v_category_id))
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
    AND (o.channel_id = _channel_id OR (o.channel_id IS NULL AND o.category_id = v_category_id))
    AND (o.channel_id IS NOT NULL OR NOT EXISTS (
      SELECT 1
      FROM public.community_channel_permission_overwrites direct_o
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

CREATE OR REPLACE FUNCTION public.nexora_set_channel_privacy(
  _community_id uuid, _channel_id uuid, _is_private boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1
      FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = _community_id
        AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    ) THEN
    RAISE EXCEPTION 'You do not have permission to manage channel privacy';
  END IF;

  UPDATE public.channels
  SET is_private = COALESCE(_is_private, false)
  WHERE id = _channel_id AND community_id = _community_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Channel not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_set_channel_overwrite(
  _community_id uuid, _category_id uuid, _channel_id uuid,
  _role_id uuid, _member_id uuid, _permission text, _effect text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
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
    OR _permission NOT IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode','read_message_history')
    OR (_effect IS NOT NULL AND _effect NOT IN ('allow','deny')) THEN
    RAISE EXCEPTION 'Invalid permission overwrite';
  END IF;
  IF _category_id IS NOT NULL THEN
    SELECT community_id INTO v_target_community FROM public.community_channel_categories WHERE id = _category_id;
  ELSE
    SELECT community_id INTO v_target_community FROM public.channels WHERE id = _channel_id;
  END IF;
  IF v_target_community IS DISTINCT FROM _community_id THEN RAISE EXCEPTION 'Target does not belong to this community'; END IF;
  IF _role_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_roles WHERE id = _role_id AND community_id = _community_id
  ) THEN RAISE EXCEPTION 'Role does not belong to this community'; END IF;
  IF _member_id IS NOT NULL AND NOT public.nexora_is_community_member(_community_id, _member_id) THEN
    RAISE EXCEPTION 'Member does not belong to this community';
  END IF;
  IF _category_id IS NOT NULL THEN
    DELETE FROM public.community_channel_permission_overwrites
    WHERE category_id = _category_id AND role_id IS NOT DISTINCT FROM _role_id
      AND member_id IS NOT DISTINCT FROM _member_id AND permission = _permission;
    IF _effect IS NOT NULL THEN
      INSERT INTO public.community_channel_permission_overwrites(community_id,category_id,role_id,member_id,permission,effect)
      VALUES (_community_id,_category_id,_role_id,_member_id,_permission,_effect);
    END IF;
  ELSE
    DELETE FROM public.community_channel_permission_overwrites
    WHERE channel_id = _channel_id AND role_id IS NOT DISTINCT FROM _role_id
      AND member_id IS NOT DISTINCT FROM _member_id AND permission = _permission;
    IF _effect IS NOT NULL THEN
      INSERT INTO public.community_channel_permission_overwrites(community_id,channel_id,role_id,member_id,permission,effect)
      VALUES (_community_id,_channel_id,_role_id,_member_id,_permission,_effect);
    END IF;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.nexora_preview_channel_permissions(
  _channel_id uuid,
  _role_id uuid DEFAULT NULL,
  _member_id uuid DEFAULT NULL
) RETURNS TABLE(permission text, allowed boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_community_id uuid;
  v_category_id uuid;
  v_is_private boolean := false;
  v_can_manage boolean := false;
  v_target_manager boolean := false;
  v_permission text;
  v_base boolean;
  v_effect text;
  v_allow boolean;
  v_deny boolean;
BEGIN
  IF ((_role_id IS NOT NULL)::integer + (_member_id IS NOT NULL)::integer) <> 1 THEN
    RAISE EXCEPTION 'Choose exactly one role or member to preview';
  END IF;

  SELECT c.community_id, c.category_id, COALESCE(c.is_private, false)
  INTO v_community_id, v_category_id, v_is_private
  FROM public.channels c WHERE c.id = _channel_id;
  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Channel not found'; END IF;

  SELECT public.nexora_can_manage_community(v_community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = v_community_id AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    )
  INTO v_can_manage;
  IF NOT v_can_manage THEN RAISE EXCEPTION 'You do not have permission to preview channel permissions'; END IF;

  IF _role_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_roles WHERE id = _role_id AND community_id = v_community_id
  ) THEN RAISE EXCEPTION 'Role does not belong to this community'; END IF;
  IF _role_id IS NOT NULL THEN
    SELECT COALESCE((permissions ->> 'manage_channels')::boolean, false)
    INTO v_target_manager FROM public.community_roles
    WHERE id = _role_id AND community_id = v_community_id;
  ELSE
    SELECT COALESCE(bool_or(COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)), false)
    INTO v_target_manager
    FROM public.community_member_roles cmr
    JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
    WHERE cmr.community_id = v_community_id AND cmr.user_id = _member_id;
  END IF;
  IF _member_id IS NOT NULL AND NOT public.nexora_is_community_member(v_community_id, _member_id) THEN
    RAISE EXCEPTION 'Member does not belong to this community';
  END IF;

  FOREACH v_permission IN ARRAY ARRAY['view_channel','send_messages','connect','speak','manage_messages','bypass_slowmode','manage_channels','read_message_history'] LOOP
    v_base := false;
    v_effect := NULL;
    v_allow := false;
    v_deny := false;

    IF _role_id IS NOT NULL THEN
      SELECT COALESCE((cr.permissions ->> v_permission)::boolean, false)
      INTO v_base FROM public.community_roles cr
      WHERE cr.id = _role_id AND cr.community_id = v_community_id;
    ELSE
      SELECT COALESCE(bool_or(COALESCE((cr.permissions ->> v_permission)::boolean, false)), false)
      INTO v_base
      FROM public.community_member_roles cmr
      JOIN public.community_roles cr ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = v_community_id AND cmr.user_id = _member_id;
    END IF;

    IF v_permission = 'view_channel' THEN
      v_base := NOT v_is_private;
    ELSIF v_permission IN ('send_messages','connect','speak','read_message_history') THEN
      v_base := true;
    END IF;

    IF _member_id IS NOT NULL THEN
      SELECT o.effect INTO v_effect
      FROM public.community_channel_permission_overwrites o
      WHERE o.community_id = v_community_id AND o.member_id = _member_id
        AND o.permission = v_permission
        AND (o.channel_id = _channel_id OR (o.channel_id IS NULL AND o.category_id = v_category_id))
      ORDER BY (o.channel_id IS NOT NULL) DESC LIMIT 1;
    END IF;

    IF v_effect IS NULL THEN
      SELECT
        COALESCE(bool_or(o.effect = 'allow'), false),
        COALESCE(bool_or(o.effect = 'deny'), false)
      INTO v_allow, v_deny
      FROM public.community_channel_permission_overwrites o
      WHERE o.community_id = v_community_id
        AND o.permission = v_permission
        AND (o.channel_id = _channel_id OR (o.channel_id IS NULL AND o.category_id = v_category_id))
        AND (
          (_role_id IS NOT NULL AND o.role_id = _role_id)
          OR (_member_id IS NOT NULL AND o.role_id IN (
            SELECT cmr.role_id FROM public.community_member_roles cmr
            WHERE cmr.community_id = v_community_id AND cmr.user_id = _member_id
          ))
        )
        AND (o.channel_id IS NOT NULL OR NOT EXISTS (
          SELECT 1 FROM public.community_channel_permission_overwrites direct_o
          WHERE direct_o.channel_id = _channel_id
            AND direct_o.permission = v_permission
            AND (
              (_role_id IS NOT NULL AND direct_o.role_id = _role_id)
              OR (_member_id IS NOT NULL AND direct_o.role_id IN (
                SELECT cmr.role_id FROM public.community_member_roles cmr
                WHERE cmr.community_id = v_community_id AND cmr.user_id = _member_id
              ))
            )
        ));
      IF v_allow THEN v_effect := 'allow';
      ELSIF v_deny THEN v_effect := 'deny';
      END IF;
    END IF;

    permission := v_permission;
    IF v_target_manager THEN allowed := true;
    ELSIF v_effect IS NOT NULL THEN allowed := (v_effect = 'allow');
    ELSE allowed := v_base;
    END IF;
    RETURN NEXT;
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS "Nexora message visibility permission" ON public.messages;
CREATE POLICY "Nexora message visibility permission"
  ON public.messages AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    channel_id IS NULL
    OR (
      public.nexora_has_channel_permission(channel_id, 'view_channel')
      AND public.nexora_has_channel_permission(channel_id, 'read_message_history')
    )
  );

REVOKE ALL ON FUNCTION public.nexora_set_channel_privacy(uuid,uuid,boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_preview_channel_permissions(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_set_channel_privacy(uuid,uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_preview_channel_permissions(uuid,uuid,uuid) TO authenticated;
