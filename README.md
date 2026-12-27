# AI-Powered Blog Automation System

An automated blog content generation system that uses AI to create blog posts from links pasted in Google Sheets.

## Features

- **Google Sheets Integration**: Paste links in Google Sheets, system detects new entries
- **AI Content Generation**: Uses Hugging Face (Mistral-7B) to generate ~1000 word blog posts
- **Web Search**: Uses SerpAPI to find related news sources
- **Admin Approval Workflow**: Two-step approval process (processing + publishing)
- **Category Organization**: Finance, Business, Technology, Mixed Bag
- **FIFO Processing Queue**: Only one post processes at a time
- **Progress Tracking**: Real-time processing stages (queued → searching → generating → finalizing)
- **Duplicate Detection**: Automatically detects and reports duplicate links
- **Auto-Cleanup**: Rejected posts auto-delete after 10 minutes
- **Public Blog**: Published posts visible to all users
- **Admin Dashboard**: Separate login for content management

## Tech Stack

### Backend
- **Python 3.9+**
- **FastAPI** - Web framework
- **Supabase** - Database & authentication
- **Hugging Face Inference API** - AI content generation
- **SerpAPI** - Web search

### Frontend
- **Next.js 14** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Supabase Auth** - Authentication

### Deployment
- **Netlify** - Frontend hosting (free)
- **Render** - Backend hosting (free)

## Setup

### 1. Prerequisites

- Python 3.9+
- Node.js 18+
- Google Account (for Google Sheets)
- Supabase account
- Hugging Face account
- SerpAPI account

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
```

Edit `backend/.env`:
```env
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
HF_API_KEY=your_huggingface_api_key
SERPAPI_KEY=your_serpapi_key
SPREADSHEET_ID=your_google_sheet_id
```

### 3. Database Setup

Run the migration in Supabase SQL Editor:
```sql
-- Create posts table
DROP TABLE IF EXISTS posts;

