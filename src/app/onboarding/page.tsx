'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Sparkles,
  Building2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Compass,
} from 'lucide-react';

export default function OnboardingPage() {
  const router = useRouter();
  const { activePersona, organizations } = useOrganiceStore();

  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'Artificial Intelligence',
    'Hackathons',
  ]);
  const [institution, setInstitution] = useState(
    activePersona.institutionAffiliation || 'Universitas Nusantara'
  );

  const interestOptions = [
    'Artificial Intelligence',
    'Hackathons & Coding',
    'Robotics & Hardware',
    'Data Science & Olympiads',
    'Environmental Action',
    'Music & Cultural Festivals',
    'Student Government',
    'Volunteering & Charity',
  ];

  const toggleInterest = (item: string) => {
    if (selectedInterests.includes(item)) {
      setSelectedInterests(selectedInterests.filter((i) => i !== item));
    } else {
      setSelectedInterests([...selectedInterests, item]);
    }
  };

  const handleFinish = () => {
    router.push('/feed');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-card space-y-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xl mx-auto shadow-sm">
            O
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Welcome to Organice, {activePersona.name}!
          </h1>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Personalize your feed, discover relevant campus hackathons, and connect with verified student organizations.
          </p>
        </div>

        {/* Step 1: Campus Affiliation */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            1. Your University or Institution
          </label>
          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5">
            <Building2 className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. Universitas Nusantara"
              className="w-full bg-transparent text-xs text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Step 2: Interests selection */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            2. Choose Your Focus Areas & Interests
          </label>
          <div className="flex flex-wrap gap-2">
            {interestOptions.map((opt) => {
              const isSelected = selectedInterests.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleInterest(opt)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isSelected && '✓ '}
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Recommended Orgs to Follow */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            3. Recommended Verified Organizations
          </label>
          <div className="space-y-2">
            {organizations.slice(0, 2).map((org) => (
              <div
                key={org.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between"
              >
                <div className="flex items-center space-x-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={org.logo}
                    alt={org.name}
                    className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block truncate max-w-[200px]">
                      {org.name}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {org.category}
                    </span>
                  </div>
                </div>
                <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Auto-Followed
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={handleFinish}
          className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md transition-colors flex items-center justify-center space-x-2"
        >
          <span>Complete Setup & Enter Feed</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
