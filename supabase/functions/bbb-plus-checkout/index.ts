import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  return new Response(JSON.stringify({ error: "Bobby's Big Board is free. Paid checkout is closed.", code: "checkout_retired" }), { status: 410, headers });
});
