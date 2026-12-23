'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';

const TOC_ITEMS = [
  { id: 'entity-details', label: 'Entity Details' },
  { id: 'important-notice', label: 'Important Notice' },
  { id: 'acceptance-terms', label: '1. Acceptance of These Terms' },
  { id: 'company-role', label: '2. Company Role and Scope of Publishing Services' },
  { id: 'contributor-registration', label: '3. Contributor Registration and Post-Submission Confirmation' },
  { id: 'contributor-responsibility', label: '4. Contributor Responsibility for Submitted Content' },
  { id: 'accuracy-standards', label: '5. Accuracy, Sources, and Editorial Standards' },
  { id: 'copyright-license', label: '6. Copyright, Ownership, and License to Publish' },
  { id: 'editing-removal', label: '7. Editing, Headlines, Attribution, and Removal' },
  { id: 'prohibited-conduct', label: '8. Prohibited Conduct' },
  { id: 'conflicts-sponsored', label: '9. Conflicts of Interest, Sponsorship, and Advertorial Content' },
  { id: 'no-professional-advice', label: '10. No Professional Advice; Informational Purpose' },
  { id: 'third-party-websites', label: '11. Third-Party Websites and Services' },
  { id: 'privacy-cookies', label: '12. Privacy and Cookies' },
  { id: 'account-security', label: '13. Account Security and Termination' },
  { id: 'disclaimers-availability', label: '14. Disclaimers and Availability' },
  { id: 'limitation-liability', label: '15. Limitation of Liability' },
  { id: 'contributor-indemnification', label: '16. Contributor Indemnification' },
  { id: 'complaints-notices', label: '17. Complaints, Corrections, and Legal Notices' },
  { id: 'changes-terms', label: '18. Changes to These Terms' },
  { id: 'governing-law', label: '19. Governing Law and Disputes' },
  { id: 'general-provisions', label: '20. General Provisions' },
  { id: 'contact-information', label: '21. Contact Information' },
  { id: 'contributor-acknowledgment', label: '22. Contributor Acknowledgment Before Registration' },
];

