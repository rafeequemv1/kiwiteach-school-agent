import { motion } from 'motion/react';
import { containerVariants, type PushMarketingRoute } from './landingPageShared';
import { pathForMarketingTab } from './marketingRoutes';

/** Privacy policy page. */
export const renderPrivacy = ({
  pushMarketingRoute,
}: {
  pushMarketingRoute: PushMarketingRoute;
}) => (
  <motion.div
    key="privacy"
    initial="hidden"
    animate="visible"
    exit={{ opacity: 0, y: -20 }}
    variants={containerVariants}
    className="w-full"
  >
    <section className="border-b border-border bg-background px-4 pb-20 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-3xl space-y-10">
        <a
          href={pathForMarketingTab('home')}
          onClick={(e) => {
            e.preventDefault();
            pushMarketingRoute('home');
          }}
          className="inline-flex text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to home
        </a>
        <header>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Privacy policy
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Last updated: December 2026. This summary explains how KiwiTeach Learning
            (&ldquo;we&rdquo;, &ldquo;us&rdquo;) handles information when you use our websites and
            teaching tools. It is not legal advice; have qualified counsel review before you rely on
            it in contracts or compliance filings.
          </p>
        </header>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Who we are</h2>
            <p className="mt-3">
              KiwiTeach provides software for educators and institutions—test creation, online
              exams, lesson workflows, and related features. Our services are used by teachers,
              students, and administrators in schools and coaching centres, including in India.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Information we collect
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-foreground">Account data:</strong> name, email, role, and
                institute or class associations you provide when you sign up or are invited.
              </li>
              <li>
                <strong className="text-foreground">Content you create:</strong> tests, questions,
                assignments, files you upload, and messages or metadata needed to run the product.
              </li>
              <li>
                <strong className="text-foreground">AI chats:</strong> the questions you ask our AI
                assistant and its answers are saved to your account. Authorised KiwiTeach staff may
                read them to give support, keep the service safe and improve it. A chat you delete
                is removed from your account and from our staff&apos;s view.
              </li>
              <li>
                <strong className="text-foreground">Tests you take:</strong> which tests you open
                and submit, your score and the time you took.
              </li>
              <li>
                <strong className="text-foreground">What you tell us when you join:</strong> whether
                you are a student or a teacher, the exams and year you are preparing for, or the
                classes and subjects you teach.
              </li>
              <li>
                <strong className="text-foreground">Usage and technical data:</strong>{' '}
                device/browser type, approximate location from IP, log data, cookies or similar
                technologies used for security, preferences, and product improvement.
              </li>
            </ul>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              How we use information
            </h2>
            <p className="mt-3">
              We use data to provide and secure the service, authenticate users, personalise your
              workspace, analyse reliability and performance, communicate about your account, comply
              with law, and improve features. We do not sell your personal information.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Sharing</h2>
            <p className="mt-3">
              We share data with subprocessors that host infrastructure, email, analytics, or
              payments—only as needed to operate KiwiTeach and under appropriate agreements. We may
              disclose information if required by law or to protect rights and safety.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Retention &amp; security
            </h2>
            <p className="mt-3">
              We keep information for as long as your account is active and as needed for backups,
              disputes, and legal obligations. We use industry-standard safeguards, but no method of
              transmission over the Internet is perfectly secure.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Your choices</h2>
            <p className="mt-3">
              You may access, correct, or delete certain account information in the product or by
              contacting us. You can opt out of non-essential communications. Where applicable law
              grants additional rights (including in India), we will honour requests in line with
              those rules.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Children</h2>
            <p className="mt-3">
              Our services may be used in educational settings. Schools and institutions are
              responsible for obtaining any required consent for student use. If you believe we have
              collected a child&apos;s data improperly, contact us so we can address it.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Contact</h2>
            <p className="mt-3">
              Questions about this policy: use the contact options listed on the KiwiTeach website
              or your administrator&apos;s support channel.
            </p>
          </section>
          <p className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            <strong className="text-foreground">Note:</strong> Replace contact details, entity name,
            and jurisdiction with counsel-approved wording before publication.
          </p>
        </div>
      </div>
    </section>
  </motion.div>
);

