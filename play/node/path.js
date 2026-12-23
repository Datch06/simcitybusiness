// node:path, for the slashes of the disk in fs.js.
function tidy(value) {
  const out = [];
  for (const part of value.split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return `/${out.join('/')}`;
}

const resolve = (...parts) => tidy(parts.reduce((base, part) => (part.startsWith('/') ? part : `${base}/${part}`), '/'));
const join = (...parts) => tidy(parts.join('/'));
const basename = (value) => value.replace(/\/+$/, '').split('/').pop();
const dirname = (value) => tidy(`${value}/..`);
const extname = (value) => /[^/.][^/]*(\.[^./]*)$/.exec(value)?.[1] ?? '';

export default { sep: '/', resolve, join, basename, dirname, extname };
