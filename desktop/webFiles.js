const fs = require('fs');
const path = require('path');

/** The exported file for a URL. Screens have no file of their own, so they get the page. */
function findWebFile(root, url) {
  const file = path.join(root, decodeURIComponent(new URL(url).pathname));
  const isInside = file.startsWith(root + path.sep);
  return isInside && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
    ? file
    : path.join(root, 'index.html');
}

module.exports = { findWebFile };
