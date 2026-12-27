-- Add title column to posts table
ALTER TABLE posts ADD COLUMN IF NOT EXISTS title TEXT;

-- Also add created_at column if it doesn't exist (for ordering)
ALTER TABLE posts ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
