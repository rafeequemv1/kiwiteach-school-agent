import { PAGE_ANSWERS } from '../../seo/pageFaqs';
import { FaqSection } from './products/ProductPageSections';

/**
 * The visible FAQ of a key public page (seo/pageFaqs.ts). The same questions
 * are in the page's pre-rendered HTML and its FAQPage structured data.
 */
export function PageFaqSection({ path }: { path: string }) {
  const answers = PAGE_ANSWERS[path];
  if (!answers) return null;
  const id = `faq${path.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}`;
  return (
    <div className="px-4 py-16 md:px-6 md:py-20">
      <FaqSection faqs={answers.faqs} id={id} title={answers.faqTitle} />
    </div>
  );
}
