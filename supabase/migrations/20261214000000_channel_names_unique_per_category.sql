-- Allow the same channel name in different categories while keeping
-- names unique within each category (and in the uncategorized section).

ALTER TABLE public.channels
  DROP CONSTRAINT IF EXISTS channels_community_name_key;

DROP INDEX IF EXISTS public.channels_community_name_key;

CREATE UNIQUE INDEX IF NOT EXISTS channels_community_name_uncategorized_uidx
  ON public.channels (community_id, name)
  WHERE category_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS channels_community_name_category_uidx
  ON public.channels (community_id, category_id, name)
  WHERE category_id IS NOT NULL;
