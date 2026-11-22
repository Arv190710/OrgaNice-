'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { isOrganizationFollowedBy } from '@/lib/relationships';
import {
  CheckCircle2,
  ArrowRight,
  GraduationCap,
  Heart,
  Users,
  Sparkles,
} from 'lucide-react';

const INTEREST_OPTIONS = [
  'Technology & AI',
  'Robotics & IoT',
  'Environmental Sustainability',
  'Music & Performing Arts',
  'Social Impact & Volunteering',
  'Sports & Athletics',
  'Entrepreneurship & Case Study',
  'Photography & Film',
];

export default function OnboardingPage() {
  const router = useRouter();
  const {
    activePersona,
    organizations,
    updateProfile,
    followOrganization,
    unfollowOrganization,
    follows,
  } = useOrganiceStore();

  const [step, setStep] = useState(1);
  const [university, setUniversity] = useState(
    activePersona.institutionAffiliation || 'Nusantara Institute of Technology'
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    activePersona.skills && activePersona.skills.length > 0
      ? activePersona.skills
      : ['Technology & AI', 'Environmental Sustainability']
  );

  const toggleInterest = (item: string) => {
    setSelectedInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleContinueFromStep1 = () => {
    if (university.trim()) {
      updateProfile(activePersona.id, {
        institutionAffiliation: university.trim(),
      });
    }
    setStep(2);
  };

  const handleContinueFromStep2 = () => {
    updateProfile(activePersona.id, {
      skills: selectedInterests,
      eventPreferences: selectedInterests,
    });
    setStep(3);
  };

  const handleFinish = () => {
    updateProfile(activePersona.id, {
      institutionAffiliation: university.trim() || activePersona.institutionAffiliation,
      skills: selectedInterests,
      eventPreferences: selectedInterests,
    });
    router.push('/feed');
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-8 shadow-subtle space-y-6">
        {/* Progress Indicator */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all ${
                  step >= s ? 'w-8 bg-emerald-700' : 'w-4 bg-slate-200'
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Step {step} of 3
          </span>
        </div>

        {/* Step 1: University Affiliation */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Confirm Your Institution Affiliation
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Welcome, <strong>{activePersona.name}</strong>! Linking your academic
              institution helps surface verified campus clubs, student competitions,
              and faculty-approved events.
            </p>

            <div>
              <label
                htmlFor="onboarding-institution-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                University / Institution Name
              </label>
              <input
                id="onboarding-institution-input"
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
              />
            </div>

            <button
              type="button"
              onClick={handleContinueFromStep1}
              className="w-full py-3 bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
            >
              <span>Save & Continue to Interests</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Interests Selection */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Heart className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Select Your Campus Interests & Skills
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Your selected topics personalize your profile skills and event recommendations.
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = selectedInterests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center space-x-1.5 ${
                      active
                        ? 'bg-emerald-950 text-white border-emerald-950 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex space-x-3 pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleContinueFromStep2}
                className="flex-1 py-2.5 bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
              >
                <span>Save Interests & Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Follow Organizations & Finish */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Follow Campus Organizations
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Follow organizations to see their announcements and events in your Following feed.
            </p>

            <div className="space-y-2.5 pt-1">
              {organizations.map((org) => {
                const isFollowed = isOrganizationFollowedBy(follows, activePersona.id, org.id);
                return (
                  <div
                    key={org.id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 flex items-center space-x-1">
                        <span className="truncate">{org.name}</span>
                        {org.verifiedStatus === 'VERIFIED' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {org.category} • {org.verificationBadgeLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        isFollowed
                          ? unfollowOrganization(org.id)
                          : followOrganization(org.id)
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                        isFollowed
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-emerald-950 text-white hover:bg-emerald-900'
                      }`}
                    >
                      {isFollowed ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex space-x-3 pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="flex-1 py-3 bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Complete Setup & Enter Feed</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
