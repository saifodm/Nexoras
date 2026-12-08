-- Allow authenticated authors to delete their own server messages.
-- Channel visibility and send policies do not grant DELETE access.
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can delete their own channel messages" ON public.messages;
CREATE POLICY "Users can delete their own channel messages"
  ON public.messages
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

GRANT DELETE ON TABLE public.messages TO authenticated;
