'use client';

import React, { useEffect, useState } from 'react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface LeadershipSection {
  id: number;
  name: string;
  display_order: number;
}

interface LeadershipMember {
  id: number;
  name: string;
  position: string;
  section_id: number;
  image_url: string;
  display_order: number;
}

export default function LeadershipPage() {
  const [sections, setSections] = useState<LeadershipSection[]>([]);
  const [members, setMembers] = useState<LeadershipMember[]>([]);
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/leadership')
      .then((res) => res.json())
      .then((data) => {
        setSections(Array.isArray(data?.sections) ? data.sections : []);
        setMembers(Array.isArray(data?.members) ? data.members : []);
      })
      .catch(() => {
        setSections([]);
        setMembers([]);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const toggleSection = (sectionId: number) => {
    setCollapsedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#020618]">
      <Header />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="mb-8">
          <span className="inline-block px-2 py-0.5 border border-slate-200 text-[9.5px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            OUR LEADERSHIP
          </span>
          <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#020618] my-0">
            Our Team
          </h1>
        </div>

        {isLoading ? (
          <div className="py-12 text-xs text-slate-400">Loading leadership team...</div>
        ) : (
          <div className="space-y-10">
            {sections.map((section) => {
              const sectionMembers = members.filter((m) => Number(m.section_id) === Number(section.id));
              if (sectionMembers.length === 0) return null;
              const isCollapsed = !!collapsedSections[section.id];

              return (
                <section key={section.id}>
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className="inline-flex items-center gap-2 text-left group cursor-pointer mb-5"
                  >
                    <span className="w-0.5 h-4 bg-slate-800 inline-block" />
                    <h2 className="font-serif font-bold text-base sm:text-lg text-[#020618] my-0">
                      {section.name}
                    </h2>
                    <span className="w-4 h-4 rounded-xs bg-slate-600 text-white inline-flex items-center justify-center">
                      {isCollapsed ? (
                        <ChevronRight className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                      {sectionMembers.map((member) => (
                        <div key={member.id} className="group">
                          <div className="w-full aspect-[4/5] bg-slate-100 overflow-hidden mb-2.5 border border-slate-200/70">
                            {member.image_url ? (
                              <img
                                src={member.image_url}
                                alt={member.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                                No Photo
                              </div>
                            )}
                          </div>
                          <div className="font-sans font-bold text-xs text-[#020618]">
                            {member.name}
                          </div>
                          {member.position && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {member.position}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
