import {
  spreadStyles,
  clickBlockerScript,
  cursorOverrideStyle,
} from "./styles";

const SCRIPT_NONCE = crypto.getRandomValues(new Uint32Array(4)).join("");

const BOOK_POLICY = [
  "default-src 'none'",
  `script-src 'nonce-${SCRIPT_NONCE}'`,
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data: blob:",
  "media-src data: blob:",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

const disableMeta = (html: string) => html.replace(/<(?=meta\b)/gi, "<x-");

export interface SpreadOptions {
  content: string;
  currentPage: number;
  totalPages: number;
  onPrevious: string;
  onNext: string;
  hasNext: boolean;
  hasPrevious: boolean;
  scrollTop?: number;
  onScroll?: string;
}

export function generateSpreadHTML(options: SpreadOptions): string {
  const {
    content,
    currentPage,
    totalPages,
    onPrevious,
    onNext,
    hasNext,
    hasPrevious,
    onScroll = "",
  } = options;

  const scrollTop = Number(options.scrollTop) || 0;

  const percent = Math.round((currentPage / totalPages) * 100);
  const pageLabel = `${currentPage} / ${totalPages} (${percent}%)`;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${BOOK_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
${spreadStyles}
</style>
<script nonce="${SCRIPT_NONCE}">
${clickBlockerScript}
</script>
<script nonce="${SCRIPT_NONCE}">
document.addEventListener('DOMContentLoaded', function() {
  // Restore scroll position
  var scrollEl = document.getElementById('spread-scroll');
  if (scrollEl && ${scrollTop} > 0) {
    scrollEl.scrollTop = ${scrollTop};
  }

  // Save scroll position on scroll
  var scrollTimer = null;
  scrollEl.addEventListener('scroll', function() {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function() {
      if (${onScroll}) {
        ${onScroll}(scrollEl.scrollTop);
      }
    }, 300);
  });

  var buttons = Array.from(document.querySelectorAll('.nav-btn')).slice(-2);
  if (buttons.length < 2) return;
  buttons[0].onclick = function() { ${onPrevious} };
  buttons[1].onclick = function() { ${onNext} };
});
</script>
</head>
<body>
<div id="spread-scroll">
  <div id="spread-container">
    <div class="page-panel">${disableMeta(content)}</div>
  </div>
</div>
<footer id="reader-footer">
  <button class="nav-btn" id="btn-prev" ${
    !hasPrevious ? "disabled" : ""
  }>&#8249;</button>
  <div id="nav-info-wrap">
    <span id="nav-label">${pageLabel}</span>
    <div id="nav-progress">
      <div id="nav-progress-fill" style="width:${percent}%"></div>
    </div>
  </div>
  <button class="nav-btn" id="btn-next" ${
    !hasNext ? "disabled" : ""
  }>&#8250;</button>
</footer>
<style>
${cursorOverrideStyle}
</style>
</body>
</html>`;
}
