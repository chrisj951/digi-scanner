const IMAGE = /\.(?:png|webp|jpeg)$/;

/**
 * Answers a request of the page to a server with cards. Images that were loaded before come from
 * the cache, however old they are, so that they are there without a connection. Otherwise, those
 * from GitHub would have to be checked every five minutes.
 *
 * `load` is Electron's `net.fetch`. It gets a URL instead of the request, as it refuses requests for
 * images that are drawn on a canvas.
 */
async function answerFromCardServer({ method, url }, origin, load) {
  const loadWith = (cache) => load(url, { method, cache, bypassCustomProtocolHandlers: true });
  const isImage = method === 'GET' && IMAGE.test(new URL(url).pathname);
  let answer = await loadWith(isImage ? 'force-cache' : 'default');
  // That an image was missing is in the cache as well, but it may have been added since.
  if (isImage && !answer.ok) answer = await loadWith('no-cache');

  // Phones may read any server, but pages only those that allow it, which some of these do not.
  const headers = new Headers(answer.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  return new Response(answer.body, { status: answer.status, headers });
}

module.exports = { answerFromCardServer };
