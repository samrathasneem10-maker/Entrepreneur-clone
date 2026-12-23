'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';

const TOC_ITEMS = [
  { id: 'entity-details', label: 'Entity Details' },
  { id: 'important-notice', label: 'Important Notice' },
  { id: 'introduction', label: '1. Introduction' },
  { id: 'information-we-collect', label: '2. Information We Collect' },
  { id: 'information-other-sources', label: '3. Information from Other Sources' },
  { id: 'how-we-use', label: '4. How We Use Information' },
  { id: 'legal-bases', label: '5. Legal Bases Where Required' },
  { id: 'newsletters-email', label: '6. Newsletters and Email Communications' },
  { id: 'cookies-similar', label: '7. Cookies and Similar Technologies' },
  { id: 'how-we-share', label: '8. How We Share Information' },
  { id: 'publishing-contributor', label: '9. Publishing, Public Content, and Contributor Information' },
  { id: 'legal-editorial-safety', label: '10. Legal, Editorial, and Safety Records' },
  { id: 'data-retention', label: '11. Data Retention' },
  { id: 'data-security', label: '12. Data Security' },
  { id: 'privacy-rights', label: '13. Your Privacy Rights and Choices' },
  { id: 'childrens-privacy', label: "14. Children's Privacy" },
  { id: 'international-visitors', label: '15. International Visitors and Data Transfers' },
  { id: 'third-party-links', label: '16. Third-Party Links and Embedded Content' },
  { id: 'do-not-track', label: '17. Do Not Track and Global Privacy Signals' },
  { id: 'changes-policy', label: '18. Changes to This Privacy Policy' },
  { id: 'contact-us', label: '19. Contact Us' },
];

