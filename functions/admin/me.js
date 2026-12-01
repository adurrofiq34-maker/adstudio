export function onRequestGet(context) {
  return Response.json({ email: context.data.adminEmail }, {
    headers: { 'Cache-Control': 'no-store' }
  });
}
