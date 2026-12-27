# Blog Automation - Deployment Guide

## Architecture Overview

```
┌─────────────────────────┐     ┌─────────────────────────┐
│      NETLIFY            │     │       RENDER            │
│    (Frontend)           │     │      (Backend)          │
│                        │     │                         │
│  Next.js Static Build   │     │  FastAPI Python Server  │
│  - Public Blog          │     │  - API Endpoints        │
│  - Admin Dashboard      │     │  - Database Connection  │
│  - Admin Login          │     │  - SerpAPI/HuggingFace  │
└─────────────────────────┘     └─────────────────────────┘
           │                              │
           ▼                              ▼
    ┌─────────────────────────────────────────────┐
    │              SUPABASE                       │
    │  - PostgreSQL Database                      │
    │  - Authentication (Admin Users)             │
    └─────────────────────────────────────────────┘
```

## Prerequisites

Before deployment, ensure you have:
1. **GitHub account** with repositories created
2. **Supabase project** set up and configured
3. **API Keys** ready:
   - HuggingFace API Token
   - SerpAPI API Key
   - Google Sheets API Key

---

## Step 1: Prepare Your Repositories

### Create GitHub Repositories

**Option A: Separate Repositories (Recommended)**

```bash
# Backend Repository
cd /path/to/blog-automation
git init
git add backend/
git commit -m "Add backend code"
gh repo create blog-backend --public --source=. --remote-name=origin
git push origin main

# Frontend Repository  
cd frontend
git init
git add .
git commit -m "Add frontend code"
gh repo create blog-frontend --public --source=. --remote-name=origin
git push origin main
```

**Option B: Monorepo (Alternative)**
- Push entire project to one repository
- Configure build paths in deployment platforms

---

## Step 2: Deploy Backend to Render

### 2.1 Create Render Account
1. Go to https://render.com
2. Sign up with GitHub
3. Connect your GitHub repository

### 2.2 Create Web Service
1. Click "New" → "Web Service"
2. Select your backend repository
3. Configure:
   - **Name**: `blog-backend`
   - **Branch**: `main`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`

### 2.3 Set Environment Variables
In Render dashboard, go to "Environment" and add:

| Key | Value |
|-----|-------|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Your Supabase anon key |
| `HF_API_KEY` | Your HuggingFace API token |
| `SERPAPI_KEY` | Your SerpAPI key |
| `GOOGLE_SHEETS_API_KEY` | Your Google Sheets API key |
| `SPREADSHEET_ID` | Your Google Sheet ID |

### 2.4 Configure Health Check
- **Health Check Path**: `/`
- **Timeout**: 30 seconds

### 2.5 Deploy
- Click "Create Web Service"
- Wait for build and deployment (~2-5 minutes)
- Note your backend URL (e.g., `https://blog-backend.onrender.com`)

---

## Step 3: Deploy Frontend to Netlify

### 3.1 Create Netlify Account
1. Go to https://netlify.com
2. Sign up with GitHub
3. Authorize Netlify access to your repositories

### 3.2 Configure Frontend Environment
Create/update `frontend/.env.local`:
```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=https://your-render-backend.onrender.com
```

### 3.3 Deploy from Git
1. Click "Add new site" → "Import an existing project"
2. Select your frontend repository
3. Configure:
   - **Base directory**: `frontend`
   - **Build command**: `npm run build`
   - **Publish directory**: `frontend/.next`
4. Click "Show advanced" → "New variable"
5. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL`

### 3.4 Deploy
- Click "Deploy site"
- Wait for build (~2-3 minutes)
- Note your frontend URL (e.g., `https://blog-frontend.netlify.app`)

---

## Step 4: Update Frontend API Calls

After deployment, update `frontend/src/app/admin/dashboard/page.tsx` and `frontend/src/app/page.tsx`:

Replace:
```javascript
fetch("http://localhost:8000/posts")
```

