'use client';

import React, { useState } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { Send, CheckCircle2 } from 'lucide-react';

export default function ContactUsPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [company, setCompany] = useState('');
  const [inquiryType, setInquiryType] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || !whatsapp.trim() || !inquiryType || !message.trim()) {
      setErrorMsg('Please fill out all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          company: company.trim() || 'N/A',
          subject: inquiryType,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Failed to submit inquiry.');
        return;
      }
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setWhatsapp('');
      setCompany('');
      setInquiryType('');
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

      {/* Top Hero Banner */}
      <div className="w-full h-56 sm:h-72 md:h-80 bg-slate-900 relative overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1585829365295-ab7cd400c167?q=80&w=1800&auto=format&fit=crop"
          alt="United States Today Newsroom"
          className="w-full h-full object-cover opacity-85"
        />
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12">
          {/* Left Column: Organization Info */}
          <div className="md:col-span-4 space-y-6">
            <div>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#020618] leading-tight">
                United States Today
              </h1>
              <div className="w-10 h-0.5 bg-[#c61830] mt-3" />
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                HEADQUARTERS ADDRESS
              </div>
              <p className="text-xs sm:text-[13px] font-serif text-slate-800 leading-relaxed">
                2316 Eastgate St #160
                <br />
                Walla Walla, Washington (WA) 99362
                <br />
                United States
              </p>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                GENERAL INQUIRIES
              </div>
              <a
                href="mailto:info@unitedstatestoday.com"
                className="text-xs sm:text-[13px] font-serif font-semibold text-[#1642D0] hover:underline"
              >
                info@unitedstatestoday.com
              </a>
            </div>
          </div>

          {/* Right Column: Submit Your Query Form */}
          <div className="md:col-span-8 md:border-l md:border-slate-200/80 md:pl-10">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-[#020618] mb-1">
              Submit Your Query
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Please, fill out the form below and submit your inquiry.
            </p>

            {submitted ? (
              <div className="p-8 rounded-xl bg-emerald-50/80 border border-emerald-200 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#020618] my-0">
                  Query Submitted Successfully!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  Thank you for reaching out to United States Today. Our editorial or support team will review your inquiry and get back to you shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="inline-flex items-center justify-center px-5 py-2 rounded bg-[#c61830] hover:bg-[#a61226] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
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
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
                  />
                </div>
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
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    PHONE NUMBER (WITH COUNTRY CODE) <span className="text-[#c61830]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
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
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    COMPANY NAME
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company LLC (Optional)"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    TYPE OF INQUIRY <span className="text-[#c61830]">*</span>
                  </label>
                  <select
                    required
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0] cursor-pointer"
                  >
                    <option value="">--</option>
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Advertising">Advertising</option>
                    <option value="Press / Media">Press / Media</option>
                    <option value="Editorial">Editorial</option>
                    <option value="Technical Support">Technical Support</option>
                    <option value="Subscriptions">Subscriptions</option>
                    <option value="Careers">Careers</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  YOUR QUESTION(S) / INQUIRY DETAIL <span className="text-[#c61830]">*</span>
                </label>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Please enter your detailed query here..."
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1642D0]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#c61830] hover:bg-[#a61226] text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'SUBMITTING...' : 'SUBMIT INQUIRY'}</span>
              </button>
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
