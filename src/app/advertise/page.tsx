'use client';

import React, { useState } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { Send, CheckCircle2, Lock } from 'lucide-react';

export default function AdvertiseWithUsPage() {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [interestedOption, setInterestedOption] = useState('Publish Company Article');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !company.trim() || !email.trim() || !phone.trim() || !whatsapp.trim() || !message.trim()) {
      setErrorMsg('Please fill out all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/advertise-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim(),
          email: email.trim(),
          budget: interestedOption,
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Failed to submit request.');
        return;
      }
      setSubmitted(true);
      setName('');
      setCompany('');
      setEmail('');
      setPhone('');
      setWhatsapp('');
      setMessage('');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#020618]">
      <Header />

      <main className="flex-1 w-full relative overflow-hidden py-12 sm:py-16">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2000&auto=format&fit=crop')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/25" />
        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Hero & Advertising Services */}
          <div className="lg:col-span-6 space-y-8">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                ADVERTISE WITH US
              </div>
              <div className="w-8 h-0.5 bg-[#c61830] mb-4" />
              <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#020618] leading-tight mb-3">
                Reach a Global Influential Audience
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-md">
                United States Today connects your brand with corporate executives, investors, policy makers, and thought leaders through trusted journalism and global reporting.
              </p>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div>
                <div className="text-[10px] text-slate-500 mb-0.5">Global Audience</div>
                <div className="font-serif font-bold text-xl text-[#c61830]">10M+</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 mb-0.5">Monthly Page Views</div>
                <div className="font-serif font-bold text-xl text-[#c61830]">25M+</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 mb-0.5">Countries Reaching</div>
                <div className="font-serif font-bold text-xl text-[#c61830]">180+</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 mb-0.5">Trusted Journalism</div>
                <div className="font-serif font-bold text-xl text-[#c61830]">100%</div>
              </div>
            </div>

            {/* Our Advertising Services */}
            <div>
              <h2 className="font-serif font-bold text-lg text-[#020618] mb-2">
                Our Advertising Services
              </h2>
              <div className="w-8 h-0.5 bg-[#c61830] mb-4" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  {
                    num: '01',
                    title: 'Publish Company Article',
                    desc: "Feature your brand's growth, announcement, or milestone with our premium editorial formatting.",
                  },
                  {
                    num: '02',
                    title: 'Publish CEO Profile',
                    desc: "Get an exclusive in-depth interview profiling your CEO's vision, leadership, and company direction.",
                  },
                  {
                    num: '03',
                    title: 'Report News',
                    desc: 'Collaborate with our reporting team to share key press developments or exclusive industry insights.',
                  },
                  {
                    num: '04',
                    title: 'United States Today Magazine',
                    desc: 'Secure a premium print or digital full-page ad placement inside our quarterly business magazine.',
                  },
                ].map((srv) => (
                  <div
                    key={srv.num}
                    className="bg-white border border-slate-200/80 rounded-lg p-4 shadow-2xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="text-[11px] font-bold text-[#c61830] mt-0.5">{srv.num}</span>
                      <div>
                        <div className="font-serif font-bold text-xs text-[#020618] mb-1">
                          {srv.title}
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">{srv.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Client Inquiry Lead Form */}
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200/90 shadow-lg p-6 sm:p-8">
            <h2 className="font-serif font-bold text-xl text-[#020618] mb-1">
              Client Inquiry Lead
            </h2>
            <p className="text-xs text-slate-500 mb-5 pb-3 border-b border-slate-100">
              Fill out the form below to connect with our advertising &amp; partnership team.
            </p>

            {submitted ? (
              <div className="p-8 rounded-xl bg-emerald-50/80 border border-emerald-200 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#020618] my-0">
                  Lead Inquiry Submitted!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  Thank you for submitting your client lead details. A partnership manager from United States Today will review your request and contact you within 24 business hours.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="inline-flex items-center justify-center px-5 py-2 rounded bg-[#0F4C81] hover:bg-[#0B3A63] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Submit Another Lead
                </button>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    YOUR NAME <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    COMPANY NAME <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company LLC"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    YOUR EMAIL <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john.doe@example.com"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    INTERESTED OPTION <span className="text-[#c61830]">*</span>
                  </label>
                  <select
                    required
                    value={interestedOption}
                    onChange={(e) => setInterestedOption(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830] cursor-pointer"
                  >
                    <option value="Publish Company Article">Publish Company Article</option>
                    <option value="Publish CEO Profile">Publish CEO Profile</option>
                    <option value="Report News">Report News</option>
                    <option value="United States Today Magazine">United States Today Magazine</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    PHONE NUMBER <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    WHATSAPP NUMBER <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  TELL US ABOUT YOUR BRAND / INQUIRY DETAILS <span className="text-[#c61830]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Please enter details of your advertising requirements, budget, or preferred dates..."
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#c61830]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-[#c61830] hover:bg-[#a61226] text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'SUBMITTING...' : 'SUBMIT REQUEST'}</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 pt-1">
                <Lock className="w-3 h-3" />
                <span>Your information is secure and will only be used for advertising and partnership communication.</span>
              </div>
            </form>
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
