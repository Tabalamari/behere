-- ==============================================================================
-- Be HERE — Content Moderation Schema, Community Reporting & RLS Enforcement
-- Migration: 20261202000001_content_moderation.sql
-- Idempotent & Production-Ready (Task M.1)
-- ==============================================================================

-- 1. MODERATION STATUS ENUM
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'moderation_status' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.moderation_status AS ENUM ('pending', 'approved', 'rejected', 'flagged');
  END IF;
END $$;

-- 2. ALTER CONTENT TABLES (memories, comments, wishes) + IDEMPOTENT BACKFILL
-- Pre-existing rows are backfilled to 'approved' only when moderation_status is first added,
-- ensuring repeated runs never overwrite newly created 'pending' items.

-- 2a. public.memories
ALTER TABLE public.memories
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'memories'
      AND column_name = 'moderation_status'
  ) THEN
    ALTER TABLE public.memories
      ADD COLUMN moderation_status public.moderation_status NOT NULL DEFAULT 'pending';

    UPDATE public.memories
      SET moderation_status = 'approved',
          moderated_at = COALESCE(moderated_at, created_at)
      WHERE moderation_status = 'pending';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_memories_moderation_status
  ON public.memories (moderation_status);

-- 2b. public.comments
ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'comments'
      AND column_name = 'moderation_status'
  ) THEN
    ALTER TABLE public.comments
      ADD COLUMN moderation_status public.moderation_status NOT NULL DEFAULT 'pending';

    UPDATE public.comments
      SET moderation_status = 'approved',
          moderated_at = COALESCE(moderated_at, created_at)
      WHERE moderation_status = 'pending';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_comments_moderation_status
  ON public.comments (moderation_status);

-- 2c. public.wishes
ALTER TABLE public.wishes
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'wishes'
      AND column_name = 'moderation_status'
  ) THEN
    ALTER TABLE public.wishes
      ADD COLUMN moderation_status public.moderation_status NOT NULL DEFAULT 'pending';

    UPDATE public.wishes
      SET moderation_status = 'approved',
          moderated_at = COALESCE(moderated_at, created_at)
      WHERE moderation_status = 'pending';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wishes_moderation_status
  ON public.wishes (moderation_status);

-- 3. COMMUNITY CONTENT REPORTS TABLE
CREATE TABLE IF NOT EXISTS public.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('memory', 'comment', 'wish')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('illegal', 'nsfw_gore', 'hate_harassment', 'spam', 'other')),
  details VARCHAR(300) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_content_reports_reporter_target UNIQUE (reporter_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_content_reports_target
  ON public.content_reports (target_type, target_id);

-- 4. COMMUNITY REPORT AUTO-FLAG TRIGGER (>= 3 distinct user reports)
CREATE OR REPLACE FUNCTION public.handle_content_report_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  distinct_reports INTEGER;
BEGIN
  SELECT COUNT(DISTINCT reporter_id)
  INTO distinct_reports
  FROM public.content_reports
  WHERE target_type = NEW.target_type
    AND target_id = NEW.target_id;

  IF distinct_reports >= 3 THEN
    IF NEW.target_type = 'memory' THEN
      UPDATE public.memories
      SET moderation_status = 'flagged',
          moderation_reason = 'community_reports_threshold',
          moderated_at = now()
      WHERE id = NEW.target_id
        AND moderation_status = 'approved';
    ELSIF NEW.target_type = 'comment' THEN
      UPDATE public.comments
      SET moderation_status = 'flagged',
          moderation_reason = 'community_reports_threshold',
          moderated_at = now()
      WHERE id = NEW.target_id
        AND moderation_status = 'approved';
    ELSIF NEW.target_type = 'wish' THEN
      UPDATE public.wishes
      SET moderation_status = 'flagged',
          moderation_reason = 'community_reports_threshold',
          moderated_at = now()
      WHERE id = NEW.target_id
        AND moderation_status = 'approved';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_content_report_created ON public.content_reports;
CREATE TRIGGER on_content_report_created
  AFTER INSERT ON public.content_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_content_report_created();

-- 5. ROW LEVEL SECURITY (RLS) ENFORCEMENT

-- 5a. Memories
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public unlocked memories are visible to everyone" ON public.memories;
DROP POLICY IF EXISTS "Public memories are visible to everyone" ON public.memories;
CREATE POLICY "Public memories are visible to everyone"
ON public.memories FOR SELECT
USING (is_private = false AND moderation_status = 'approved');

DROP POLICY IF EXISTS "Users can read own unlocked private letters" ON public.memories;
DROP POLICY IF EXISTS "Users can view own memories" ON public.memories;
CREATE POLICY "Users can view own memories"
ON public.memories FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert own memories" ON public.memories;
CREATE POLICY "Authenticated users can insert own memories"
ON public.memories FOR INSERT
WITH CHECK (auth.uid() = user_id AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Users can delete own memories" ON public.memories;
CREATE POLICY "Users can delete own memories"
ON public.memories FOR DELETE
USING (auth.uid() = user_id);

-- 5b. Comments
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Comments are viewable by everyone" ON public.comments;
CREATE POLICY "Comments are viewable by everyone"
ON public.comments FOR SELECT
USING (moderation_status = 'approved');

DROP POLICY IF EXISTS "Users can view own comments" ON public.comments;
CREATE POLICY "Users can view own comments"
ON public.comments FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert comments" ON public.comments;
CREATE POLICY "Authenticated users can insert comments"
ON public.comments FOR INSERT
WITH CHECK (auth.uid() = user_id AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Users can delete own comments" ON public.comments;
CREATE POLICY "Users can delete own comments"
ON public.comments FOR DELETE
USING (auth.uid() = user_id);

-- 5c. Wishes
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Wishes are viewable by everyone" ON public.wishes;
CREATE POLICY "Wishes are viewable by everyone"
ON public.wishes FOR SELECT
USING (moderation_status = 'approved');

DROP POLICY IF EXISTS "Users can view own wishes" ON public.wishes;
CREATE POLICY "Users can view own wishes"
ON public.wishes FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert wishes" ON public.wishes;
CREATE POLICY "Authenticated users can insert wishes"
ON public.wishes FOR INSERT
WITH CHECK (auth.uid() = user_id AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Users can delete own wishes" ON public.wishes;
CREATE POLICY "Users can delete own wishes"
ON public.wishes FOR DELETE
USING (auth.uid() = user_id);

-- 5d. Content Reports
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can insert own reports" ON public.content_reports;
CREATE POLICY "Authenticated users can insert own reports"
ON public.content_reports FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view own reports" ON public.content_reports;
CREATE POLICY "Users can view own reports"
ON public.content_reports FOR SELECT
TO authenticated
USING (auth.uid() = reporter_id);

-- 6. UPDATE PUBLIC LOCKED LETTERS COUNTER TO EXCLUDE UNAPPROVED ITEMS
CREATE OR REPLACE FUNCTION public.get_locked_letters_count(loc_id UUID DEFAULT NULL)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.memories
  WHERE type = 'letter'
    AND is_private = false
    AND moderation_status = 'approved'
    AND unlock_date > now()
    AND (loc_id IS NULL OR location_id = loc_id);
$$;

GRANT EXECUTE ON FUNCTION public.get_locked_letters_count(UUID) TO anon, authenticated;
