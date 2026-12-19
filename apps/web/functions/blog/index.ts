/**
 * /blog: 301 the old `?tag=` URLs to their prebuilt tag pages, otherwise serve
 * the static /blog page untouched.
 *
 * `/blog?tag=rust` was one dynamic page; it is now `/blog/tag/rust`, a file.
 * A static file cannot see the query string, so without this every old tag
 * link (in search results, posts, anywhere someone pasted one) would quietly
 * show the unfiltered index.
 *
 * ⓘ Runs only for exactly `/blog`. Posts and tag pages never invoke it.
 */
const TAG = /^[a-z0-9][a-z0-9-]*$/;

export const onRequestGet: PagesFunction = async ({ request, next }) => {
  const url = new URL(request.url);
  const tag = url.searchParams.get("tag");

  // Tags are lowercase slugs. Anything else gets the plain index, never a
  // redirect to a URL built from arbitrary input.
  if (tag && TAG.test(tag)) {
    return Response.redirect(`${url.origin}/blog/tag/${tag}`, 301);
  }
  return next();
};
