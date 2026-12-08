import "server-only";
import path from "node:path";

/** Where uploaded images are stored. shortcut: local disk; move to object storage (S3/R2) before running more than one server. */
export const uploadDir = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? "./uploads");
export const uploadPath = (id: string) => path.join(uploadDir(), `${id}.webp`);