With:
```javascript
fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/posts`)
```

Redeploy frontend to apply changes.

---

## Step 5: Supabase Configuration

### 5.1 Create Posts Table
In Supabase SQL Editor, run:

```sql
CREATE TABLE posts (
  id SERIAL PRIMARY KEY,
  link TEXT NOT NULL,
  content TEXT NOT NULL,
  sources JSONB NOT NULL,
  status TEXT DEFAULT 'pending',
  category TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_category ON posts(category);
```

### 5.2 Configure Authentication
1. Go to Supabase Dashboard → Authentication
2. Settings → URL Configuration
3. Add your Netlify URL to "Site URL" and "Redirect URLs"
4. Enable Email auth provider (default)

### 5.3 Create Admin User
1. Go to Authentication → Users
2. Click "Add user"
3. Enter admin email and password
4. User will need to confirm email if confirmation is enabled

---

## Step 6: Google Sheets Setup

### 6.1 Create Google Sheet
1. Create new Google Sheet
2. Rename sheets: `Finance`, `Business`, `Technology`, `Mixed Bag`
3. Add column header "Link" in row 1 of each sheet

### 6.2 Publish to Web
1. File → Share → Publish to web
2. Select "Entire document"
3. Select "Web page"
4. Click "Publish"
5. Copy the published URL

### 6.3 Get Spreadsheet ID
From the published URL:
```
https://docs.google.com/spreadsheets/d/e/2PACX-1vXXXXX/pubhtml
```
The ID is `2PACX-1vXXXXX`

### 6.4 Get API Key
1. Go to https://console.cloud.google.com
2. Enable "Google Sheets API"
3. Go to Credentials → Create Credentials → API Key
4. Restrict to "Google Sheets API" (optional but recommended)

---

## Step 7: Test the Complete Flow

### 7.1 Local Testing (Before Deployment)
```bash
# Terminal 1 - Backend
cd backend
source venv/bin/activate
uvicorn main:app --reload

# Terminal 2 - Frontend
cd frontend
npm run dev
```

### 7.2 Production Testing
1. Open your Netlify frontend URL
2. Go to `/admin/login`
3. Sign in with your admin credentials
4. Check dashboard for detected links
5. Test the full workflow

---

## Troubleshooting

### Backend Issues

**500 Error on /check_sheets**
- Check Render logs for detailed error
- Verify Google Sheets API key and Spreadsheet ID
- Ensure Google Sheet is published to web

**Content Generation Fails**
- Check HuggingFace API key validity
- Verify SerpAPI quota (free tier: 100 searches/month)
- Check Render logs for specific errors

### Frontend Issues

**Failed to fetch posts**
- Verify NEXT_PUBLIC_API_URL points to correct Render backend
- Check browser console for CORS errors
- Ensure backend is running

**Authentication Issues**
- Verify Supabase URL and anon key
- Check Redirect URLs in Supabase
- Clear browser cache/cookies

### Performance Issues

**Slow Content Generation**
- HuggingFace free tier can be slow (queue times)
- Consider upgrading for faster generation
- Content generation takes 30-60 seconds typically

---

## Cost Summary

| Service | Free Tier | Notes |
|---------|-----------|-------|
| **Supabase** | ✓ Free | 500MB database, auth included |
| **Render** | ✓ Free | 750 hours/month, sleeps after 15min inactivity |
| **Netlify** | ✓ Free | 100GB bandwidth/month |
| **HuggingFace** | ✓ Free | Limited requests per hour |
| **SerpAPI** | ✗ Paid | $50/month after free tier |
| **Google Sheets** | ✓ Free | 300 queries/day |

**Estimated Monthly Cost**: $0 (with SerpAPI free tier usage)

---

## Security Considerations

### Environment Variables
- Never commit `.env` files to git
- Use platform-specific environment variables
- Rotate API keys periodically

### Supabase RLS (Row Level Security)
For production, consider enabling RLS:
```sql
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- Allow read for authenticated users
CREATE POLICY "Allow authenticated reads" ON posts
  FOR SELECT TO authenticated
  USING (true);

-- Allow admin to modify (add custom logic)
```

### API Rate Limiting
- SerpAPI free tier: 100 searches/month
- Google Sheets: 300 queries/day
- HuggingFace: Rate limited on free tier

Plan accordingly based on expected usage.

---

## Scaling Options

When you need more than free tier:

1. **Upgrade Render**: $7/month for always-on
2. **Upgrade SerpAPI**: $50/month for more searches
3. **Supabase Pro**: $25/month for larger DB
4. **Netlify Pro**: $19/month for more bandwidth

---

## Maintenance

### Regular Tasks
- Monitor API usage quotas
- Rotate API keys periodically
- Check Supabase for expired sessions
- Update dependencies (check Dependabot)

### Backup
- Supabase provides automatic daily backups (Pro plan)
- For free tier, export data periodically:
  ```sql
  COPY (SELECT * FROM posts) TO '/tmp/posts.csv' WITH CSV HEADER;