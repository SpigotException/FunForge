import { getAuth, isConfigured } from "~/variants/live/auth";

const handler = (request: Request) =>
  isConfigured()
    ? getAuth().handler(request)
    : new Response(null, { status: 503 });

export { handler as GET, handler as POST };
