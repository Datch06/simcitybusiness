// A web page or a drawing made by the team, shut in before it is shown.
// The empty sandbox of the frame stops scripts and forms. It does not stop what a browser does ahead of time:
// opening a connection for a <link>, a frame or an address somebody clicks. So these are taken out of the text.

// First in the page, where nothing written after it can loosen it. No address at all, not even the one of the game.
const POLICY = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'
  + '<meta http-equiv="x-dns-prefetch-control" content="off">';

// An animation can give a link an address once the page is shown: it goes too.
// In HTML a tag always begins with "<" and its name, without a space or a code in between: none can hide from this.
const EMPTY = /<(link|embed|frame)(?![\w-])/gi;
const OPEN = /<(\/?)(iframe|frameset|object|applet|portal|fencedframe|animate|set)(?![\w-])/gi;
// An address inside the page (#prices) and a picture written in the page itself stay as they are.
const ADDRESS = /\bhref\s*=\s*["']?\s*(#|data:image\/)?/gi;

// A page of the team, with its words held together. Tags, styles and listings are left as they are written.
export function heldWords(source, held) {
  let kept = null;
  return source.split(/(<[^<>]*>)/).map((part, i) => {
    if (i % 2) {
      const tag = /^<(\/?)(style|script|pre|code|textarea)(?![\w-])/i.exec(part);
      if (tag && !tag[1]) kept ??= tag[2].toLowerCase();
      else if (tag && tag[2].toLowerCase() === kept) kept = null;
      return part;
    }
    return kept ? part : held(part);
  }).join('');
}

export const enclosedPage = (source) => POLICY + source
  .replace(EMPTY, '<meta data-was="$1"')
  .replace(OPEN, '<$1x-$2')
  .replace(ADDRESS, (found, kept) => (kept ? found : `${found}#`));

// A drawing is shown as a picture: no script, no link, nothing fetched. In a frame of its own, a drawing that
// takes for ever to draw does not hold the page.
export function enclosedDrawing(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `${POLICY}<style>body{margin:0}img{display:block;margin:auto;max-width:100%;height:auto}</style><img alt="" src="data:image/svg+xml;base64,${btoa(text)}">`;
}
