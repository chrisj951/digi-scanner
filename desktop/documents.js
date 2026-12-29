const fs = require('fs');
const path = require('path');

const RENAME_ATTEMPTS = 10;
const RENAME_DELAY_MS = 50;

/** The app's files in one folder. The page can only name JSON files directly in it. */
function openDocuments(folder) {
  function pathOf(name) {
    if (!/^[a-z-]+(\.new)?\.json$/.test(name)) throw new Error(`Not a document: ${name}`);
    return path.join(folder, name);
  }
  return {
    exists: (name) => fs.existsSync(pathOf(name)),
    read: (name) => fs.readFileSync(pathOf(name), 'utf8'),
    /** Returns once the content is on the disk, so that a power cut can't lose it later. */
    write(name, content) {
      const target = pathOf(name);
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(target, content, { flush: true });
    },
    /** Puts a file in the place of another in one step, so there is always a complete one. */
    replace(name, replacedName) {
      const from = pathOf(name);
      const to = pathOf(replacedName);
      for (let attempt = 1; ; attempt++) {
        try {
          return fs.renameSync(from, to);
        } catch (error) {
          // Virus scanners and backups can hold a file for a moment.
          const isBusy = ['EPERM', 'EACCES', 'EBUSY'].includes(error.code);
          if (!isBusy || attempt === RENAME_ATTEMPTS) throw error;
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RENAME_DELAY_MS);
        }
      }
    },
  };
}

module.exports = { openDocuments };
