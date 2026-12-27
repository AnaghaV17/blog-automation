# Blog Automation System - Architecture & Workflow

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     GOOGLE SHEETS                                │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌────────────┐│
│  │   Finance   │ │  Business   │ │ Technology  │ │ Mixed Bag  ││
│  │   Sheet     │ │   Sheet     │ │    Sheet    │ │   Sheet    ││
│  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └─────┬──────┘│
└─────────┼───────────────┼───────────────┼───────────────┼───────┘
          │               │               │               │
          ▼               ▼               ▼               ▼
┌─────────────────────────────────────────────────────────────────┐
│                      FASTAPI BACKEND                             │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  /check_sheets → Detects new links, stores in DB          │  │
│  │  Status: "detected" → waits for admin approval            │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                    │
│                              ▼                                    │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    SUPABASE DATABASE                      │  │
│  │  ┌─────────────────────────────────────────────────────┐  │  │
│  │  │ posts table                                         │  │  │
│  │  │ - id, link, content, sources, status, category      │  │  │
│  │  │ Status flow: detected → processing → pending → approved │ │
│  │  └─────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                    │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  /process_link → SerpAPI search + HuggingFace content     │  │
│  │  Status: "processing" → waits for content generation      │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
          │               │
          ▼               ▼
┌──────────────────────┐ ┌─────────────────────────────────────────┐
│   ADMIN DASHBOARD    │ │            PUBLIC BLOG                   │
│  /admin/dashboard    │ │              / (home)                    │
│                      │ │                                         │
│  1. View detected    │ │  ┌───────────────────────────────────┐  │
│     links            │ │  │  - Category tabs:                  │  │
│                      │ │  │    Finance | Business | Tech |    │  │
│  2. Approve PROCESS  │ │  │    Mixed Bag                      │  │
│     → triggers       │ │  │  - Approved posts only             │  │
│     web search + AI  │ │  │  - Top 5 sources displayed         │  │
│                      │ │  └───────────────────────────────────┘  │
│  3. Review content   │ │                                         │
│  4. Approve PUBLISH  │ └─────────────────────────────────────────┘
│     → public blog    │
│  5. Edit/Delete      │
└──────────────────────┘
```

## Complete Workflow Sequence

### Step 1: Link Detection (Automatic)
```
User pastes link in Google Sheet
           │
           ▼
Google Sheets API (via /check_sheets)
           │
           ▼
Database: Create row with status="detected"
           │
           ▼
Log: "New link detected: {link} in category {category}"
```

### Step 2: Admin Notification & Processing Approval (Manual)
```
Admin views /admin/dashboard
           │
           ▼
Admin sees "Detected Links" section
           │
           ▼
Admin clicks "Proceed" on a link
           │
           ▼
API: /start_processing/{post_id}
           │
           ▼
SerpAPI: Search for related news
           │
           ▼
HuggingFace: Generate blog content (~1000 words)
           │
           ▼
Database: Update status="pending", store content + all sources
           │
           ▼
Log: "Content generated for post {id}"
```

### Step 3: Content Review & Publishing (Manual)
```
Admin views /admin/dashboard (Pending section)
           │
           ▼
Admin reviews:
  - Generated content
  - All sources used (not just top 5)
           │
           ├──► Edit content → /update_post/{id}
           │
           ├──► Approve → /approve_post/{id} → status="approved"
           │                                      │
           │                                      ▼
           │                              Public blog shows post
           │                              (Top 5 sources only)
           │
           └──► Reject/Delete → /delete_post/{id}
```

## API Endpoints

### Backend (FastAPI - port 8000)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/check_sheets` | GET | Scans all Google Sheets tabs for new links |
| `/posts` | GET | Returns all posts (filtered by status in frontend) |
| `/posts/{id}` | GET | Returns a single post |
| `/start_processing/{id}` | POST | Triggers web search + content generation |
| `/update_post/{id}` | PUT | Updates post content (admin editing) |
| `/approve_post/{id}` | PUT | Changes status to "approved" (publishes) |
| `/delete_post/{id}` | DELETE | Removes post entirely |

### Database Status Flow

```
detected → processing → pending → approved
    │           │           │
    │           │           │
    │           ▼           │
    │      Error/Retry ◄────┤
    │                       │
    ▼                       ▼
Delete               Delete/Edit
```

## Admin Dashboard Sections

1. **Detected Links** - New links from Google Sheets (not yet processed)
2. **Pending Review** - Content generated, awaiting publish approval
3. **Published** - Approved posts (can still edit/delete)

## Frontend Pages

| Page | Route | Description |
|------|-------|-------------|
| Public Blog | `/` | Shows approved posts by category |
| Admin Login | `/admin/login` | Email/password authentication |
| Admin Dashboard | `/admin/dashboard` | Full admin control panel |

## Logging

All API calls and operations are logged to console:
- New link detection
- Processing start/completion
- Content generation status
- Admin actions (approve/edit/delete)
- Errors and exceptions