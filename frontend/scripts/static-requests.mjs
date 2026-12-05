export function watchRuntimeServices(context) {
  const unexpected = [];
  context.on('request', request => {
    const { hostname, pathname } = new URL(request.url());
    if (/(^|\/)api(?:\/|$)/.test(pathname) ||
      /(^|\.)(tianditu\.gov\.cn|openstreetmap\.org)$/.test(hostname)) {
      unexpected.push(request.url());
    }
  });
  return unexpected;
}
