'use client';

import React, { useState } from 'react';
import { useOrganiceStore } from '@/lib/store';
import {
  Settings,
  ShieldCheck,
  User,
  Bell,
  Lock,
  Globe,
  CheckCircle2,
  Building2,
} from 'lucide-react';

export default function SettingsPage() {
  const { activePersona } = useOrganiceStore();

  const [name, setName] = useState(activePersona.name);
  const [bio, setBio] = useState(activePersona.bio);
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [publicProfile, setPublicProfile] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Settings & Account Preferences
        </h1>
        <p className="text-xs text-slate-500">
          Manage identity, privacy visibility, and notification preferences
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-6">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Identity Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Personal Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Assigned Role
                </label>
                <input
                  type="text"
                  disabled
                  value={`${activePersona.roleTitle} (${activePersona.role})`}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg p-2 text-xs text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bio & Interests
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Privacy & Visibility */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Privacy & Networking Permissions
            </h3>

            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">Public Profile Visibility</p>
                <p className="text-[11px] text-slate-500">Allow sponsors and organizers to view your past attended events</p>
              </div>
              <input
                type="checkbox"
                checked={publicProfile}
                onChange={(e) => setPublicProfile(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">Email Notification Digests</p>
                <p className="text-[11px] text-slate-500">Receive reminders for upcoming registered hackathon deadlines</p>
              </div>
              <input
                type="checkbox"
                checked={emailNotifs}
                onChange={(e) => setEmailNotifs(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            {savedSuccess ? (
              <span className="text-xs text-emerald-700 font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Preferences saved successfully!</span>
              </span>
            ) : <span />}

            <button
              type="submit"
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