CREATE TABLE posts (
  id SERIAL PRIMARY KEY,
  link TEXT NOT NULL,
  content TEXT NOT NULL,
  sources JSONB NOT NULL,
  status TEXT DEFAULT 'awaiting_processing_approval',
  category TEXT NOT NULL,
  processing_stage TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_created_at ON posts(created_at);
CREATE INDEX idx_posts_link ON posts(link);
```

### 4. Google Sheets Setup

1. Create a Google Sheet with 4 tabs: Finance, Business, Technology, Mixed Bag
2. Paste links in column A of each tab
3. Publish to web: File → Share → Publish to web → Entire Document → CSV
4. Copy the spreadsheet ID from the URL: `https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit`

### 5. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env.local file
cp .env.local.example .env.local
```

Edit `frontend/.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 6. Create Admin User

1. Go to Supabase Dashboard → Authentication → Users
2. Create a new user with email/password
3. This user will be the admin

## Usage

### Workflow

1. **Add Link**: Paste link in Google Sheet tab (Finance/Business/Technology/Mixed Bag)
2. **Check Sheets**: Click "📥" button in admin dashboard
3. **Approve Processing**: Admin clicks "✓ Approve Processing" or "✕ Reject"
4. **Auto-Processing**: On approval, web search + AI generation starts automatically
5. **Review Content**: Generated content appears in "Pending Review" with progress stages
6. **Publish**: Admin approves to publish to public blog

### Post Status Flow

```
awaiting_processing_approval → processing → pending → approved
                              ↓
                    processing_rejected (auto-deletes after 10 min)
```

### Processing Stages

- **📋 Queued**: Waiting to start processing
- **⏳ Waiting in queue**: Another post is currently processing
- **🔍 Searching web**: Finding related sources via SerpAPI
- **✍️ Generating content**: AI writing blog post via Hugging Face
- **✅ Finalizing**: Saving content to database

### Admin Dashboard Sections

- **Awaiting Processing Approval**: New links from sheets, need approval to process
- **Processing**: Currently running web search + AI generation (shows progress stage)
- **Pending Review**: Content generated, awaiting publish approval
- **Published**: Approved and live on blog
- **Rejected**: Processing rejected by admin (auto-deletes after 10 minutes)
- **Failed**: Processing encountered errors

### Duplicate Detection

When checking Google Sheets:
- New links are added to "Awaiting Processing Approval"
- Duplicate links (already in database) are reported but not added
- Notification shows count of duplicates found

## Running Locally

### Start Backend

```bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
uvicorn main:app --reload
```

Backend runs at: http://localhost:8000

### Start Frontend

```bash
cd frontend
npm run dev
```

Frontend runs at: http://localhost:3000

### Access Admin Dashboard

1. Go to http://localhost:3000/admin/login
2. Login with admin credentials
3. Dashboard shows all posts and controls

### Access Public Blog

1. Go to http://localhost:3000
2. Browse published posts by category tabs

### Deployment

GitHub Pages hosts **static sites only**, so the frontend (Next.js static export) goes on GitHub Pages, while the Python/FastAPI backend is hosted separately (e.g. Render free tier).

#### Frontend → GitHub Pages (static)

1. Create a GitHub repository and push this project.
2. Set these GitHub Actions secrets (Settings → Secrets and variables → Actions):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL` → your backend URL (e.g. `https://blog-backend.onrender.com`)
   - `NEXT_PUBLIC_ADMIN_API_KEY` → must match `ADMIN_API_KEY` in `backend/.env`
3. Push to `main` — the GitHub Action below builds and deploys to GitHub Pages.

Add this workflow at `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install frontend dependencies
        run: |
          cd frontend
          npm ci
      - name: Build frontend (static export)
        run: |
          cd frontend
          cp .env.local.example .env.local
          npm run build
      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: frontend/out

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    needs: build
    runs-on: ubuntu-latest
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

4. In the repository settings (Settings → Pages), set Build source to "GitHub Actions".
5. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.

#### Backend → Render (separate service)

The backend cannot run on GitHub Pages (no Python support). Deploy it to Render:

1. Push the `backend/` folder to a GitHub repository (or a subfolder of the same repo).
2. Go to Render → New → Web Service → connect your repository.
3. Build command: `pip install -r backend/requirements.txt`
4. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT` (run from `backend/`)
5. Add environment variables:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`, `SERPAPI_KEY`
   - `SPREADSHEET_ID`
   - `ADMIN_API_KEY` (strong secret — must match frontend)
   - `CORS_ORIGINS` → your GitHub Pages URL (e.g. `https://user.github.io/repo`)
6. Note your Render URL and set it as `NEXT_PUBLIC_API_URL` in the frontend.

#### Database → Supabase

Run the migrations in the Supabase SQL Editor:

```sql
CREATE TABLE posts (
  id SERIAL PRIMARY KEY,
  link TEXT NOT NULL,
  content TEXT NOT NULL,
  sources JSONB NOT NULL,
  status TEXT DEFAULT 'awaiting_processing_approval',
  category TEXT NOT NULL,
  processing_stage TEXT,
  title TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_created_at ON posts(created_at);
CREATE INDEX idx_posts_link ON posts(link);
```

## API Endpoints

### Public
- `GET /` - Health check
- `GET /posts` - Get all posts
- `GET /posts/{id}` - Get single post

### Admin (requires authentication)
- `GET /check_sheets` - Check Google Sheets for new links
- `POST /approve_processing/{id}` - Approve processing
- `POST /reject_processing/{id}` - Reject processing
- `POST /start_processing/{id}` - Start processing (background task)
- `PUT /update_post/{id}` - Update post content
- `PUT /approve_post/{id}` - Approve and publish
- `DELETE /delete_post/{id}` - Delete post

## Troubleshooting

### Google Sheets 401/403 Errors
- Make sure sheet is published to web (File → Share → Publish to web)
- Check SPREADSHEET_ID in .env

### SerpAPI 401 Unauthorized
- Check SERPAPI_KEY in .env
- Verify API key is valid and active

### HuggingFace 429 Rate Limited
- Free tier has rate limits
- Wait a few minutes and try again

### Processing Stuck
- Check backend logs for errors
- Verify API keys are valid
- Check SerpAPI/HuggingFace status

### Posts Not Showing
- Refresh admin dashboard
- Check browser console for errors
- Verify backend is running

## License

MIT