export default function PrivacyPolicyPage() {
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
            LEGAL DOCUMENT • DATA PROTECTION
          </p>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-[42px] text-[#020618] tracking-tight m-0">
            PRIVACY POLICY
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 m-0">
            How United States Today collects, uses, and protects your information.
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
            <div className="border border-slate-200 rounded-md bg-slate-50/40 p-3.5 shadow-2xs">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 pb-2.5 mb-2.5 border-b border-slate-200 m-0">
                TABLE OF CONTENTS
              </h2>
              <nav aria-label="Privacy Policy Sections">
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

          {/* Right Policy Sections */}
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
                        Contact Email
                      </th>
                      <td className="px-4 py-2.5">
                        <a
                          href="mailto:privacy@unitedstatestoday.com"
                          className="text-[#c61830] hover:underline"
                        >
                          privacy@unitedstatestoday.com
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Business address
                      </th>
                      <td className="px-4 py-2.5 text-slate-800">
                        1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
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
                IMPORTANT — PLEASE READ THIS POLICY CAREFULLY
              </p>
              <p className="text-xs sm:text-[13px] text-amber-950/90 leading-relaxed m-0">
                THIS PRIVACY POLICY EXPLAINS HOW UNITED STATES TODAY COLLECTS, USES, STORES, AND SHARES INFORMATION WHEN YOU ACCESS OUR WEBSITE, SUBSCRIBE TO NEWSLETTERS, SUBMIT EDITORIAL CONTENT, OR INTERACT WITH OUR SERVICES. BY USING OUR PLATFORM, YOU ACKNOWLEDGE THE PRACTICES DESCRIBED BELOW.
              </p>
            </section>

            {/* Section 1 */}
            <section id="introduction" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                1. Introduction
              </h2>
              <p>
                United States Today (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) is committed to respecting your privacy and safeguarding personal data across our digital newsroom, reader accounts, contributor portal, and advertising inquiry channels.
              </p>
              <p>
                This Privacy Policy applies to information collected through our website, newsletters, account registration flows, contact forms, and editorial submission workflows. It does not govern third-party websites or external services linked from our articles or advertisements.
              </p>
            </section>

            {/* Section 2 */}
            <section id="information-we-collect" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                2. Information We Collect
              </h2>
              <p>
                Depending on how you interact with United States Today, we may collect the following categories of information:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Account and profile information:</strong> Your name, email address, password hash, role (Reader, Writer, Contributor, or Admin), profile avatar, biography, and optional LinkedIn URL.
                </li>
                <li>
                  <strong>Newsletter and subscription preferences:</strong> Email address, selected topic newsletters, subscription status, and delivery history.
                </li>
                <li>
                  <strong>Communications and inquiry records:</strong> Details submitted through our Contact Us and Advertise With Us forms, including name, company, phone number, WhatsApp, budget, and inquiry message.
                </li>
                <li>
                  <strong>Editorial and contributor submissions:</strong> Drafts, published articles, images, metadata, comments, bookmarks, and weekly submission counts.
                </li>
                <li>
                  <strong>Device and technical logs:</strong> IP address, browser type, operating system, referring URLs, and server request logs used for security, rate limiting, and diagnostics.
                </li>
              </ul>
              <div className="bg-slate-50 border border-slate-200 rounded p-3 text-xs text-slate-600">
                Please do not submit sensitive personal identification numbers (such as Social Security numbers, payment card details, or confidential medical records) through public comments or general contact forms.
              </div>
            </section>

            {/* Section 3 */}
            <section id="information-other-sources" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                3. Information from Other Sources
              </h2>
              <p>
                If you choose to sign in using Google OAuth or interact with embedded media, we may receive basic profile information (such as your name, email address, and profile picture) authorized by your provider settings. We may also receive aggregated analytics or delivery status updates from our email and cloud storage infrastructure partners.
              </p>
            </section>

            {/* Section 4 */}
            <section id="how-we-use" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                4. How We Use Information
              </h2>
              <p>We use collected information strictly for legitimate editorial, operational, and security purposes:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Operate, maintain, and deliver news articles, category pages, and search results.</li>
                <li>Authenticate users, manage reader bookmarks, and administer writer/contributor dashboards.</li>
                <li>Send requested newsletters, editorial reminders, and account status notifications.</li>
                <li>Respond to Contact Us inquiries and Advertise With Us sponsorship requests.</li>
                <li>Detect, prevent, and mitigate spam, brute-force login attempts, and unauthorized access.</li>
                <li>Comply with applicable legal obligations and enforce editorial or platform policies.</li>
              </ul>
            </section>

            {/* Section 5 */}
            <section id="legal-bases" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                5. Legal Bases Where Required
              </h2>
              <p>
                Where data protection laws require a legal basis (such as the GDPR or UK GDPR), we rely on: (a) performance of a contract when providing your requested account or newsletter service; (b) legitimate interests in operating a secure, reliable journalism platform; (c) your consent where explicitly requested; and (d) compliance with legal obligations.
              </p>
            </section>

            {/* Section 6 */}
            <section id="newsletters-email" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                6. Newsletters and Email Communications
              </h2>
              <p>
                When you subscribe to United States Today newsletters, we send curated updates matching the categories you selected. You may update your newsletter preferences or unsubscribe at any time via your Reader Dashboard or by contacting our support team. Transactional emails (such as password resets or contributor account notices) are sent strictly for account administration.
              </p>
            </section>

            {/* Section 7 */}
            <section id="cookies-similar" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                7. Cookies and Similar Technologies
              </h2>
              <p>
                We use essential cookies—including signed HTTP-only session cookies (`ust_session`)—to keep you signed in securely, remember your role permissions, and protect administrative endpoints. You can control cookies through your browser settings, though disabling essential cookies may prevent login and dashboard features from functioning.
              </p>
            </section>

            {/* Section 8 */}
            <section id="how-we-share" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                8. How We Share Information
              </h2>
              <p>We do not sell your personal information. We share data only in limited circumstances:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Infrastructure and cloud providers:</strong> Hosting (Vercel), database storage, Backblaze B2 media/backup storage, and transactional email providers acting on our behalf.
                </li>
                <li>
                  <strong>Legal compliance and safety:</strong> When required by subpoena, court order, or applicable law, or to protect the security and integrity of our users and platform.
                </li>
                <li>
                  <strong>Business transfers:</strong> In connection with a merger, acquisition, or asset transfer, subject to continued confidentiality protections.
                </li>
              </ul>
            </section>

            {/* Section 9 */}
            <section id="publishing-contributor" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                9. Publishing, Public Content, and Contributor Information
              </h2>
              <p>
                Articles, author bylines, public author profiles, leadership directory entries, and reader comments published on United States Today are publicly visible. Contributors and writers should ensure that any biographical details or links they add to their public profile are intended for public display.
              </p>
            </section>

            {/* Section 10 */}
            <section id="legal-editorial-safety" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                10. Legal, Editorial, and Safety Records
              </h2>
              <p>
                We maintain audit and submission records necessary to verify editorial integrity, track weekly contributor requirements, enforce moderation decisions, and investigate abuse or security incidents.
              </p>
            </section>

            {/* Section 11 */}
            <section id="data-retention" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                11. Data Retention
              </h2>
              <p>
                We retain personal information for as long as your account is active or as needed to provide services, comply with legal obligations, resolve disputes, and maintain historical news archives. Database backups are retained on a rolling schedule and securely purged when superseded.
              </p>
            </section>

            {/* Section 12 */}
            <section id="data-security" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                12. Data Security
              </h2>
              <p>
                We implement industry-standard technical and organizational safeguards, including bcrypt password hashing, signed HTTP-only session tokens, strict security headers (CSP, HSTS, X-Frame-Options), HTML sanitization, upload validation, and rate limiting. While no online system is 100% immune to risk, we continuously monitor and harden our infrastructure.
              </p>
            </section>

            {/* Section 13 */}
            <section id="privacy-rights" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                13. Your Privacy Rights and Choices
              </h2>
              <p>
                Depending on your jurisdiction, you may have the right to request access to, correction of, or deletion of your personal data, or to object to or restrict certain processing. You can update your profile directly in Profile Settings or submit a request via{' '}
                <a href="mailto:privacy@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                  privacy@unitedstatestoday.com
                </a>
                .
              </p>
            </section>

            {/* Section 14 */}
            <section id="childrens-privacy" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                14. Children&apos;s Privacy
              </h2>
              <p>
                United States Today is intended for a general adult and professional audience and is not directed to children under 13 (or 16 where applicable by law). We do not knowingly collect personal data from children. If you believe a child has provided personal information, please contact us so we can delete it promptly.
              </p>
            </section>

            {/* Section 15 */}
            <section id="international-visitors" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                15. International Visitors and Data Transfers
              </h2>
              <p>
                United States Today operates primarily in the United States. If you access our platform from outside the United States, your information may be transferred to, stored, and processed in the United States or other jurisdictions where our cloud providers operate, subject to appropriate safeguards.
              </p>
            </section>

            {/* Section 16 */}
            <section id="third-party-links" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                16. Third-Party Links and Embedded Content
              </h2>
              <p>
                Our articles and pages may include links to external sites or embedded media (such as YouTube videos). Those third-party services operate under their own privacy policies, and we encourage you to review them before sharing personal information.
              </p>
            </section>

            {/* Section 17 */}
            <section id="do-not-track" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                17. Do Not Track and Global Privacy Signals
              </h2>
              <p>
                Some browsers transmit &quot;Do Not Track&quot; (DNT) or Global Privacy Control (GPC) signals. We do not sell personal data or engage in cross-context behavioral advertising profiles, and we respect applicable opt-out signals where required by law.
              </p>
            </section>

            {/* Section 18 */}
            <section id="changes-policy" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                18. Changes to This Privacy Policy
              </h2>
              <p>
                We may update this Privacy Policy periodically to reflect changes in our practices, technology, or legal requirements. When we make updates, we will revise the &quot;Last Updated&quot; date at the top of this page. Continued use of the platform after updates constitutes acknowledgment of the revised policy.
              </p>
            </section>

            {/* Section 19 */}
            <section id="contact-us" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-4">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                19. Contact Us
              </h2>
              <p>
                If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:
              </p>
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
                  <a href="mailto:privacy@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                    privacy@unitedstatestoday.com
                  </a>
                </p>
                <p className="text-slate-600 m-0">
                  Mailing Address: 1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
