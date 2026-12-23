'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';

const TOC_ITEMS = [
  { id: 'entity-details', label: 'Entity Details' },
  { id: 'our-commitment', label: '1. Our Commitment' },
  { id: 'standards-approach', label: '2. Accessibility Standards and Approach' },
  { id: 'features-support', label: '3. Accessibility Features We Aim to Support' },
  { id: 'known-limitations', label: '4. Known Limitations' },
  { id: 'feedback-requests', label: '5. Feedback and Accessibility Requests' },
  { id: 'alternative-access', label: '6. Alternative Access' },
  { id: 'ongoing-improvements', label: '7. Ongoing Improvements' },
  { id: 'third-party-content', label: '8. Third-Party Content' },
  { id: 'enforcement-requirements', label: '9. Enforcement and Applicable Requirements' },
  { id: 'contact-information', label: '10. Contact Information' },
  { id: 'review-statement', label: '11. Review of This Statement' },
];

export default function AccessibilityPage() {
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
            LEGAL DOCUMENT • ACCESSIBILITY
          </p>
          <h1 className="font-serif font-black text-3xl sm:text-4xl lg:text-[42px] text-[#020618] tracking-tight m-0">
            ACCESSIBILITY STATEMENT
          </h1>
          <p className="font-serif italic text-xs sm:text-sm text-slate-600 m-0">
            United States Today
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
              <nav aria-label="Accessibility Statement Sections">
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

          {/* Right Accessibility Statement Sections */}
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
                        Accessibility contact
                      </th>
                      <td className="px-4 py-2.5">
                        <a
                          href="mailto:accessibility@unitedstatestoday.com"
                          className="text-[#c61830] hover:underline"
                        >
                          accessibility@unitedstatestoday.com
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-600">
                        Mailing address
                      </th>
                      <td className="px-4 py-2.5 text-slate-800">
                        1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 1 */}
            <section id="our-commitment" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                1. Our Commitment
              </h2>
              <p>
                United States Today Media Group (&quot;United States Today,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) is committed to making its website,{' '}
                <a href="https://entrepreneur-clone-topaz.vercel.app" className="text-[#c61830] hover:underline">
                  https://entrepreneur-clone-topaz.vercel.app
                </a>
                , usable and accessible to as many people as reasonably possible, including people with disabilities. We believe that readers should be able to access news, articles, information, and website features with dignity and as independently as possible.
              </p>
              <p>
                We aim to improve accessibility as our website and publishing services develop. Accessibility is an ongoing effort, and some pages or features may not yet fully meet every user&apos;s needs. We welcome feedback so that we can identify barriers and work toward practical improvements.
              </p>
            </section>

            {/* Section 2 */}
            <section id="standards-approach" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                2. Accessibility Standards and Approach
              </h2>
              <p>
                We aim, where reasonably practicable, to align the website with the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA. These guidelines provide internationally recognized recommendations for making digital content more perceivable, operable, understandable, and robust. This statement describes our goal and approach; it is not a certification or a guarantee that every part of the website currently conforms to WCAG.
              </p>
              <p>
                We may review accessibility through design and development checks, user feedback, automated tools, and manual testing. Automated checks alone cannot identify every barrier, and accessibility may vary across devices, browsers, assistive technologies, and third-party content.
              </p>
            </section>

            {/* Section 3 */}
            <section id="features-support" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                3. Accessibility Features We Aim to Support
              </h2>
              <p>Depending on the page and features available, we aim to support:</p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Keyboard navigation for core links, controls, forms, and interactive elements.</li>
                <li>Clear headings, meaningful page structure, and descriptive link text.</li>
                <li>Readable typography, appropriate spacing, and sufficient text contrast.</li>
                <li>Alternative text for informative images where appropriate.</li>
                <li>Form labels and understandable instructions, including useful error messages where feasible.</li>
                <li>Compatibility with commonly used screen readers, browser zoom, and assistive technologies.</li>
                <li>Captions or text alternatives for audio and video where available and appropriate.</li>
                <li>Responsive layouts that support different screen sizes and magnification.</li>
              </ul>
              <p className="text-xs italic text-slate-500">
                These are goals and areas of focus, not a representation that every item is already available on every page. Some content may be supplied by third parties or may be older archived material.
              </p>
            </section>

            {/* Section 4 */}
            <section id="known-limitations" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                4. Known Limitations
              </h2>
              <p>
                Some parts of the website may present accessibility barriers. Examples can include older articles, third-party embedded media, external services, documents, advertisements, interactive features, or content that has not yet been fully reviewed. We may not control the design or accessibility of third-party products and websites.
              </p>
              <p>
                If you encounter a barrier, please contact us with the page address and a description of the problem. Where reasonably possible, we will consider an accessible alternative or another practical way to provide the information.
              </p>
            </section>

            {/* Section 5 */}
            <section id="feedback-requests" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                5. Feedback and Accessibility Requests
              </h2>
              <p>
                We welcome feedback about accessibility problems, suggestions, or requests for information in an alternative format. Email{' '}
                <a href="mailto:accessibility@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                  accessibility@unitedstatestoday.com
                </a>{' '}
                with the subject line &quot;Accessibility Request.&quot; Please include:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>The URL or name of the page or feature you were using.</li>
                <li>A short description of the issue and what you were trying to do.</li>
                <li>The browser, device, or assistive technology involved, if you are comfortable sharing it.</li>
                <li>Your preferred way for us to respond, without including unnecessary sensitive information.</li>
              </ul>
              <p>
                You do not need to disclose a diagnosis or medical information to report an accessibility issue. We will review requests and aim to respond within a reasonable period. Response times may vary depending on the nature and complexity of the issue.
              </p>
            </section>

            {/* Section 6 */}
            <section id="alternative-access" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                6. Alternative Access
              </h2>
              <p>
                If a news article, document, or website feature is difficult for you to access, contact us and describe the information you need. Where reasonably possible, we will explore an alternative format or another way to access the relevant information. We cannot guarantee that every requested format will be immediately available.
              </p>
            </section>

            {/* Section 7 */}
            <section id="ongoing-improvements" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                7. Ongoing Improvements
              </h2>
              <p>
                Accessibility is part of our continuing website improvement process. We may review page templates, navigation, forms, contrast, image descriptions, headings, and interactive features over time. We welcome input from users with disabilities and from people who use assistive technologies.
              </p>
              <p>
                When accessibility problems are identified, we will consider their impact, frequency, technical complexity, and available resources when prioritizing improvements. This approach does not limit any rights a person may have under applicable law.
              </p>
            </section>

            {/* Section 8 */}
            <section id="third-party-content" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                8. Third-Party Content
              </h2>
              <p>
                The website may link to or embed content and services operated by third parties. We do not control the accessibility of those services and cannot guarantee that they meet our accessibility goals. If a third-party feature creates a barrier, you may also wish to contact the provider directly. You can contact us as well, and we will consider whether an alternative is available.
              </p>
            </section>

            {/* Section 9 */}
            <section id="enforcement-requirements" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                9. Enforcement and Applicable Requirements
              </h2>
              <p>
                This statement is intended to describe our accessibility goals and provide a practical way to report barriers. It does not waive, limit, or replace any rights or obligations that may apply under accessibility or disability laws. The legal requirements applicable to the Company depend on the facts and circumstances and should be assessed with qualified counsel.
              </p>
            </section>

            {/* Section 10 */}
            <section id="contact-information" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-4">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                10. Contact Information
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
                  <a href="mailto:accessibility@unitedstatestoday.com" className="text-[#c61830] hover:underline">
                    accessibility@unitedstatestoday.com
                  </a>
                </p>
                <p className="text-slate-600 m-0">
                  Mailing address: 1300 Pennsylvania Avenue NW, Washington, DC 20004, United States
                </p>
              </div>
              <p className="text-xs italic text-slate-500">
                For accessibility feedback, please use the subject line &quot;Accessibility Request&quot; so that your message can be routed appropriately.
              </p>
            </section>

            {/* Section 11 */}
            <section id="review-statement" className="scroll-mt-24 border-t border-slate-200 pt-6 space-y-3">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] m-0">
                11. Review of This Statement
              </h2>
              <p>
                We may update this statement as our website, accessibility practices, or applicable requirements change. The current version will be published on our website.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
