'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';

const TOC_ITEMS = [
  { id: 'entity-details', label: 'Entity Details' },
  { id: 'important-notice', label: 'Important Notice' },
  { id: 'introduction', label: '1. Introduction' },
  { id: 'what-are-cookies', label: '2. What Are Cookies?' },
  { id: 'categories-of-cookies', label: '3. Categories of Cookies' },
  { id: 'why-we-use-cookies', label: '4. Why We Use Cookies' },
  { id: 'consent-preferences', label: '5. Consent and Cookie Preferences' },
  { id: 'how-to-manage', label: '6. How to Manage Cookies' },
  { id: 'third-party-providers', label: '7. Third-Party Providers' },
  { id: 'personal-information', label: '8. Personal Information and Cookies' },
  { id: 'data-retention', label: '9. Data Retention' },
  { id: 'international-visitors', label: '10. International Visitors' },
  { id: 'updates-policy', label: '11. Updates to This Cookie Policy' },
  { id: 'contact-us', label: '12. Contact Us' },
];

export default function CookiePolicyPage() {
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
            LEGAL DOCUMENT • COOKIE POLICY
          </p>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-[42px] text-[#020618] tracking-tight m-0">
            COOKIE POLICY
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 m-0">
            Cookies and Similar Technologies
          </p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1 m-0">
            LAST UPDATED: DECEMBER 2026
          </p>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <main className="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Sticky Table of Contents */}
          <aside className="lg:col-span-3 lg:sticky lg:top-[160px] lg:self-start">
            <div className="border border-slate-200 rounded-md bg-slate-50/50 p-3.5 shadow-2xs">
              <h2 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-900 pb-2 mb-2 border-b border-slate-200 m-0">
                TABLE OF CONTENTS
              </h2>
              <nav aria-label="Cookie Policy Sections">
                <ul className="space-y-0.5 text-[11px] leading-tight m-0 p-0 list-none">
                  {TOC_ITEMS.map((item) => {
                    const isActive = activeId === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          onClick={() => setActiveId(item.id)}
                          className={`block py-1 px-2 border-l-2 transition-colors no-underline ${
                            isActive
                              ? 'border-[#c61830] text-[#c61830] font-semibold'
                              : 'border-transparent text-slate-600 hover:text-[#c61830]'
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

          {/* Right Cookie Policy Sections */}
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
                        Contact email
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
                IMPORTANT NOTICE
              </p>
              <p className="text-xs sm:text-[13px] text-amber-950/90 leading-relaxed m-0">
                This Cookie Policy explains how United States Today uses cookies, session tokens, and similar browser technologies to keep your account secure, deliver newsroom features, and support essential website functionality.
              </p>
            </section>

            {/* Section 1 */}
            <section id="introduction" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                1. Introduction
              </h2>
              <p>
                This Cookie Policy explains how United States Today (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) uses cookies and similar technologies when you visit{' '}
                <a href="https://entrepreneur-clone-topaz.vercel.app" className="text-[#c61830] hover:underline">
                  https://entrepreneur-clone-topaz.vercel.app
                </a>{' '}
                (the &quot;Website&quot;). It should be read together with our Privacy Policy and Terms and Conditions.
              </p>
              <p>
                Cookies and similar technologies help a website operate reliably, remember user preferences, maintain authenticated sessions, and protect against unauthorized access.
              </p>
            </section>

            {/* Section 2 */}
            <section id="what-are-cookies" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                2. What Are Cookies?
              </h2>
              <p>
                Cookies are small text files that a website stores on your browser or device. They allow the website to recognize your browser during a visit or on subsequent visits. Some cookies are set directly by our Website (&quot;first-party cookies&quot;), while others may be set by third-party services integrated into the Website (&quot;third-party cookies&quot;).
              </p>
              <p>
                Session cookies expire when you close your browser. Persistent cookies remain for a defined period or until you delete them. Similar technologies include local storage, session storage, and security tokens.
              </p>
            </section>

            {/* Section 3: Categories of Cookies with 3.1 - 3.5 boxes */}
            <section id="categories-of-cookies" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-4">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                3. Categories of Cookies
              </h2>
              <p className="m-0">
                Depending on the features you use on our Website, cookies and similar technologies may fall into the following categories:
              </p>

              <div className="space-y-3">
                <div className="border border-slate-200 rounded-md p-4 bg-white space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 m-0">
                    3.1 STRICTLY NECESSARY COOKIES
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 m-0">
                    These technologies are essential to provide core Website functions, such as signed HTTP-only authentication sessions (`ust_session`), role-based dashboard access, security protection, and form submission integrity. The Website cannot function properly without them.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-md p-4 bg-white space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 m-0">
                    3.2 PREFERENCES OR FUNCTIONAL COOKIES
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 m-0">
                    These technologies remember choices you make—such as your active navigation category, reading bookmarks, or dashboard preferences—to provide a smoother and more personalized reading experience.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-md p-4 bg-white space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 m-0">
                    3.3 ANALYTICS OR PERFORMANCE COOKIES
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 m-0">
                    When enabled, performance tools help us understand how visitors interact with articles, measure page load speed, and diagnose technical issues so we can improve site reliability.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-md p-4 bg-white space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 m-0">
                    3.4 ADVERTISING OR MEASUREMENT COOKIES
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 m-0">
                    Sponsored placements and banner slots displayed on United States Today are managed directly through our platform without invasive cross-site behavioral profiling.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-md p-4 bg-white space-y-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 m-0">
                    3.5 THIRD-PARTY EMBEDDED CONTENT
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 m-0">
                    Articles or Shorts &amp; Reels sections may include embedded media (such as YouTube videos) or Google Sign-In widgets. Those third-party providers may set their own cookies in accordance with their respective privacy policies.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 4 */}
            <section id="why-we-use-cookies" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                4. Why We Use Cookies
              </h2>
              <p>Subject to applicable law, we use cookies and similar technologies to:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Keep the Website secure and protect administrative and writer endpoints.</li>
                <li>Remember your login session and role permissions.</li>
                <li>Support reader bookmarks, newsletter preferences, and contributor portals.</li>
                <li>Diagnose performance issues and prevent spam or automated abuse.</li>
                <li>Enable embedded video and media playback when requested.</li>
              </ul>
            </section>

            {/* Section 5 */}
            <section id="consent-preferences" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                5. Consent and Cookie Preferences
              </h2>
              <p>
                Where applicable law requires consent for non-essential cookies, you may manage or withdraw your preferences at any time via our{' '}
                <a href="/cookie-management" className="text-[#c61830] hover:underline font-medium">
                  Cookie Management
                </a>{' '}
                settings or your browser controls. Strictly necessary cookies remain active where legally permitted so login and core site features continue to work.
              </p>
            </section>

            {/* Section 6 */}
            <section id="how-to-manage" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                6. How to Manage Cookies
              </h2>
              <p>
                You can view, manage, or delete cookies through your browser settings at any time. Please note that blocking strictly necessary cookies may prevent you from signing in or accessing Reader, Writer, or Admin dashboards.
              </p>
            </section>

            {/* Section 7 */}
            <section id="third-party-providers" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                7. Third-Party Providers
              </h2>
              <p>
                We rely on trusted infrastructure providers for hosting, authentication, media delivery, and embedded video. A link to a third-party website or embedded player does not mean United States Today controls that provider&apos;s cookie practices.
              </p>
            </section>

            {/* Section 8 */}
            <section id="personal-information" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                8. Personal Information and Cookies
              </h2>
              <p>
                Session cookies may be associated with your account identifier and role so our servers can authenticate requests securely. We handle all personal information collected through cookies in accordance with our{' '}
                <a href="/privacy" className="text-[#c61830] hover:underline font-medium">
                  Privacy Policy
                </a>
                .
              </p>
            </section>

            {/* Section 9 */}
            <section id="data-retention" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                9. Data Retention
              </h2>
              <p>
                Authentication session cookies (`ust_session`) remain valid for up to 7 days or until you click Sign Out. Session storage values expire automatically when you close your browser tab or session.
              </p>
            </section>

            {/* Section 10 */}
            <section id="international-visitors" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                10. International Visitors
              </h2>
              <p>
                United States Today may be accessed from countries with varying rules regarding cookies and online tracking. We respect applicable opt-out signals and regional privacy requirements where required by law.
              </p>
            </section>

            {/* Section 11 */}
            <section id="updates-policy" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                11. Updates to This Cookie Policy
              </h2>
              <p>
                We may update this Cookie Policy from time to time when our technologies, services, or legal obligations change. Any updates will be posted on this page with a revised &quot;Last Updated&quot; date.
              </p>
            </section>

            {/* Section 12 */}
            <section id="contact-us" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-4">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                12. Contact Us
              </h2>
              <p>
                If you have questions about this Cookie Policy or our use of cookies, please contact:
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
