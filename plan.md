# Blog Automation Project Plan

## Requirements Analysis

### Core Features
1. **Google Sheets Integration**: Monitor multiple sheets (Finance, Business, Technology, Mixed Bag) for new links
2. **AI Content Generation**:
   - Analyze provided link
   - Search web for related sources (latest news in finance, tech, fintech, economy, AI, innovations, business)
   - Generate ~1000 word blog posts
   - Assign category based on sheet
3. **Admin Approval System**:
   - Send generated content to admin
   - Admin sees all sources used
   - Admin approves/rejects posts
4. **User-Facing Blog**:
   - Public access to published posts
   - Tabs for categories: Finance, Business, Technology, Mixed Bag
   - Display top 5 sources per post
5. **Authentication**: Separate admin login vs public user access
6. **Deployment**: Free platforms for static/dynamic content

### Technical Considerations
- Real-time monitoring of Google Sheets
- Web scraping for additional sources
- AI API integration (e.g., OpenAI GPT)
- Database for storing posts, sources, approval status
- Responsive web interface
- Secure admin authentication

## Preferred Tech Stack

### Backend
- **Python** with FastAPI: Lightweight and fast for AI integration
- **Node.js** with Express: Alternative for JavaScript ecosystem

### Frontend
- **Next.js**: Preferred for static blog rendering with server-side generation and static export capabilities
- **React**: Alternative for more dynamic interfaces

### Database
- **Supabase** (PostgreSQL): Preferred - free tier with no expiration, generous limits, built-in auth
- **MongoDB Atlas**: Alternative, but free tier has limitations

### AI & APIs
- **Hugging Face Inference API**: Free for content generation using open-source models like Mistral-7B
- **Google Custom Search API**: Free tier (100 queries/day) for web search and source aggregation
- **Google Sheets API**: For monitoring spreadsheet changes

### Authentication
- **Firebase Auth**: Preferred for ease of use, quick setup, and scalability
- **JWT with custom implementation**: Alternative for more control, but requires more setup

### Deployment
- **GitHub Pages**: Preferred for truly free static blogs (no expiration, unlimited)
- **Frontend**: Vercel (free tier, good for Next.js)
- **Backend**: Railway (free tier, but sleeps after inactivity - not ideal)
- **Database**: Supabase (free forever)
- **Alternative Backend**: Use serverless functions on Vercel/Netlify to avoid inactivity issues

## System Architecture

```mermaid
graph TD
    A[Google Sheet] --> B[Webhook/Polling Service]
    B --> C[Link Detection]
    C --> D[AI Content Generator]
    D --> E[Web Scraper for Sources]
    E --> F[Content Generation ~1000 words]
    F --> G[Admin Dashboard]
    G --> H{Approval?}
    H -->|Yes| I[Publish to Blog]
    H -->|No| J[Reject/Revise]
    I --> K[User Blog Interface]
    K --> L[Display Post + Top 5 Sources]
```

### Data Flow
1. User adds link to Google Sheet
2. System detects new row
3. AI analyzes link and searches for related content
4. Generates blog post with all sources tracked
5. Sends to admin for review (shows all sources)
6. Upon approval, publishes post (shows top 5 sources to users)

## Admin Access Implementation

### Authentication Approach
- **Separate Login System**: Admin has dedicated login page (/admin/login)
- **Session Management**: Use JWT tokens or server-side sessions
- **Role-Based Access**: Admin role vs public user
- **Security**: HTTPS, password hashing, rate limiting

### Admin Dashboard Features
- View pending posts
- Review generated content
- See all sources used by AI
- Approve/Reject posts
- Edit content if needed
- View published posts

### User Access
- Public blog without authentication
- Read-only access to published content
- Sources displayed: Top 5 most relevant

## Deployment Strategy

### Free Platform Options
1. **Netlify + Vercel**: For frontend (static generation)
2. **Railway/Render**: For backend API (free tiers available)
3. **MongoDB Atlas**: Free database tier
4. **GitHub Pages**: Alternative for static sites

### Deployment Plan
- Frontend: Deploy to Vercel/Netlify
- Backend: Deploy to Railway with free tier
- Database: MongoDB Atlas free cluster
- Domain: Use free subdomains or custom domain

## Implementation Roadmap

See attached todo list for detailed steps.