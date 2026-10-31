'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  Users,
  Award,
  Sparkles,
  Share2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Star,
  Building2,
} from 'lucide-react';
import { TagChip } from '@/components/ui/TagChip';

export default function EventDetailPage() {
  const params = useParams();
  const eventId = params?.id as string;
  const { events, activePersona, registerForEvent, registerForEventWithRole, reviews, addReview } =
    useOrganiceStore();

  const event = events.find((e) => e.id === eventId);
  const isRegistered = event ? event.registeredUserIds.includes(activePersona.id) : false;

  // States
  const [registerSuccessMsg, setRegisterSuccessMsg] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<'Competitor' | 'Participant' | 'Volunteer'>('Competitor');
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  const eventReviews = event ? reviews.filter((r) => r.eventId === event.id) : [];

  const handleRegister = () => {
    if (!event) return;
    const res = registerForEventWithRole ? registerForEventWithRole(event.id, selectedRole) : registerForEvent(event.id);
    if (res.success) {
      setRegisterSuccessMsg(res.message);
    } else {
      alert(res.message);
    }
  };

  if (!event) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <Calendar className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Event Not Found
        </h1>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The requested event with ID <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">&ldquo;{eventId}&rdquo;</code> could not be found or may have expired.
        </p>
        <div className="pt-2">
          <Link
            href="/events"
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <span>Browse All Competitions & Events</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;

    addReview({
      eventId: event.id,
      eventTitle: event.title,
      organizationId: event.organizerId,
      rating,
      categories: {
        organization: rating,
        communication: rating,
        experience: rating,
        transparency: rating,
      },
      comment,
      isVerifiedParticipant: isRegistered,
    });

    setReviewModalOpen(false);
    setComment('');
  };

  const handleAiSummarize = () => {
    setAiSummary(
      `📌 Quick Event Digest (AI-Generated):\n` +
      `• Focus: 36-hour competitive hackathon building AI prototypes for sustainability.\n` +
      `• Eligibility: Undergraduate students in teams of 2 to 4.\n` +
      `• Key Dates: Registrations close Nov 5, 2026. Kickoff Nov 14, 2026.\n` +
      `• Deliverables: GitHub repository, working demo, and a 3-minute pitch deck.\n` +
      `• Prizes: Rp 75,000,000 total pool + fast-track incubation interviews.`
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Top Banner & Poster */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.posterUrl}
            alt={event.title}
            className="w-full h-64 sm:h-80 object-cover"
          />
          <div className="absolute top-4 left-4 flex gap-2">
            <span className="bg-slate-900/90 text-white text-xs font-bold px-3 py-1 rounded-full backdrop-blur-md">
              {event.category}
            </span>
            <span className="bg-emerald-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
              {event.isOnline ? 'Online' : 'In-Person Event'}
            </span>
          </div>
        </div>

        <div className="p-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                {event.title}
              </h1>

              {/* Organizer Chip */}
              <div className="flex items-center space-x-2 pt-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={event.organizerLogo}
                  alt={event.organizerName}
                  className="w-5 h-5 rounded-md object-cover border border-slate-200"
                />
                <span className="text-xs font-semibold text-slate-800">
                  Organized by {event.organizerName}
                </span>
                {event.isOrganizerVerified && (
                  <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold text-xs bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verified Organizer</span>
                  </span>
                )}
              </div>
            </div>

            {/* Registration Action Card */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full md:w-64 space-y-3">
              <div>
                <span className="text-[11px] text-slate-500 font-medium">Participation Fee</span>
                <p className="text-xl font-bold text-slate-900">
                  {event.fee === 0 ? 'Free of Charge' : `Rp ${event.fee.toLocaleString()}`}
                </p>
              </div>

              {isRegistered ? (
                <div className="space-y-2">
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-semibold flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>You are registered! Ticket confirmed.</span>
                  </div>
                  <button
                    onClick={() => setTicketModalOpen(true)}
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center justify-center space-x-1.5"
                  >
                    <span>View Digital Admission Pass</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Participation Role:
                    </label>
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as any)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Competitor">Competitor (Hackathon/Contest)</option>
                      <option value="Participant">General Participant / Attendee</option>
                      <option value="Volunteer">Volunteer / Campus Crew</option>
                    </select>
                  </div>
                  <button
                    onClick={handleRegister}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
                  >
                    Register Now ({event.registeredCount}/{event.maxParticipants})
                  </button>
                </div>
              )}

              <p className="text-[10px] text-slate-400 text-center">
                Deadline: {event.registrationDeadline}
              </p>
            </div>
          </div>

          {/* Quick Meta Grid */}
          <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
            <div className="flex items-center space-x-2.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Date & Time</span>
                <span className="font-semibold text-slate-800">{event.date} • {event.time}</span>
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Location</span>
                <span className="font-semibold text-slate-800">{event.location}</span>
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <Users className="w-4 h-4 text-emerald-600" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Capacity</span>
                <span className="font-semibold text-slate-800">{event.registeredCount} / {event.maxParticipants} Registered</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content & AI Assistant */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Description Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Event Description & Objectives
              </h2>
              <button
                onClick={handleAiSummarize}
                className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-lg flex items-center space-x-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Summarize with AI</span>
              </button>
            </div>

            {aiSummary && (
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 whitespace-pre-line leading-relaxed">
                {aiSummary}
              </div>
            )}

            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {event.description}
            </p>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
              {event.tags && event.tags.map((t) => (
                <TagChip key={t} tag={t} size="sm" />
              ))}
            </div>
          </div>

          {/* Post-Event Participant Reviews (Section 8) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Participant Reviews ({eventReviews.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reviews submitted by registered attendees
                </p>
              </div>

              <button
                onClick={() => setReviewModalOpen(true)}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
              >
                + Write a Review
              </button>
            </div>

            <div className="space-y-3">
              {eventReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rev.userAvatar}
                        alt={rev.userName}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span className="text-xs font-bold text-slate-900">
                        {rev.userName}
                      </span>
                      {rev.isVerifiedParticipant && (
                        <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Verified Participant</span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-amber-500">
                      ★ {rev.rating} / 5.0
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">"{rev.comment}"</p>
                  <span className="text-[10px] text-slate-400 block">{rev.createdAt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              About the Organizer
            </h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.organizerLogo}
              alt={event.organizerName}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200"
            />
            <p className="text-xs font-bold text-slate-900">{event.organizerName}</p>
            <p className="text-xs text-slate-500">
              Verified university club specializing in developer incubators and regional hackathons.
            </p>
            <Link
              href={`/org/tech-innovators`}
              className="block text-xs font-semibold text-emerald-700 hover:underline pt-2 border-t border-slate-100"
            >
              View Full Organization Profile &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Digital Admission Pass Modal */}
      {ticketModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200">
            {/* Ticket Header */}
            <div className="bg-slate-900 text-white p-5 text-center relative">
              <button
                onClick={() => setTicketModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                ✕
              </button>
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold mx-auto mb-2 text-sm">
                O
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 block">
                Official Event Admission Pass
              </span>
              <h4 className="font-bold text-sm text-white mt-1 leading-snug">
                {event.title}
              </h4>
            </div>

            {/* Ticket Body */}
            <div className="p-6 space-y-4">
              <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePersona.avatar}
                  alt={activePersona.name}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {activePersona.name}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Ticket ID: #ORG-TKT-2026-8821
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 border-t border-b border-slate-100 py-3">
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase font-semibold">Date</span>
                  <span className="font-semibold text-slate-800">{event.date}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase font-semibold">Time</span>
                  <span className="font-semibold text-slate-800">{event.time}</span>
                </div>
                <div className="col-span-2 pt-1">
                  <span className="text-[10px] text-slate-400 block uppercase font-semibold">Venue</span>
                  <span className="font-semibold text-slate-800">{event.location}</span>
                </div>
              </div>

              {/* QR Code Pass */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <svg
                  viewBox="0 0 100 100"
                  className="w-24 h-24 mx-auto"
                  fill="#0F172A"
                >
                  <rect width="100" height="100" fill="white" />
                  <rect x="5" y="5" width="25" height="25" fill="#0F172A" />
                  <rect x="9" y="9" width="17" height="17" fill="white" />
                  <rect x="13" y="13" width="9" height="9" fill="#0F172A" />

                  <rect x="70" y="5" width="25" height="25" fill="#0F172A" />
                  <rect x="74" y="9" width="17" height="17" fill="white" />
                  <rect x="78" y="13" width="9" height="9" fill="#0F172A" />

                  <rect x="5" y="70" width="25" height="25" fill="#0F172A" />
                  <rect x="9" y="74" width="17" height="17" fill="white" />
                  <rect x="13" y="78" width="9" height="9" fill="#0F172A" />

                  <rect x="35" y="10" width="6" height="6" fill="#0F172A" />
                  <rect x="45" y="25" width="10" height="6" fill="#0F172A" />
                  <rect x="15" y="40" width="6" height="12" fill="#0F172A" />
                  <rect x="40" y="40" width="20" height="20" fill="#059669" rx="3" />
                  <rect x="75" y="45" width="8" height="8" fill="#0F172A" />
                  <rect x="45" y="75" width="15" height="6" fill="#0F172A" />
                  <rect x="75" y="75" width="12" height="12" fill="#0F172A" />
                </svg>
                <p className="text-[10px] text-slate-400 font-mono mt-1">
                  Present this QR at Entrance Gate
                </p>
              </div>

              <button
                onClick={() => {
                  alert('Admission Pass downloaded to device!');
                  setTicketModalOpen(false);
                }}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
              >
                Save Ticket Pass
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Submission Modal */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Submit Participant Review
              </h3>
              <button
                onClick={() => setReviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Overall Rating (1 - 5 Stars)
                </label>
                <div className="flex space-x-2 text-2xl cursor-pointer">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      onClick={() => setRating(star)}
                      className={star <= rating ? 'text-amber-400' : 'text-slate-200'}
                    >
                      ★
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Feedback & Experience
                </label>
                <textarea
                  required
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details regarding organization, mentorship, and transparency..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="p-2.5 rounded-lg bg-slate-100 text-[11px] text-slate-600 flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>
                  {isRegistered
                    ? 'Your review will be badged as a Verified Participant!'
                    : 'Unregistered user feedback will be flagged as unverified.'}
                </span>
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
              >
                Submit Review
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
