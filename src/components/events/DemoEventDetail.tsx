'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useEffect } from 'react';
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
import { Dialog } from '@/components/ui/Dialog';
import { useCurrentTime } from '@/components/layout/Clock';
import { getDemoRegistrationRoles, isDemoRegistrationClosed, type DemoRegistrationRole } from '@/lib/demo-event-participation';

export default function DemoEventDetail() {
  const params = useParams();
  const eventId = params?.id as string;
  const ready = useOrganiceStore(state => state._hasHydrated);
  const personaId = useOrganiceStore(state => state.activePersona.id);
  if (!ready) return <p role="status" className="p-8 text-sm text-slate-600">Loading event details…</p>;
  return <DemoEventDetailContent key={`${eventId}:${personaId}`} eventId={eventId}/>;
}

function DemoEventDetailContent({ eventId }: { eventId: string }) {
  const now = useCurrentTime();
  const {
    events,
    organizations,
    eventParticipations,
    activePersona,
    registerForEventWithRole,
    withdrawFromEvent,
    reviews,
    addReview,
    incrementEventViews,
  } = useOrganiceStore();

  useEffect(() => { incrementEventViews(eventId); }, [eventId, incrementEventViews]);

  const event = events.find((e) => e.id === eventId);
  const organizerOrg = event
    ? organizations.find((o) => o.id === event.organizerId)
    : undefined;
  const participationRecord = event
    ? (eventParticipations || []).find(
        (ep) => ep.eventId === event.id && ep.userId === activePersona.id
      )
    : undefined;
  const isRegistered = participationRecord ? !['WITHDRAWN','CANCELLED'].includes(participationRecord.status) : Boolean(event?.registeredUserIds.includes(activePersona.id));
  const offeredRoles = event ? getDemoRegistrationRoles(event) : [];
  const registrationClosed = !event || isDemoRegistrationClosed(event.registrationDeadline, now);
  const canReview = participationRecord?.status === 'COMPLETED' && !reviews.some(review => review.eventId === eventId && review.userId === activePersona.id);

  // States
  const [registerFeedback, setRegisterFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedRole, setSelectedRole] = useState<DemoRegistrationRole>(offeredRoles[0] || 'Participant');
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketSaved, setTicketSaved] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState('');

  const eventReviews = event ? reviews.filter((r) => r.eventId === event.id) : [];

  const handleRegister = () => {
    if (!event) return;
    const res = registerForEventWithRole(event.id, selectedRole);
    setRegisterFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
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
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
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

    const result = addReview({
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
      isVerifiedParticipant: false,
    });
    if (!result.success) { setReviewError(result.message); return; }
    setReviewError('');
    setReviewModalOpen(false);
    setComment('');
  };

  const downloadDemoPass = () => {
    const contents = `Demo participation record\nThis sample record does not grant admission or confirm payment.\n\nEvent: ${event.title}\nParticipant: ${activePersona.name}\nRole: ${participationRecord?.role || 'Participant'}\nDate: ${event.date}\nTime: ${event.time} WIB\nLocation: ${event.location}\n`;
    const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'organice-demo-pass.txt';
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); setTicketSaved(true);
  };

  const handleAiSummarize = () => {
    setAiSummary(
      `Event Brief:\n` +
        `• Title: ${event.title} (${event.category})\n` +
        `• Organizer: ${event.organizerName}\n` +
        `• Schedule & Venue: ${event.date} at ${event.time} · ${event.location}\n` +
        `• Registration Deadline: ${event.registrationDeadline}\n` +
        `• Entry Fee: ${event.fee === 0 ? 'Free of charge' : `Rp ${event.fee.toLocaleString('id-ID')}`}`
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Top Banner & Poster */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        <div className="relative">
          { }
          <MediaImage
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
              <div className="flex items-center space-x-2 pt-1 flex-wrap gap-y-1">
                { }
                <MediaImage
                  src={event.organizerLogo}
                  alt={event.organizerName}
                  className="w-5 h-5 rounded-md object-cover border border-slate-200"
                />
                <Link
                  href={`/org/${organizerOrg?.slug || event.organizerId}`}
                  className="text-xs font-semibold text-slate-800 hover:text-emerald-800 transition-colors"
                >
                  Organized by {event.organizerName}
                </Link>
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
                  {event.fee === 0 ? 'Free of Charge' : `Rp ${event.fee.toLocaleString('id-ID')}`}
                </p>
              </div>

              {registerFeedback && (
                <div role="status"
                  className={`p-2 rounded-lg text-[11px] font-medium border ${
                    registerFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {registerFeedback.text}
                </div>
              )}

              {isRegistered ? (
                <div className="space-y-2">
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-semibold flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>
                      Registered{participationRecord ? ` as ${participationRecord.role}` : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setTicketSaved(false);
                      setTicketModalOpen(true);
                    }}
                    className="w-full py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center justify-center space-x-1.5"
                  >
                    <span>View demo participation pass</span>
                  </button>
                  {participationRecord?.status === 'UPCOMING' && <button type="button" onClick={() => { const result = withdrawFromEvent(event.id); setRegisterFeedback({ type: result.success ? 'success' : 'error', text: result.message }); }} className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Withdraw registration</button>}
                </div>
              ) : registrationClosed || event.registeredCount >= event.maxParticipants || offeredRoles.length === 0 ? <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{registrationClosed ? 'Registration has closed.' : offeredRoles.length === 0 ? 'Registration is not offered for this event.' : 'This event has reached capacity.'}</p> : (
                <div className="space-y-2.5">
                  <div>
                    <label htmlFor="demo-participation-role" className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Participation Role:
                    </label>
                    <select
                      id="demo-participation-role"
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as DemoRegistrationRole)}
                      className="min-h-11 w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-800 focus:border-emerald-500"
                    >
                      {offeredRoles.map(role => <option key={role} value={role}>{role}</option>)}
                    </select>
                  </div>
                  <button
                    onClick={handleRegister}
                    className="w-full py-2.5 bg-emerald-950 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
                  >
                    Register ({event.registeredCount}/{event.maxParticipants})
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

      {/* Main Content & Summary */}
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
                <span>Quick Brief</span>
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

          {/* Post-Event Participant Reviews */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Participant Reviews ({eventReviews.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Completed participants can submit one review per event.
                </p>
              </div>

              <button
                disabled={!canReview}
                onClick={() => setReviewModalOpen(true)}
                className="min-h-11 px-3 py-1.5 bg-emerald-950 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
              >
                Write a Review
              </button>
            </div>
            {!canReview && <p className="mb-4 text-sm text-slate-600">{reviews.some(review => review.eventId === event.id && review.userId === activePersona.id) ? 'You have already reviewed this event.' : 'Reviews open after your participation is marked completed.'}</p>}

            <div className="space-y-3">
              {eventReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      { }
                      <MediaImage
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
                  <p className="text-xs text-slate-700">&ldquo;{rev.comment}&rdquo;</p>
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
            { }
            <MediaImage
              src={event.organizerLogo}
              alt={event.organizerName}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200"
            />
            <p className="text-xs font-bold text-slate-900">{event.organizerName}</p>
            <p className="text-xs text-slate-500 leading-relaxed">
              {organizerOrg?.description ||
                'Campus organization hosting verified academic, competitive, and community initiatives.'}
            </p>
            <Link
              href={`/org/${organizerOrg?.slug || event.organizerId}`}
              className="block text-xs font-semibold text-emerald-700 hover:underline pt-2 border-t border-slate-100"
            >
              View Full Organization Profile &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Digital Admission Pass Modal */}
      <Dialog open={ticketModalOpen} onClose={() => setTicketModalOpen(false)} title="Demo participation pass">
          <div className="bg-white rounded-3xl w-full overflow-hidden shadow-2xl border border-slate-200">
            {/* Ticket Header */}
            <div className="bg-slate-900 text-white p-5 text-center relative">
              <button
                aria-label="Close demo pass"
                onClick={() => setTicketModalOpen(false)}
                className="absolute top-2 right-2 min-h-11 min-w-11 text-slate-300 hover:text-white"
              >
                ✕
              </button>
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold mx-auto mb-2 text-sm">
                O
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 block">
                Demo Participation Record
              </span>
              <h4 className="font-bold text-sm text-white mt-1 leading-snug">
                {event.title}
              </h4>
            </div>

            {/* Ticket Body */}
            <div className="p-6 space-y-4">
              <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                { }
                <MediaImage
                  src={activePersona.avatar}
                  alt={activePersona.name}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {activePersona.name}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Role: {participationRecord?.role || 'Participant'}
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
                  aria-hidden="true"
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
                  Demo illustration. Not a check-in code.
                </p>
              </div>

              {ticketSaved && (
                <p role="status" className="text-center text-xs font-semibold text-emerald-700">
                  Demo record downloaded. It does not grant admission or confirm payment.
                </p>
              )}

              <button
                onClick={downloadDemoPass}
                className="w-full py-2.5 bg-emerald-950 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
              >
                Download demo pass
              </button>
            </div>
          </div>
      </Dialog>

      {/* Review Submission Modal */}
      <Dialog open={reviewModalOpen} onClose={() => setReviewModalOpen(false)} title="Submit participant review">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Submit Participant Review
              </h3>
              <button
                aria-label="Close review"
                onClick={() => setReviewModalOpen(false)}
                className="min-h-11 min-w-11 text-slate-600 hover:text-slate-900"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <fieldset>
                <legend className="block text-xs font-semibold text-slate-700 mb-1">
                  Overall Rating (1 - 5 Stars)
                </legend>
                <div className="flex space-x-2 text-2xl cursor-pointer">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button type="button"
                      key={star}
                      aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                      aria-pressed={rating === star}
                      onClick={() => setRating(star)}
                      className={`min-h-11 min-w-11 rounded-lg ${star <= rating ? 'text-amber-700' : 'text-slate-500'}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <label htmlFor="demo-review-comment" className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Feedback & Experience
                </label>
                <textarea
                  id="demo-review-comment"
                  required
                  maxLength={3000}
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
                  Completed participation is checked before your review is saved.
                </span>
              </div>
              {reviewError && <p role="alert" className="text-sm text-red-700">{reviewError}</p>}

              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
              >
                Submit Review
              </button>
            </form>
          </div>
      </Dialog>
    </div>
  );
}
