import type { MetadataRoute } from "next";
import { SITE } from "@/components/site/links";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: ["/app", "/api"] }, sitemap: `${SITE}/sitemap.xml` };
}
