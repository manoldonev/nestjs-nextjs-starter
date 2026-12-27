import type { MetadataRoute } from 'next';

// Served as /robots.txt. It asks crawlers; it does not stop one that ignores
// it. DEPLOY.md ("Before you tell anyone the address") has the rule that does.
//
// Exclude every address that shows the same page again. A list that can be
// sorted or filtered with a query string (?sort=name&page=2) is endless for a
// crawler, and each address can cost a render and a database query. Example:
//
//   disallow: ['/notes?*sort=', '/notes?*filter='],
//
// Keep addresses that show content of their own, such as ?page=2 of a list.
// Do not list a private page here: the file is public. Put a login before it.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' } };
}
