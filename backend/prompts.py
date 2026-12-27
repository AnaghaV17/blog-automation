# Prompts for AI content generation

CONTENT_GENERATION_PROMPT = """
Write a comprehensive, well-structured blog post (around 1000 words) about the topic from this link: {link}.

IMPORTANT: You MUST use and reference these recent sources in your content: {sources}

Requirements:
1. Start with an engaging introduction
2. Cover the main topic thoroughly with at least 3-4 key points
3. Include insights from the provided sources
4. End with a meaningful conclusion
5. Do NOT use markdown headings like ## or ** - write in plain paragraphs
6. Make sure the content is complete and doesn't end abruptly
7. The blog should be informative, engaging, and professional

Output format - MUST include a title at the top, separated by ===TITLE===
Example:
===TITLE===
Your Generated Title Here
===CONTENT===
Your blog content here...
"""

SEARCH_QUERY_TEMPLATE = "latest news and developments related to {link}"