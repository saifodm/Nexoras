-- Allow members with Manage Channels to see channels they administer,
-- even when a category-level view_channel overwrite denies ordinary visibility.
-- Community owners/global community managers retain their existing bypass.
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
  v_can_manage_channels boolean := false;
BEGIN
  IF auth.uid() IS NULL OR _permission NOT IN ('view_channel','send_messages','connect','speak','manage_channels','manage_messages','bypass_slowmode') THEN
    RETURN false;
  END IF;

  SELECT c.community_id, c.category_id INTO v_community_id, v_category_id
  FROM public.channels c WHERE c.id = _channel_id;
  IF v_community_id IS NULL THEN RETURN false; END IF;

  -- Check community-level managers before membership: owners/managers must
  -- retain visibility even if their membership row is absent or delayed.
  IF public.nexora_can_manage_community(v_community_id) THEN RETURN true; END IF;
  IF NOT public.nexora_is_community_member(v_community_id, auth.uid()) THEN RETURN false; END IF;

  -- Manage Channels is an administrative permission and must not be blocked
  -- by a category/channel view_channel deny overwrite.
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
