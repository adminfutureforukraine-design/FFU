import sanitize from "sanitize-html";

/** Z editoru pustí jen formátování textu. Volá se při uložení i při zobrazení. */
export const cleanHtml = (html: string) =>
  sanitize(html, {
    allowedTags: ["p", "br", "strong", "em", "h3", "h4", "ul", "ol", "li", "blockquote", "a"],
    allowedAttributes: { a: ["href", "rel"] },
    allowedSchemes: ["https", "http", "mailto"],
    transformTags: { a: sanitize.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
