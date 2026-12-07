-- Securely persist category/channel drag-and-drop ordering and category moves.
CREATE OR REPLACE FUNCTION public.nexora_reorder_channel_items(
  _community_id uuid,
  _item_type text,
  _ordered_ids uuid[],
  _category_id uuid DEFAULT NULL,
  _channel_type text DEFAULT NULL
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

  IF COALESCE(cardinality(_ordered_ids), 0) = 0 THEN
    RETURN;
  END IF;

  IF _item_type = 'category' THEN
    SELECT count(*) INTO _expected_count
    FROM public.community_channel_categories
    WHERE community_id = _community_id AND id = ANY(_ordered_ids);

    IF _expected_count <> cardinality(_ordered_ids) THEN
      RAISE EXCEPTION 'One or more categories do not belong to this community, or the order contains duplicates';
    END IF;

    UPDATE public.community_channel_categories AS item
    SET position = ordered.ordinality - 1
    FROM unnest(_ordered_ids) WITH ORDINALITY AS ordered(id, ordinality)
    WHERE item.id = ordered.id AND item.community_id = _community_id;
    GET DIAGNOSTICS _updated_count = ROW_COUNT;
  ELSIF _item_type = 'channel' THEN
    IF _channel_type NOT IN ('text', 'voice', 'stage') THEN
      RAISE EXCEPTION 'Unsupported channel type';
    END IF;

    SELECT count(*) INTO _expected_count
    FROM public.channels
    WHERE community_id = _community_id
      AND category_id IS NOT DISTINCT FROM _category_id
      AND type = _channel_type
      AND id = ANY(_ordered_ids);

    IF _expected_count <> cardinality(_ordered_ids) THEN
      RAISE EXCEPTION 'Channels must belong to this community, category, and channel type, with no duplicates';
    END IF;

    UPDATE public.channels AS item
    SET position = ordered.ordinality - 1
    FROM unnest(_ordered_ids) WITH ORDINALITY AS ordered(id, ordinality)
    WHERE item.id = ordered.id
      AND item.community_id = _community_id
      AND item.category_id IS NOT DISTINCT FROM _category_id
      AND item.type = _channel_type;
    GET DIAGNOSTICS _updated_count = ROW_COUNT;
  ELSE
    RAISE EXCEPTION 'Unsupported item type';
  END IF;

  IF _updated_count <> cardinality(_ordered_ids) THEN
    RAISE EXCEPTION 'Could not save the complete sidebar order';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_move_channel_to_category(
  _community_id uuid,
  _channel_id uuid,
  _category_id uuid DEFAULT NULL,
  _position integer DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _next_position integer;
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
    RAISE EXCEPTION 'You do not have permission to move channels';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.channels
    WHERE id = _channel_id AND community_id = _community_id
  ) THEN
    RAISE EXCEPTION 'Channel not found in this community';
  END IF;

  IF _category_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_channel_categories
    WHERE id = _category_id AND community_id = _community_id
  ) THEN
    RAISE EXCEPTION 'Destination category not found in this community';
  END IF;

  SELECT COALESCE(MAX(position), -1) + 1 INTO _next_position
  FROM public.channels
  WHERE community_id = _community_id
    AND category_id IS NOT DISTINCT FROM _category_id;

  UPDATE public.channels
  SET category_id = _category_id, position = COALESCE(_position, _next_position)
  WHERE id = _channel_id AND community_id = _community_id;
END;
$$;