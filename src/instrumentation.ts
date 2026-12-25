import type { Instrumentation } from "next";
import { alertOwner } from "@/server/alert";

/** Next.js calls this for every error no page or route handled itself. */
export const onRequestError: Instrumentation.onRequestError = (error, _request, context) => alertOwner(context.routePath, error);
