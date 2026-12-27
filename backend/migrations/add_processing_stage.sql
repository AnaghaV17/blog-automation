-- Add processing_stage column to posts table
-- This column tracks the current stage of processing

ALTER TABLE posts ADD COLUMN IF NOT EXISTS processing_stage TEXT;

-- Add index on status for faster queries
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);

-- Add index on created_at for auto-cleanup queries
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at);

-- Add index on link for duplicate checking
CREATE INDEX IF NOT EXISTS idx_posts_link ON posts(link);
