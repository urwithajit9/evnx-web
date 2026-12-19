import type { Metadata } from 'next'
import { canonicalUrl } from "@evnx/config";
import { BlogIndex } from '@/components/blog/blog-index'
import { getAllBlogTags } from '@/lib/content'

/**
 * One prebuilt page per tag. These replace `/blog?tag=…`, which a static
 * export cannot serve (the query string never reaches a file). Old links are
 * 301'd here by `functions/blog/index.ts`.
 */
export const dynamicParams = false

export function generateStaticParams() {
  return getAllBlogTags().map(tag => ({ tag }))
}

type Props = { params: Promise<{ tag: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params
  return {
    title: `Posts tagged #${tag}`,
    description: `evnx blog posts tagged #${tag}.`,
    alternates: { canonical: canonicalUrl(`/blog/tag/${tag}`) },
  }
}

export default async function BlogTagPage({ params }: Props) {
  const { tag } = await params
  return <BlogIndex activeTag={tag} />
}
