import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { Target, Eye, MapPin, Mail, ArrowRight } from 'lucide-react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `About Us | ${SITE_NAME}`,
  description: `Learn about ${SITE_NAME} — our editorial mission, vision, coverage areas, and journalistic values.`,
  alternates: { canonical: `${getSiteUrl()}/about` },
};

const COVERAGE_TOPICS = [
  {
    num: '01',
    title: 'Breaking News',
    href: '/topic/breaking-news',
    image: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '02',
    title: 'Global Business',
    href: '/topic/global-business',
    image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '03',
    title: 'Economy & Policy',
    href: '/topic/economy-policy',
    image: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '04',
    title: 'Markets & Investing',
    href: '/topic/markets-investing',
    image: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '05',
    title: 'Technology & Super Intelligence',
    href: '/topic/technology-ai',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '06',
    title: 'Corporate News',
    href: '/topic/corporate-news',
    image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '07',
    title: 'Startups & Entrepreneurship',
    href: '/topic/startups-entrepreneurship',
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '08',
    title: 'Banking & Finance',
    href: '/topic/banking-finance',
    image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '09',
    title: 'Real Estate & Property',
    href: '/topic/real-estate-property',
    image: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '10',
    title: 'Energy & Commodities',
    href: '/topic/energy-commodities',
    image: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '11',
    title: 'Marketing & Branding',
    href: '/topic/marketing-branding',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '12',
    title: 'Luxury & Lifestyle',
    href: '/topic/luxury-lifestyle',
    image: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '13',
    title: 'Interviews & Opinions',
    href: '/topic/interviews-opinions',
    image: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '14',
    title: 'Retail & E-commerce',
    href: '/topic/retail-ecommerce',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80',
  },
  {
    num: '15',
    title: 'Sustainability & ESG',
    href: '/topic/sustainability-esg',
    image: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=300&q=80',
  },
];

