import type { MetadataRoute } from "next";
import { SITE } from "@/components/site/links";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/about", "/pricing", "/try", "/privacy", "/terms"].map((path) => ({ url: SITE + path }));
}