export default function TermsOfUsePage() {
  const [activeId, setActiveId] = useState('entity-details');

  useEffect(() => {
    const handleScroll = () => {
      const offset = 150;
      let currentId = TOC_ITEMS[0].id;
      for (const item of TOC_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= offset) {
          currentId = item.id;
        }
      }
      setActiveId(currentId);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-sans antialiased">
      <Header />

      {/* Top Legal Document Banner */}
      <section className="w-full bg-slate-50/80 border-b border-slate-200 py-10 sm:py-12 px-4 text-center">
        <div className="max-w-3xl mx-auto space-y-2.5">
          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-[#c61830] m-0">
            LEGAL DOCUMENT • TERMS OF USE
          </p>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-[42px] text-[#020618] tracking-tight m-0">
            TERMS AND CONDITIONS
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 m-0">
            Website Use, Contributor Publishing, and Platform Terms
          </p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1 m-0">
            LAST UPDATED: DECEMBER 2026
          </p>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <main className="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Sticky Navigation Box */}
          <aside className="lg:col-span-3 lg:sticky lg:top-[136px] lg:self-start">
            <div className="border border-slate-200 rounded-md bg-slate-50/40 p-3.5 shadow-2xs max-h-[75vh] overflow-y-auto no-scrollbar">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 pb-2.5 mb-2.5 border-b border-slate-200 m-0">
                TABLE OF CONTENTS
              </h2>
              <nav aria-label="Terms of Use Sections">
                <ul className="space-y-1 text-[11.5px] leading-snug m-0 p-0 list-none">
                  {TOC_ITEMS.map((item) => {
                    const isActive = activeId === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          onClick={() => setActiveId(item.id)}
                          className={`block py-1.5 px-2.5 rounded-r border-l-2 transition-colors no-underline ${
                            isActive
                              ? 'border-[#c61830] bg-red-50/70 text-[#c61830] font-semibold'
                              : 'border-transparent text-slate-600 hover:text-[#c61830] hover:bg-slate-50'
                          }`}
                        >
                          {item.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
          </aside>

          {/* Right Terms Sections */}
          <div className="lg:col-span-9 space-y-8 text-[13.5px] leading-relaxed text-slate-700">
            {/* Entity Details Table */}
            <section id="entity-details" className="scroll-mt-24">
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <th className="w-40 sm:w-48 bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Legal entity
                      </th>
                      <td className="px-4 py-2.5 text-slate-900 font-medium">
                        United States Today Media Group
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Website
                      </th>
                      <td className="px-4 py-2.5">
                        <a
                          href="https://entrepreneur-clone-topaz.vercel.app"
                          className="text-[#c61830] hover:underline"
                        >
                          https://entrepreneur-clone-topaz.vercel.app
                        </a>
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Business address
                      </th>
                      <td className="px-4 py-2.5 text-slate-800">
                        1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Contact &amp; notices
                      </th>
                      <td className="px-4 py-2.5 text-slate-800">
                        See Section 21 (Contact Information) below
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Important Notice Callout */}
            <section
              id="important-notice"
              className="scroll-mt-24 bg-amber-50/90 border-l-4 border-amber-500 p-4 rounded-r-md"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 mb-1 m-0">
                IMPORTANT NOTICE
              </p>
              <p className="text-xs sm:text-[13px] text-amber-950/90 leading-relaxed m-0">
                THESE TERMS AND CONDITIONS GOVERN YOUR ACCESS TO AND USE OF UNITED STATES TODAY, INCLUDING ALL ARTICLES, NEWSLETTERS, READER ACCOUNTS, AND CONTRIBUTOR PUBLISHING SERVICES. BY ACCESSING THIS WEBSITE OR SUBMITTING CONTENT FOR PUBLICATION, YOU AGREE TO BE BOUND BY THESE TERMS.
              </p>
            </section>

            {/* Section 1 */}
            <section id="acceptance-terms" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                1. Acceptance of These Terms
              </h2>
              <p>
                These Terms and Conditions (&quot;Terms&quot;) constitute a legally binding agreement between you (&quot;User,&quot; &quot;Reader,&quot; or &quot;Contributor&quot;) and United States Today Media Group (&quot;United States Today,&quot; &quot;Company,&quot; &quot;we,&quot; or &quot;us&quot;) governing your use of our website, newsletters, dashboards, and related publishing services.
              </p>
              <p>
                If you do not agree to these Terms, you must immediately discontinue using the website and refrain from registering an account or submitting content.
              </p>
            </section>

            {/* Section 2 */}
            <section id="company-role" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                2. Company Role and Scope of Publishing Services
              </h2>
              <p>
                United States Today operates an online news and editorial publishing platform providing news coverage, analysis, opinion pieces, newsletters, and multimedia content. We act as a digital publisher and platform operator, reviewing and curating editorial submissions from staff writers and approved contributors.
              </p>
              <p>
                We reserve the right to modify, suspend, or discontinue any feature, category, or publishing service at any time without prior notice.
              </p>
            </section>

            {/* Section 3 */}
            <section id="contributor-registration" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                3. Contributor Registration and Post-Submission Confirmation
              </h2>
              <p>
                Contributors and writers must provide accurate, truthful, and complete registration information. Contributor accounts are subject to editorial review, weekly submission quotas where applicable, and ongoing compliance with our publishing guidelines.
              </p>
              <p>
                Submitting an article for review does not guarantee publication. All submitted articles undergo editorial inspection and remain pending until approved or published by authorized editors or administrators.
              </p>
            </section>

            {/* Section 4 */}
            <section id="contributor-responsibility" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                4. Contributor Responsibility for Submitted Content
              </h2>
              <p>
                By submitting any article, headline, image, caption, or multimedia asset, the Contributor represents and warrants that the work is original, does not infringe any copyright, trademark, privacy, or publicity rights of any third party, and contains no defamatory, fraudulent, or unlawful material.
              </p>
              <p>
                The Contributor retains sole legal responsibility for the accuracy of facts, quotes, and third-party permissions associated with their submissions.
              </p>
            </section>

            {/* Section 5 */}
            <section id="accuracy-standards" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                5. Accuracy, Sources, and Editorial Standards
              </h2>
              <p>
                Contributors must verify factual claims against credible primary or reputable secondary sources, properly attribute quotations and data, and avoid plagiarism, fabrication, or AI-generated misinformation.
              </p>
            </section>

            {/* Section 6 */}
            <section id="copyright-license" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                6. Copyright, Ownership, and License to Publish
              </h2>
              <p>
                All site design, branding, logos, layout, and original editorial compilations on United States Today are protected by copyright and intellectual property laws. By submitting content for publication, Contributors grant United States Today a worldwide, non-exclusive, royalty-free license to publish, reproduce, edit, distribute, archive, and promote the content across our website, newsletters, and social channels.
              </p>
            </section>

            {/* Section 7 */}
            <section id="editing-removal" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                7. Editing, Headlines, Attribution, and Removal
              </h2>
              <p>
                United States Today reserves full editorial discretion to edit headlines, subheadings, formatting, excerpts, and body copy for clarity, length, style, and legal compliance, and to remove or unpublish any article or comment at any time without liability.
              </p>
            </section>

            {/* Section 8 */}
            <section id="prohibited-conduct" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                8. Prohibited Conduct
              </h2>
              <p>Users and Contributors agree not to:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Submit plagiarized, defamatory, harassing, or unlawful content.</li>
                <li>Attempt unauthorized access to admin panels, user accounts, or backend APIs.</li>
                <li>Upload malicious scripts, executables, or deceptive redirects.</li>
                <li>Scrape, spam, or overload website endpoints with automated traffic.</li>
                <li>Impersonate another journalist, public figure, or United States Today staff member.</li>
              </ul>
            </section>

            {/* Section 9 */}
            <section id="conflicts-sponsored" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                9. Conflicts of Interest, Sponsorship, and Advertorial Content
              </h2>
              <p>
                Contributors must disclose any financial, personal, or professional conflict of interest related to subjects covered in their articles. Sponsored content and advertisements are clearly labeled as such and remain distinct from independent editorial reporting.
              </p>
            </section>

            {/* Section 10 */}
            <section id="no-professional-advice" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                10. No Professional Advice; Informational Purpose
              </h2>
              <p>
                Content published on United States Today is provided strictly for general informational and journalistic purposes and does not constitute financial, investment, legal, tax, or medical advice. Readers should consult qualified professionals before making decisions based on news or analysis.
              </p>
            </section>

            {/* Section 11 */}
            <section id="third-party-websites" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                11. Third-Party Websites and Services
              </h2>
              <p>
                Our website may contain links to third-party websites, advertisements, or embedded media. We are not responsible for the content, accuracy, or privacy practices of external sites.
              </p>
            </section>

            {/* Section 12 */}
            <section id="privacy-cookies" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                12. Privacy and Cookies
              </h2>
              <p>
                Your use of United States Today is also governed by our{' '}
                <a href="/privacy" className="text-[#c61830] hover:underline font-medium">
                  Privacy Policy
                </a>
                , which explains how we collect, use, and protect your personal information and session cookies.
              </p>
            </section>

            {/* Section 13 */}
            <section id="account-security" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                13. Account Security and Termination
              </h2>
              <p>
                You are responsible for maintaining the confidentiality of your account credentials. We reserve the right to suspend, block, or terminate any account that violates these Terms, fails mandatory contributor requirements, or poses a security risk.
              </p>
            </section>

            {/* Section 14 */}
            <section id="disclaimers-availability" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                14. Disclaimers and Availability
              </h2>
              <p>
                THE WEBSITE AND ALL CONTENT ARE PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.
              </p>
            </section>

            {/* Section 15 */}
            <section id="limitation-liability" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                15. Limitation of Liability
              </h2>
              <p>
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, UNITED STATES TODAY SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING OUT OF OR RELATED TO YOUR USE OF THE WEBSITE OR RELIANCE ON ANY PUBLISHED CONTENT.
              </p>
            </section>

            {/* Section 16 */}
            <section id="contributor-indemnification" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                16. Contributor Indemnification
              </h2>
              <p>
                Contributors agree to indemnify and hold harmless United States Today, its editors, officers, and affiliates from any claims, damages, liabilities, or legal expenses arising out of content they submit or breach of these Terms.
              </p>
            </section>

            {/* Section 17 */}
            <section id="complaints-notices" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                17. Complaints, Corrections, and Legal Notices
              </h2>
              <p>
                If you believe any published content is inaccurate or infringes your rights, please submit a written notice with supporting details to{' '}
                <a href="mailto:news@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                  news@unitedstatestoday.com
                </a>
                .
              </p>
            </section>

            {/* Section 18 */}
            <section id="changes-terms" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                18. Changes to These Terms
              </h2>
              <p>
                We may revise these Terms at any time by updating this page and changing the &quot;Last Updated&quot; date. Continued use of United States Today after changes take effect constitutes acceptance of the updated Terms.
              </p>
            </section>

            {/* Section 19 */}
            <section id="governing-law" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                19. Governing Law and Disputes
              </h2>
              <p>
                These Terms are governed by and construed in accordance with the laws of the United States and the District of Columbia, without regard to conflict-of-law principles.
              </p>
            </section>

            {/* Section 20 */}
            <section id="general-provisions" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                20. General Provisions
              </h2>
              <p>
                If any provision of these Terms is held invalid or unenforceable, the remaining provisions shall remain in full force and effect. Failure to enforce any right does not constitute a waiver of that right.
              </p>
            </section>

            {/* Section 21 */}
            <section id="contact-information" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-4">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                21. Contact Information
              </h2>
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-1 text-xs sm:text-[13px]">
                <p className="font-bold text-slate-900 m-0">United States Today Media Group</p>
                <p className="m-0">
                  Website:{' '}
                  <a href="https://entrepreneur-clone-topaz.vercel.app" className="text-[#c61830] hover:underline">
                    https://entrepreneur-clone-topaz.vercel.app
                  </a>
                </p>
                <p className="m-0">
                  Email:{' '}
                  <a href="mailto:news@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                    news@unitedstatestoday.com
                  </a>
                </p>
                <p className="text-slate-600 m-0">
                  Mailing Address: 1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
                </p>
              </div>
            </section>

            {/* Section 22 */}
            <section id="contributor-acknowledgment" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                22. Contributor Acknowledgment Before Registration
              </h2>
              <p>
                By registering as a Contributor or submitting articles to United States Today, you acknowledge and confirm that:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Your submissions are original and free of third-party copyright infringement.</li>
                <li>You agree to meet weekly editorial submission requirements where applicable.</li>
                <li>You grant United States Today the right to edit, publish, and archive your work.</li>
                <li>You accept full responsibility for factual accuracy and source verification.</li>
              </ul>
              <div className="bg-red-50/80 border border-red-200 rounded p-3 text-xs text-red-950">
                If you do not agree with these Terms and Conditions, please do not register a Contributor account or submit content for publication.
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