const EDITORIAL_VALUES = [
  {
    title: 'Accuracy & Fact-Checking',
    desc: 'Rigorous fact-checking and verify-first reporting on all articles.',
  },
  {
    title: 'Editorial Independence',
    desc: 'Free from corporate bias, external influence, or political agendas.',
  },
  {
    title: 'Transparency & Accountability',
    desc: 'Openly correcting mistakes and revealing information sources.',
  },
  {
    title: 'Fairness & Balance',
    desc: 'Presenting multi-dimensional viewpoints and stories without prejudice.',
  },
  {
    title: 'Respect for Diversity',
    desc: 'Representing varied perspectives and amplifying underrepresented voices.',
  },
  {
    title: 'Ethical Journalism',
    desc: 'Following professional standard ethics and respect for privacy.',
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-sans antialiased">
      <Header />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-14">
        {/* 1. HERO SECTION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pb-10 border-b border-slate-200">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#c61830] m-0">
              ESTABLISHED 2026 • EDITORIAL PROFILE
            </p>
            <h1 className="font-serif font-black text-4xl sm:text-5xl leading-[1.06] tracking-tight text-[#020618] m-0">
              About
              <span className="block text-[#c61830] mt-1">United States Today</span>
            </h1>
            <p className="font-serif italic text-base sm:text-lg text-slate-700 m-0 pt-1">
              &ldquo;Delivering Trusted News, Empowering Informed Communities.&rdquo;
            </p>
            <p className="text-xs sm:text-[13.5px] text-slate-600 leading-relaxed max-w-lg m-0">
              United States Today is an independent digital news platform dedicated to delivering accurate, timely, and impactful journalism. We provide reliable news coverage, insightful analysis, and balanced reporting on the stories that matter most locally, nationally, and around the world.
            </p>
            <div className="pt-3">
              <a
                href="#who-we-are"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c61830] hover:bg-[#a61226] text-white text-[11px] font-bold uppercase tracking-wider rounded-[3px] transition-colors no-underline"
              >
                <span>OUR STORY</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative overflow-hidden rounded-[4px] border border-slate-200 shadow-sm aspect-[16/10] bg-slate-100">
              <img
                src="https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1000&q=80"
                alt="United States Today Editorial Newsroom"
                className="w-full h-full object-cover"
              />
              {/* Decorative Red Squares */}
              <div className="absolute top-0 right-16 w-12 h-12 bg-[#c61830]/85 pointer-events-none" />
              <div className="absolute top-12 right-4 w-8 h-8 bg-[#c61830]/75 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-[#c61830]/80 pointer-events-none" />
              <div className="absolute bottom-0 right-0 bg-gradient-to-t from-[#7f1d1d] via-[#991b1b]/95 to-transparent px-5 py-4 text-right">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white leading-tight m-0">
                  TRUTH FIRST.
                  <br />
                  FACTS ALWAYS.
                  <br />
                  UNFILTERED.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. WHO WE ARE + MISSION & VISION */}
        <section id="who-we-are" className="scroll-mt-28 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-12 border-b border-slate-200">
          <div className="lg:col-span-4 relative">
            <div className="relative overflow-hidden rounded-[4px] border border-slate-200 aspect-[4/3] bg-slate-900">
              <img
                src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80"
                alt="United States Today Newsroom"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-[#c61830]/50 via-transparent to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center p-4">
                <div className="bg-[#c61830] px-4 py-2.5 shadow-md text-center">
                  <span className="font-serif font-black text-white text-lg tracking-tight leading-none block">
                    United States Today
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-[#020618] m-0 flex items-center gap-2">
              <span className="w-4 h-[2px] bg-[#c61830] inline-block" />
              <span>Who We Are</span>
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed m-0">
              <strong>United States Today</strong> is an independent digital news platform dedicated to delivering accurate, timely, and impactful journalism. Our mission is to provide readers with reliable news coverage, insightful analysis, and balanced reporting on the stories that matter most locally, nationally, and around the world.
            </p>
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed m-0">
              We strive to uphold the highest standards of journalistic integrity while embracing innovation in digital media. Our newsroom is committed to factual reporting, editorial independence, and responsible storytelling that informs, educates, and inspires.
            </p>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="border border-slate-200 rounded-[4px] bg-slate-50/50 p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-red-100 text-[#c61830] flex items-center justify-center shrink-0 mt-0.5">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-sm text-[#020618] m-0 mb-1">Our Mission</h3>
                <p className="text-[11.5px] text-slate-600 leading-relaxed m-0">
                  Our mission is to empower individuals through credible journalism by providing fair, accurate, and accessible news. We believe informed citizens build stronger communities, and we are dedicated to making trustworthy information available to everyone.
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-[4px] bg-slate-50/50 p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-sm text-[#020618] m-0 mb-1">Our Vision</h3>
                <p className="text-[11.5px] text-slate-600 leading-relaxed m-0">
                  We aim to become one of the most trusted digital news platforms in the United States by delivering high-quality journalism, embracing technological innovation, and fostering meaningful public dialogue.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. WHAT WE COVER (15-Topic Grid) */}
        <section className="space-y-5 pb-12 border-b border-slate-200">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#020618] m-0">
                What We Cover
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 mt-1 m-0">
                United States Today publishes dynamic, professional content across a comprehensive range of critical topics.
              </p>
            </div>
            <Link
              href="/latest"
              className="text-[10.5px] font-bold uppercase tracking-wider text-[#c61830] hover:underline no-underline flex items-center gap-1"
            >
              <span>EXPLORE ALL SECTIONS</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {COVERAGE_TOPICS.map((topic) => (
              <Link
                key={topic.num}
                href={topic.href}
                className="group border border-slate-200 rounded-none bg-white hover:border-[#c61830]/50 hover:shadow-xs transition-all h-24 overflow-hidden flex items-stretch justify-between no-underline"
              >
                <div className="flex flex-col justify-between min-w-0 flex-1 p-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block leading-none">{topic.num}</span>
                    <h3 className="font-serif font-bold text-xs sm:text-[13px] text-[#020618] group-hover:text-[#c61830] transition-colors leading-snug line-clamp-2 m-0 mt-1">
                      {topic.title}
                    </h3>
                  </div>
                  <span className="inline-flex items-center justify-center w-5 h-4 bg-[#c61830] text-white rounded-none">
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
                <div className="w-24 h-full overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={topic.image}
                    alt={topic.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 4. OUR EDITORIAL VALUES + CONTACT US & STAY CONNECTED */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#020618] m-0">
                Our Editorial Values
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 mt-1 m-0">
                Every story published by United States Today is guided by our core journalistic values.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
              {EDITORIAL_VALUES.map((val) => (
                <div
                  key={val.title}
                  className="border border-slate-200 rounded-[4px] bg-slate-50/40 p-4 space-y-1.5"
                >
                  <h3 className="font-serif font-bold text-xs sm:text-[13.5px] text-[#020618] m-0">
                    {val.title}
                  </h3>
                  <p className="text-[11.5px] text-slate-600 leading-relaxed m-0">
                    {val.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Contact Us Box */}
            <div className="border border-slate-200 rounded-[4px] bg-white p-5 space-y-3 shadow-2xs">
              <h3 className="font-serif font-bold text-base text-[#020618] m-0">Contact Us</h3>
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <MapPin className="w-4 h-4 text-[#c61830] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 m-0">United States Today Headquarters</p>
                  <p className="m-0">1300 Pennsylvania Avenue NW</p>
                  <p className="m-0">Washington, DC 20004, United States</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 pt-1">
                <Mail className="w-4 h-4 text-[#c61830] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 m-0">
                    EMAIL INQUIRY
                  </p>
                  <a
                    href="mailto:news@unitedstatestoday.com"
                    className="font-bold text-slate-900 hover:text-[#c61830] no-underline"
                  >
                    news@unitedstatestoday.com
                  </a>
                </div>
              </div>
              <p className="text-[11px] italic text-slate-500 border-t border-slate-100 pt-2.5 m-0">
                We will make reasonable efforts to respond to inquiries in a timely manner.
              </p>
            </div>

            {/* Stay Connected Red Card */}
            <div className="bg-[#991b1b] text-white rounded-[4px] p-5 space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-10 h-10 bg-[#c61830]/60 pointer-events-none" />
              <h3 className="font-serif font-bold text-base text-white m-0">Stay Connected</h3>
              <p className="text-[11.5px] text-white/90 leading-relaxed m-0">
                Join our United States Today community to receive weekly summaries, breaking alerts, and premium content editor highlights.
              </p>
              <Link
                href="/newsletters"
                className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-[#991b1b] text-[11px] font-bold uppercase tracking-wider py-2.5 px-4 rounded-[3px] transition-colors no-underline"
              >
                <span>SUBSCRIBE NOW</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
