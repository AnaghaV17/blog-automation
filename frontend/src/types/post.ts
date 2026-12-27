export interface Source {
  title: string;
  link: string;
  snippet?: string;
}

export interface Post {
  id: number;
  link: string;
  content: string;
  sources: Source[];
  status: string;
  category: string;
  created_at: string;
  title?: string;
  processing_stage?: string;
}