/** Terms of service page. */
export const renderTerms = ({ pushMarketingRoute }: { pushMarketingRoute: PushMarketingRoute }) => (
  <motion.div
    key="terms"
    initial="hidden"
    animate="visible"
    exit={{ opacity: 0, y: -20 }}
    variants={containerVariants}
    className="w-full"
  >
    <section className="border-b border-border bg-background px-4 pb-20 pt-28 md:px-6 md:pt-24">
      <div className="mx-auto max-w-3xl space-y-10">
        <a
          href={pathForMarketingTab('home')}
          onClick={(e) => {
            e.preventDefault();
            pushMarketingRoute('home');
          }}
          className="inline-flex text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to home
        </a>
        <header>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Terms of service
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Last updated: April 2026. These terms govern use of KiwiTeach websites and software.
            They are a practical outline for early users—have qualified counsel adapt them for your
            entity, products, and regions before you treat them as binding legal text.
          </p>
        </header>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Agreement</h2>
            <p className="mt-3">
              By accessing or using KiwiTeach, you agree to these terms. If you use the service on
              behalf of an organisation, you confirm you have authority to bind that organisation.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">The service</h2>
            <p className="mt-3">
              We provide online tools for teaching and assessment. Features may change; we may add,
              modify, or retire functionality with reasonable notice where practical. We aim for
              high availability but do not guarantee uninterrupted access.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Accounts &amp; eligibility
            </h2>
            <p className="mt-3">
              You must provide accurate registration information and keep credentials secure. You
              are responsible for activity under your account. We may suspend or terminate accounts
              that violate these terms or pose risk to the platform or other users.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Acceptable use</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                No unlawful, harmful, or deceptive activity; no attempt to disrupt, scrape, or
                overload systems.
              </li>
              <li>No uploading malware or content you do not have rights to use.</li>
              <li>
                Respect intellectual property and privacy of students, staff, and third parties.
              </li>
            </ul>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Content &amp; intellectual property
            </h2>
            <p className="mt-3">
              You retain rights to content you create. You grant us a limited licence to host,
              process, and display that content to operate the service. KiwiTeach name, branding,
              and software are protected; do not copy or reverse engineer except as allowed by law.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Subscriptions &amp; fees
            </h2>
            <p className="mt-3">
              Paid plans, taxes, and billing cycles are described at checkout or in your order.
              Failure to pay may result in restricted access. Refunds follow the policy shown at
              purchase unless law requires otherwise.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Disclaimers</h2>
            <p className="mt-3">
              The service is provided &ldquo;as is&rdquo; to the extent permitted by law. We
              disclaim implied warranties where allowed. Educational outcomes depend on many factors
              beyond software; we are not responsible for exam results or institutional decisions.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Limitation of liability
            </h2>
            <p className="mt-3">
              To the maximum extent permitted by law, our total liability for claims arising from
              these terms or the service is limited to the greater of amounts you paid us in the
              twelve months before the claim or a modest fixed sum. We are not liable for indirect
              or consequential damages.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Termination</h2>
            <p className="mt-3">
              You may stop using KiwiTeach at any time. We may suspend or end access for breach,
              risk, or business reasons with notice where reasonable. Provisions that should survive
              (e.g. liability limits) continue after termination.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Changes</h2>
            <p className="mt-3">
              We may update these terms. We will post the new date and, for material changes,
              provide notice through the product or email. Continued use after changes means you
              accept the updated terms.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Governing law &amp; disputes
            </h2>
            <p className="mt-3">
              Specify your chosen courts and law with counsel—for example, courts in India or
              another jurisdiction where your company is organised. Until then, this section is
              intentionally generic.
            </p>
          </section>
          <section>
            <h2 className="font-heading text-lg font-semibold text-foreground">Contact</h2>
            <p className="mt-3">
              For legal or contractual notices, use the official contact published on kiwiteach.com.
            </p>
          </section>
          <p className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            <strong className="text-foreground">Note:</strong> Insert governing law, dispute
            resolution, company legal name, and registered address after legal review.
          </p>
        </div>
      </div>
    </section>
  </motion.div>
);
