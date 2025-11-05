-- Row Level Security policies for chat_room_member and chat_room
-- Only CREATE POLICY statements are used per instructions.

CREATE POLICY "Members can view their own membership" ON public.chat_room_member
FOR SELECT
TO authenticated
USING ((select auth.uid()) = member_id);

CREATE POLICY "Members can add themselves to public rooms" ON public.chat_room_member
FOR INSERT
TO authenticated
WITH CHECK (
  (select auth.uid()) = member_id
  AND chat_room_id IN (
    SELECT id FROM public.chat_room WHERE is_public
  )
);

CREATE POLICY "Members can delete their own membership" ON public.chat_room_member
FOR DELETE
TO authenticated
USING ((select auth.uid()) = member_id);

CREATE POLICY "Public rooms are viewable by everyone" ON public.chat_room
FOR SELECT
TO authenticated, anon
USING (is_public);
