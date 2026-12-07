-- Discord-style live category permission inheritance for channels.
-- Channels without channel-level overwrites inherit category permissions dynamically.
-- Syncing removes channel-level overrides so future category changes flow through.

CREATE OR REPLACE FUNCTION public.nexora_sync_channel_permissions(
  _community_id uuid,
  _channel_id uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_category_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.nexora_can_manage_community(_community_id)
    AND NOT EXISTS (
      SELECT 1
      FROM public.community_member_roles cmr
      JOIN public.community_roles cr
        ON cr.id = cmr.role_id AND cr.community_id = cmr.community_id
      WHERE cmr.community_id = _community_id
        AND cmr.user_id = auth.uid()
        AND COALESCE((cr.permissions ->> 'manage_channels')::boolean, false)
    ) THEN
    RAISE EXCEPTION 'You do not have permission to sync channel permissions';
  END IF;

  SELECT category_id
  INTO v_category_id
  FROM public.channels
  WHERE id = _channel_id
    AND community_id = _community_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Channel not found in this community';
  END IF;

  IF v_category_id IS NULL THEN
    RAISE EXCEPTION 'Channel must belong to a category before its permissions can be synced';
  END IF;

  DELETE FROM public.community_channel_permission_overwrites
  WHERE community_id = _community_id
    AND channel_id = _channel_id;
END;
$$;

REVOKE ALL ON FUNCTION public.nexora_sync_channel_permissions(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_sync_channel_permissions(uuid, uuid) TO authenticated;
