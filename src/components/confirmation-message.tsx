import { fillIn, type Placeholders } from "@/lib/site";
import type { SiteContent } from "@/lib/site-schema";

type Confirmation = SiteContent["confirmation"];
type Block = Confirmation["blocks"][number];

/**
 * Pasted code must not reach this site's cookies or the patient's secret address. A plain
 * <iframe> code is shown straight from its own site. Anything else runs in a frame without an
 * origin, where scripts work but can't touch this page.
 */
function Embed({ block }: { block: Block }) {
  const source = /<script/i.test(block.embed)
    ? null
    : block.embed.match(/<iframe\b[^>]*?\ssrc\s*=\s*["'](https:\/\/[^"']+)["']/i);
  const shared = { title: block.alt || "Embedded content", height: block.height, loading: "lazy" } as const;
  if (source)
    return (
      <iframe
        {...shared}
        src={source[1].replaceAll("&amp;", "&")}
        sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
        referrerPolicy="origin"
        allowFullScreen
      />
    );
  return (
    <iframe
      {...shared}
      srcDoc={`<!doctype html><base href="/" target="_blank"><style>body{margin:0;font:16px/1.5 sans-serif}</style>${block.embed}`}
      sandbox="allow-scripts allow-popups allow-forms"
      referrerPolicy="no-referrer"
    />
  );
}

type Props = { confirmation: Confirmation; values: Placeholders; imageBase: string };

/** The clinic's own message after booking. Also drawn as the preview in the admin. */
export function ConfirmationMessage({ confirmation, values, imageBase }: Props) {
  if (confirmation.blocks.length === 0) return null;
  return (
    <div className={`message ${confirmation.background} ${confirmation.align}`}>
      {confirmation.blocks.map((block) => {
        switch (block.kind) {
          case "text":
            return <p key={block.id}>{fillIn(block.text, values)}</p>;
          case "button":
            return (
              <a key={block.id} href={block.url} className="button" target="_blank" rel="noreferrer">
                {fillIn(block.text, values)}
              </a>
            );
          case "image":
            return block.image && <img key={block.id} src={imageBase + block.image} alt={block.alt} />;
          case "embed":
            return block.embed && <Embed key={block.id} block={block} />;
        }
      })}
    </div>
  );
}
