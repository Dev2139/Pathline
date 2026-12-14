import { useEffect } from 'react';

interface SeoMetaOptions {
  title?: string;
  description?: string;
  canonicalPath?: string;
  indexable?: boolean;
  structuredData?: Record<string, unknown>;
}

export function useSeoMeta(options: SeoMetaOptions) {
  useEffect(() => {
    if (typeof document === 'undefined' || !options.title) return;

    const prevTitle = document.title;
    document.title = options.title;

    let descTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descTag) {
      descTag = document.createElement('meta');
      descTag.name = 'description';
      document.head.appendChild(descTag);
    }
    if (options.description) descTag.content = options.description;

    let robotsTag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (options.indexable === false) {
      if (!robotsTag) {
        robotsTag = document.createElement('meta');
        robotsTag.name = 'robots';
        document.head.appendChild(robotsTag);
      }
      robotsTag.content = 'noindex, nofollow';
    } else if (robotsTag) {
      robotsTag.content = 'index, follow';
    }

    let ldScript = document.querySelector<HTMLScriptElement>('script[data-pathline-seo="true"]');
    if (options.structuredData) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.type = 'application/ld+json';
        ldScript.dataset.pathlineSeo = 'true';
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify(options.structuredData);
    }

    return () => {
      document.title = prevTitle;
      if (ldScript && ldScript.parentNode) {
        ldScript.parentNode.removeChild(ldScript);
      }
    };
  }, [options.title, options.description, options.canonicalPath, options.indexable, options.structuredData]);
}
