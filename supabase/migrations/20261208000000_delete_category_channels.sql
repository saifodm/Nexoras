-- Deleting a category also deletes every text, voice, and stage channel assigned to it.
-- Keep the operation inside the SECURITY DEFINER RPC so channel/category removal is atomic.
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
    ) THEN
    RAISE EXCEPTION 'You do not have permission to manage categories';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.community_channel_categories
    WHERE id = _category_id AND community_id = _community_id
  ) THEN
    RAISE EXCEPTION 'Category not found';
  END IF;

  -- Remove category-level permission overwrites before deleting the category.
  DELETE FROM public.community_channel_permission_overwrites
  WHERE community_id = _community_id AND category_id = _category_id;

  -- Delete all channels in the category, regardless of type.
  DELETE FROM public.channels
  WHERE community_id = _community_id AND category_id = _category_id;

  DELETE FROM public.community_channel_categories
  WHERE id = _category_id AND community_id = _community_id;
END;
$$;
