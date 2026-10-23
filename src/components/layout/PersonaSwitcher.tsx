'use client';

import React, { useState } from 'react';
import { useOrganiceStore } from '@/lib/store';
import { ShieldCheck, UserCheck, ChevronDown, Check, Sparkles, Building2, Wallet } from 'lucide-react';

export const PersonaSwitcher: React.FC = () => {
  const { activePersona, personas, setActivePersona } = useOrganiceStore();
  const [isOpen, setIsOpen] = useState(false);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return { label: 'Platform Admin', color: 'bg-rose-100 text-rose-800 border-rose-200' };
      case 'INSTITUTION_ADMIN':
        return { label: 'Institution Admin', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'ORG_OWNER':
        return { label: 'Club Owner', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'TREASURER':
        return { label: 'Treasurer', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      default:
        return { label: 'Student / User', color: 'bg-blue-100 text-blue-800 border-blue-200' };
    }
  };

  const currentBadge = getRoleBadge(activePersona.role);

  return (
    <div className="relative z-50">
      <div className="bg-slate-900 text-white text-xs px-3 py-1.5 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            RBAC Simulation Engine
          </span>
          <span className="hidden sm:inline text-slate-400">
            Active Persona:
          </span>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center space-x-1.5 font-medium text-white hover:text-emerald-400 transition-colors bg-slate-800/80 hover:bg-slate-800 px-2.5 py-1 rounded-md border border-slate-700"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePersona.avatar}
              alt={activePersona.name}
              className="w-4 h-4 rounded-full object-cover"
            />
            <span className="font-semibold">{activePersona.name}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded border font-medium ${currentBadge.color}`}>
              {currentBadge.label}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>

        <div className="flex items-center space-x-3 text-slate-400 text-[11px]">
          <span className="hidden md:inline-flex items-center space-x-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Role-Based Views Active</span>
          </span>
          {activePersona.organizationName && (
            <span className="hidden lg:inline-flex items-center space-x-1 text-slate-300">
              <Building2 className="w-3 h-3 text-slate-400" />
              <span>{activePersona.organizationName}</span>
            </span>
          )}
        </div>
      </div>

      {/* Switcher Dropdown */}
      {isOpen && (
        <div className="absolute left-4 top-10 w-80 bg-white rounded-lg shadow-xl border border-slate-200 py-2 z-50 text-slate-900 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-3 py-1.5 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-700">Switch Evaluation Role</p>
            <p className="text-[11px] text-slate-500">
              Instantly toggle permissions, navigation tabs, and actions
            </p>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {personas.map((persona) => {
              const badge = getRoleBadge(persona.role);
              const isSelected = persona.id === activePersona.id;

              return (
                <button
                  key={persona.id}
                  onClick={() => {
                    setActivePersona(persona.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 flex items-start space-x-2.5 hover:bg-slate-50 transition-colors ${
                    isSelected ? 'bg-emerald-50/60' : ''
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={persona.avatar}
                    alt={persona.name}
                    className="w-8 h-8 rounded-full object-cover mt-0.5 border border-slate-200"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {persona.name}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${badge.color}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{persona.roleTitle}</p>
                    {persona.organizationName && (
                      <p className="text-[10px] text-emerald-700 font-medium truncate mt-0.5">
                        {persona.organizationName}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-emerald-600 self-center flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
