-- Persist sidebar drag-and-drop ordering for channel categories and channels.
CREATE OR REPLACE FUNCTION public.nexora_reorder_channel_items(
  _community_id uuid,
  _item_type text,
  _ordered_ids uuid[]
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _expected_count integer;
  _updated_count integer;
BEGIN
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
    RAISE EXCEPTION 'You do not have permission to reorder channels';
  END IF;

  IF _item_type = 'category' THEN
    SELECT count(*) INTO _expected_count
    FROM public.community_channel_categories
    WHERE community_id = _community_id AND id = ANY(_ordered_ids);

    IF _expected_count <> COALESCE(cardinality(_ordered_ids), 0) THEN
      RAISE EXCEPTION 'One or more categories do not belong to this community';
    END IF;

    UPDATE public.community_channel_categories AS item
    SET position = ordered.ordinality - 1
    FROM unnest(_ordered_ids) WITH ORDINALITY AS ordered(id, ordinality)
    WHERE item.id = ordered.id AND item.community_id = _community_id;
    GET DIAGNOSTICS _updated_count = ROW_COUNT;
  ELSIF _item_type = 'channel' THEN
    SELECT count(*) INTO _expected_count
    FROM public.channels
    WHERE community_id = _community_id AND id = ANY(_ordered_ids);

    IF _expected_count <> COALESCE(cardinality(_ordered_ids), 0) THEN
      RAISE EXCEPTION 'One or more channels do not belong to this community';
    END IF;

    UPDATE public.channels AS item
    SET position = ordered.ordinality - 1
    FROM unnest(_ordered_ids) WITH ORDINALITY AS ordered(id, ordinality)
    WHERE item.id = ordered.id AND item.community_id = _community_id;
    GET DIAGNOSTICS _updated_count = ROW_COUNT;
  ELSE
    RAISE EXCEPTION 'Unsupported item type';
  END IF;

  IF _updated_count <> COALESCE(cardinality(_ordered_ids), 0) THEN
    RAISE EXCEPTION 'Could not save the complete sidebar order';
  END IF;
END;
$$;