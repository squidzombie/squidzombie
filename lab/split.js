/* Cuts text into pieces that can move on their own.
   splitText(el, "letters" | "words") returns the pieces, in reading order.
   Letters keep the whole phrase as the element's label for screen readers. */
window.splitText = function (el, by) {
  "use strict";
  var out = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [], t;
  while ((t = walker.nextNode())) if (t.nodeValue.trim()) texts.push(t);
  if (by === "letters") { el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim()); el.setAttribute("role", "heading"); el.setAttribute("aria-level", el.tagName.slice(1)); }
  texts.forEach(function (text) {
    var frag = document.createDocumentFragment();
    text.nodeValue.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
      var word = document.createElement("span");
      word.className = "alt-word";
      if (by === "letters") {
        word.setAttribute("aria-hidden", "true");
        Array.from(part).forEach(function (c) {
          var ch = document.createElement("span");
          ch.className = "alt-ch"; ch.textContent = c;
          word.appendChild(ch); out.push(ch);
        });
      } else { word.textContent = part; out.push(word); }
      frag.appendChild(word);
    });
    text.parentNode.replaceChild(frag, text);
  });
  return out;
};
