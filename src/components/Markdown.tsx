import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Texte mis en forme écrit par les admins (titres, gras, listes, liens, tableaux).
 * Le HTML brut est ignoré : aucun script ne peut être glissé dans une page.
 */
export function Markdown({
  texte,
  className = "",
}: {
  texte: string;
  className?: string;
}) {
  return (
    <div className={`contenu-vitrine ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const externe = !!href && /^https?:\/\//.test(href);
            return (
              <a
                href={href}
                {...(externe ? { target: "_blank", rel: "noreferrer" } : {})}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {texte}
      </ReactMarkdown>
    </div>
  );
}
