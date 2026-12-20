import type { Metadata } from 'next'
import { canonicalUrl } from "@evnx/config";
import { BlogIndex } from '@/components/blog/blog-index'

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Thoughts on developer security, .env management, and building Rust CLI tools.',
  alternates: {
    canonical: canonicalUrl("/blog"),
    types: { "application/rss+xml": canonicalUrl("/blog/rss.xml") },
  },
}

export default function BlogIndexPage() {
  return <BlogIndex />
}
