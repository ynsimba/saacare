import { api } from "@/server/api";

export const dynamic = "force-dynamic";

async function handle(request, { params }) {
  const { path = [] } = await params;
  return api.handle(request, `/${path.join("/")}`);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
