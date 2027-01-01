"""
Blog Automation Backend
=======================

FastAPI service that powers the AI blog automation pipeline:

1. Detects new links from published Google Sheets tabs.
2. Admin approves/rejects links for processing.
3. Background worker runs SerpAPI web search + Google Gemini content generation
   (FIFO queue - one post at a time).
4. Admin reviews generated content and publishes to the public blog.

Admin endpoints require the `X-API-Key` header matching `ADMIN_API_KEY`.

Run locally:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import csv
import io
import logging
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, List, Optional

import google.generativeai as genai
import requests
from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import Client, create_client

from config import settings, validate

load_dotenv()
validate()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("blog-automation")

supabase: Optional[Client] = None
if settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY:
    supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
else:
    logger.warning("Supabase credentials not configured - DB calls will fail")

if settings.GEMINI_API_KEY:
    genai.configure(api_key=settings.GEMINI_API_KEY)

app = FastAPI(
    title="Blog Automation API",
    description="AI-powered blog content generation pipeline",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    # Wildcard origins are fine here: admin endpoints require the X-API-Key
    # header, and the browser-facing Supabase auth does not use cookies.
    allow_origins=settings.CORS_ORIGINS if settings.CORS_ORIGINS != ["*"] else ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

processing_lock = threading.Lock()
_current_processing_id: Optional[int] = None
_abort_flags: dict[int, bool] = {}


class PostUpdate(BaseModel):
    content: Optional[str] = None
    sources: Optional[List[Any]] = None
    status: Optional[str] = None
    processing_stage: Optional[str] = None
    title: Optional[str] = None


def verify_admin_key(x_api_key: Optional[str] = None) -> None:
    expected = settings.ADMIN_API_KEY
    if not expected or expected == "change-me-to-a-strong-secret":
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Backend not configured: set ADMIN_API_KEY",
        )
    if not x_api_key or x_api_key != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing admin API key",
        )


def _db():
    if supabase is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database client not initialized",
        )
    return supabase


def is_valid_url(text: str) -> bool:
    return bool(text) and text.strip().lower().startswith(("http://", "https://"))


def get_search_query(link: str) -> str:
    from prompts import SEARCH_QUERY_TEMPLATE
    return SEARCH_QUERY_TEMPLATE.format(link=link)


def get_title_from_link(link: str) -> str:
    try:
        from urllib.parse import urlparse
        parsed = urlparse(link)
        path = parsed.path.replace("/", " ").replace("-", " ").replace("_", " ").strip()
        domain = parsed.netloc.replace("www.", "")
        return (path.title() if path else domain.title()) if (path or domain) else "Blog Post"
    except Exception:
        return "Blog Post"


def get_content_prompt(link: str, sources: List[dict]) -> str:
    from prompts import CONTENT_GENERATION_PROMPT
    sources_text = "\n".join(
        f"- {s.get('title', '')}: {s.get('snippet', '')}" for s in sources[:10]
    )
    return CONTENT_GENERATION_PROMPT.format(link=link, sources=sources_text)


def update_processing_stage(post_id: int, stage: str) -> None:
    try:
        _db().table("posts").update({"processing_stage": stage}).eq("id", post_id).execute()
        logger.info(f"Post {post_id} stage -> {stage}")
    except Exception as exc:
        logger.error(f"Failed to update stage for post {post_id}: {exc}")


def cleanup_old_rejected_posts() -> None:
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)
        response = (
            _db()
            .table("posts")
            .select("id")
            .eq("status", settings.STATUS_REJECTED)
            .lt("created_at", cutoff.isoformat())
            .execute()
        )
        for post in response.data or []:
            _db().table("posts").delete().eq("id", post["id"]).execute()
            logger.info(f"Auto-deleted rejected post {post['id']} (>10 min old)")
    except Exception as exc:
        logger.error(f"Rejected-post cleanup failed: {exc}")


def check_abort(post_id: int) -> bool:
    return _abort_flags.get(post_id, False)


# ---------------------------------------------------------------------------
# Public endpoints
# ---------------------------------------------------------------------------
@app.get("/", tags=["Public"])
def read_root():
    return {"message": "Blog Automation API", "status": "running", "version": "2.0.0"}


@app.get("/posts", tags=["Public"])
def get_posts():
    """Return all posts (newest first). Frontend filters by status/category."""
    try:
        cleanup_old_rejected_posts()
        response = _db().table("posts").select("*").order("id", desc=True).execute()
        return response.data or []
    except Exception as exc:
        logger.error(f"get_posts failed: {exc}")
        try:
            response = (
                _db()
                .table("posts")
                .select("id, link, content, sources, status, category, created_at")
                .order("id", desc=True)
                .execute()
            )
            return response.data or []
        except Exception as exc2:
            logger.error(f"get_posts fallback failed: {exc2}")
            raise HTTPException(status_code=500, detail=str(exc2))


@app.get("/posts/{post_id}", tags=["Public"])
def get_post(post_id: int):
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        return response.data[0]
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"get_post({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# Admin endpoints (require X-API-Key)
# ---------------------------------------------------------------------------
@app.post("/check_sheets", tags=["Admin"])
def check_sheets(x_api_key: Optional[str] = None):
    """Scan published Google Sheet tabs for new links and insert them into the DB."""
    verify_admin_key(x_api_key)
    if not settings.SPREADSHEET_ID:
        raise HTTPException(status_code=500, detail="SPREADSHEET_ID not configured")

    new_links: list[dict] = []
    duplicate_links: list[dict] = []
    errors: list[str] = []

    logger.info("Checking Google Sheets for new links")

    for category, sheet_name in settings.CATEGORIES.items():
        try:
            sheet_csv_url = (
                f"https://docs.google.com/spreadsheets/d/{settings.SPREADSHEET_ID}"
                f"/gviz/tq?tqx=out:csv&sheet={sheet_name}"
            )
            response = requests.get(sheet_csv_url, timeout=30)

            if response.status_code in (401, 404):
                pub_url = f"https://docs.google.com/spreadsheets/d/{settings.SPREADSHEET_ID}/pub?output=csv"
                pub_response = requests.get(pub_url, timeout=30)
                if pub_response.status_code != 200:
                    errors.append(f"Sheet '{sheet_name}' returned HTTP {pub_response.status_code}")
                    continue
                text = pub_response.text
            else:
                response.raise_for_status()
                text = response.text

            reader = csv.reader(io.StringIO(text))
            rows = list(reader)
            if len(rows) <= 1:
                continue

            for i, row in enumerate(rows[1:], start=2):
                if not row:
                    continue
                potential_link = row[0].strip().strip('"')
                if not is_valid_url(potential_link):
                    continue

                existing = (
                    _db().table("posts").select("id").eq("link", potential_link).execute()
                )
                if existing.data:
                    duplicate_links.append({"link": potential_link, "category": category, "row": i})
                    continue

                _db().table("posts").insert(
                    {
                        "link": potential_link,
                        "content": "",
                        "sources": [],
                        "status": settings.STATUS_AWAITING,
                        "category": category,
                        "processing_stage": None,
                    }
                ).execute()
                new_links.append({"link": potential_link, "category": category, "row": i})
                logger.info(f"New link detected: {potential_link} [{category}]")

        except requests.exceptions.HTTPError as exc:
            errors.append(f"Sheet '{sheet_name}' HTTP {exc.response.status_code}: publish to web")
            logger.warning(errors[-1])
        except Exception as exc:
            errors.append(f"Sheet '{sheet_name}': {exc}")
            logger.error(errors[-1])

    result = {
        "message": f"Checked {len(settings.CATEGORIES)} sheets",
        "new_links_count": len(new_links),
        "new_links": new_links,
        "duplicate_links_count": len(duplicate_links),
        "duplicate_links": duplicate_links,
    }
    if errors:
        result["errors"] = errors
        result["partial_success"] = len(new_links) > 0
    return result


@app.post("/approve_processing/{post_id}", tags=["Admin"])
def approve_processing(post_id: int, x_api_key: Optional[str] = None):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        post = response.data[0]
        if post["status"] != settings.STATUS_AWAITING:
            raise HTTPException(
                status_code=400,
                detail=f"Post status is '{post['status']}', expected '{settings.STATUS_AWAITING}'",
            )
        _db().table("posts").update(
            {"status": settings.STATUS_PROCESSING, "processing_stage": settings.STAGE_QUEUED}
        ).eq("id", post_id).execute()
        logger.info(f"Post {post_id} approved for processing")
        return {"message": "Processing approved", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"approve_processing({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/reject_processing/{post_id}", tags=["Admin"])
def reject_processing(post_id: int, x_api_key: Optional[str] = None):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        post = response.data[0]
        if post["status"] != settings.STATUS_AWAITING:
            raise HTTPException(
                status_code=400,
                detail=f"Post status is '{post['status']}', expected '{settings.STATUS_AWAITING}'",
            )
        _db().table("posts").update({"status": settings.STATUS_REJECTED}).eq("id", post_id).execute()
        logger.info(f"Post {post_id} rejected")
        return {"message": "Processing rejected", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"reject_processing({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/abort_processing/{post_id}", tags=["Admin"])
def abort_processing(post_id: int, x_api_key: Optional[str] = None):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        post = response.data[0]
        if post["status"] != settings.STATUS_PROCESSING:
            raise HTTPException(
                status_code=400,
                detail=f"Post status is '{post['status']}', expected '{settings.STATUS_PROCESSING}'",
            )
        _abort_flags[post_id] = True
        _db().table("posts").update(
            {"status": settings.STATUS_ABORTED, "processing_stage": None}
        ).eq("id", post_id).execute()
        logger.info(f"Post {post_id} aborted")
        return {"message": "Processing aborted", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"abort_processing({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/start_processing/{post_id}", tags=["Admin"])
def start_processing(
    post_id: int,
    background_tasks: BackgroundTasks,
    x_api_key: Optional[str] = None,
):
    """Queue the post for background search + AI generation (FIFO)."""
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        post = response.data[0]
        if post["status"] in (settings.STATUS_PENDING, settings.STATUS_APPROVED):
            return {
                "message": f"Post already {post['status']}",
                "post_id": post_id,
                "status": post["status"],
            }
        if post["status"] != settings.STATUS_PROCESSING:
            raise HTTPException(
                status_code=400,
                detail=f"Post status is '{post['status']}', expected '{settings.STATUS_PROCESSING}'",
            )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"start_processing fetch failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))

    background_tasks.add_task(process_post_background, post_id)
    return {"message": "Processing queued", "post_id": post_id, "status": "processing"}


# ---------------------------------------------------------------------------
# Background worker
# ---------------------------------------------------------------------------
def process_post_background(post_id: int) -> None:
    """Web search -> Gemini generation -> save to DB. Runs in a background thread."""
    global _current_processing_id

    with processing_lock:
        if _current_processing_id is not None:
            logger.info(
                f"Post {post_id} waiting in queue (current: {_current_processing_id})"
            )
            update_processing_stage(post_id, settings.STAGE_WAITING)
        while _current_processing_id is not None:
            time.sleep(1)
            if check_abort(post_id):
                break
        if check_abort(post_id):
            _current_processing_id = None
            return
        _current_processing_id = post_id
        logger.info(f"Post {post_id} started processing")

    try:
        if check_abort(post_id):
            return

        # --- Step 1: Web search (SerpAPI) ---
        update_processing_stage(post_id, settings.STAGE_SEARCHING)
        link_row = _db().table("posts").select("link").eq("id", post_id).execute()
        link = link_row.data[0]["link"]
        query = get_search_query(link)
        logger.info(f"SerpAPI query: {query}")

        sources: list[dict] = []
        try:
            if settings.SERPAPI_KEY:
                search_response = requests.get(
                    "https://serpapi.com/search",
                    params={
                        "q": query,
                        "api_key": settings.SERPAPI_KEY,
                        "num": 10,
                        "tbm": "nws",
                    },
                    timeout=30,
                )
                if search_response.status_code == 401:
                    logger.error("SerpAPI unauthorized")
                elif search_response.status_code == 429:
                    logger.error("SerpAPI rate limited")
                else:
                    search_response.raise_for_status()
                    data = search_response.json()
                    results = data.get("news_results") or data.get("organic_results", [])
                    sources = [
                        {
                            "title": it.get("title"),
                            "link": it.get("link"),
                            "snippet": it.get("snippet", ""),
                        }
                        for it in results[:10]
                    ]
                    logger.info(f"Found {len(sources)} sources")
        except requests.exceptions.RequestException as exc:
            logger.error(f"SerpAPI request failed: {exc}")

        if check_abort(post_id):
            return

        # --- Step 2: Content generation (Google Gemini) ---
        update_processing_stage(post_id, settings.STAGE_GENERATING)
        post = _db().table("posts").select("*").eq("id", post_id).execute().data[0]
        prompt = get_content_prompt(post["link"], sources)

        content = ""
        last_error = ""
        try:
            if settings.GEMINI_API_KEY:
                update_processing_stage(post_id, settings.STAGE_CALLING_GEMINI)
                model = genai.GenerativeModel(settings.GEMINI_MODEL)
                response = model.generate_content(
                    prompt,
                    generation_config={"max_output_tokens": 4096, "temperature": 0.7},
                )
                if response and response.text:
                    content = response.text.strip()
                    logger.info(f"Generated {len(content)} chars")
                else:
                    last_error = "Gemini returned empty response"
        except Exception as exc:
            last_error = f"Gemini API failed: {exc}"
            logger.error(last_error)

        if not content:
            content = f"Content generation failed: {last_error}"
            logger.error(last_error)

        # Parse ===TITLE=== / ===CONTENT=== markers if present
        title = ""
        if "===TITLE===" in content and "===CONTENT===" in content:
            try:
                title = content.split("===TITLE===")[1].split("===CONTENT===")[0].strip()
                content = content.split("===CONTENT===")[1].strip()
            except Exception:
                pass
        if not title:
            title = get_title_from_link(post["link"])

        if check_abort(post_id):
            return

        # --- Step 3: Finalize ---
        update_processing_stage(post_id, settings.STAGE_FINALIZING)
        try:
            _db().table("posts").update(
                {
                    "content": content,
                    "sources": sources,
                    "status": settings.STATUS_PENDING,
                    "processing_stage": None,
                    "title": title,
                }
            ).eq("id", post_id).execute()
            logger.info(f"Post {post_id} saved (status=pending)")
        except Exception as exc:
            logger.error(f"Final update failed (trying without title): {exc}")
            _db().table("posts").update(
                {
                    "content": content,
                    "sources": sources,
                    "status": settings.STATUS_PENDING,
                    "processing_stage": None,
                }
            ).eq("id", post_id).execute()

    except Exception as exc:
        logger.error(f"process_post_background({post_id}) failed: {exc}")
        try:
            _db().table("posts").update(
                {"status": settings.STATUS_FAILED, "processing_stage": None}
            ).eq("id", post_id).execute()
        except Exception:
            pass
    finally:
        with processing_lock:
            _current_processing_id = None
            _abort_flags.pop(post_id, None)
            logger.info(f"Post {post_id} processing complete, lock released")


# ---------------------------------------------------------------------------
# Post mutating endpoints (admin)
# ---------------------------------------------------------------------------
@app.put("/update_post/{post_id}", tags=["Admin"])
def update_post(
    post_id: int,
    post_data: PostUpdate,
    x_api_key: Optional[str] = None,
):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")

        update_dict: dict[str, Any] = {}
        if post_data.content is not None:
            update_dict["content"] = post_data.content
        if post_data.sources is not None:
            update_dict["sources"] = post_data.sources
        if post_data.status is not None:
            update_dict["status"] = post_data.status
        if post_data.processing_stage is not None:
            update_dict["processing_stage"] = post_data.processing_stage
        if post_data.title is not None:
            update_dict["title"] = post_data.title

        if not update_dict:
            return {"message": "No updates provided", "post_id": post_id}

        try:
            _db().table("posts").update(update_dict).eq("id", post_id).execute()
        except Exception as db_error:
            logger.error(f"DB update failed: {db_error}")
            update_dict.pop("processing_stage", None)
            update_dict.pop("title", None)
            _db().table("posts").update(update_dict).eq("id", post_id).execute()

        return {"message": "Post updated successfully", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"update_post({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.put("/approve_post/{post_id}", tags=["Admin"])
def approve_post(post_id: int, x_api_key: Optional[str] = None):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("*").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        post = response.data[0]
        if post["status"] != settings.STATUS_PENDING:
            raise HTTPException(
                status_code=400,
                detail=f"Post status is '{post['status']}', expected '{settings.STATUS_PENDING}'",
            )
        _db().table("posts").update({"status": settings.STATUS_APPROVED}).eq("id", post_id).execute()
        logger.info(f"Post {post_id} published")
        return {"message": "Post approved and published", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"approve_post({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.delete("/delete_post/{post_id}", tags=["Admin"])
def delete_post(post_id: int, x_api_key: Optional[str] = None):
    verify_admin_key(x_api_key)
    try:
        response = _db().table("posts").select("id").eq("id", post_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Post not found")
        _db().table("posts").delete().eq("id", post_id).execute()
        logger.info(f"Post {post_id} deleted")
        return {"message": "Post deleted", "post_id": post_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"delete_post({post_id}) failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))
    return _abort_flags.get(post_id, False)