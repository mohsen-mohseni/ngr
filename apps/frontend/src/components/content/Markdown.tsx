import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/cn';

/**
 * Renders trusted-but-untrusted Markdown safely: raw HTML is not enabled
 * (no rehype-raw), and links open external sites in a new tab without referrer.
 */
export function Markdown({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn('prose prose-slate max-w-none prose-headings:text-navy-900 prose-a:text-navy-700', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const external = href?.startsWith('http');
            return (
              <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
                {children}
              </a>
            );
          },
          img: ({ src, alt }) =>
            // eslint-disable-next-line @next/next/no-img-element
            typeof src === 'string' ? <img src={src} alt={alt ?? ''} loading="lazy" className="rounded-lg" /> : null,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
