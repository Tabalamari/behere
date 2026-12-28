-- Allow users to optionally publish photos, videos, and letters anonymously
-- while retaining ownership (user_id) for moderation, editing, and deletion in their Cabinet.
ALTER TABLE public.memories
ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT FALSE;
