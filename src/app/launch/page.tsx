'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Share2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Copy,
  Check,
  Smartphone,
  Monitor,
  Tablet,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Eye,
  Globe,
  RefreshCw,
  Flame,
  ArrowRight,
  ExternalLink,
  Layers,
  Award,
  Wallet,
  Users,
  Calendar,
  Building2,
  SlidersHorizontal,
  ThumbsUp,
  X,
  Volume2,
  Compass,
} from 'lucide-react';
import { useOrganiceStore } from '@/lib/store';

export default function LaunchPreviewPage() {
  const { organizations, events, campaigns } = useOrganiceStore();

  // Mode state: 'social' (Instagram Launch) | 'platform' (Instant Browser Preview)
  const [activeTab, setActiveTab] = useState<'social' | 'platform'>('social');
  
  // Social mode sub-tabs: 'carousel' | 'story' | 'profile'
  const [socialFormat, setSocialFormat] = useState<'carousel' | 'story' | 'profile'>('carousel');
  
  // Device frame: 'iphone' | 'borderless' | 'grid'
  const [deviceFrame, setDeviceFrame] = useState<'iphone' | 'borderless' | 'grid'>('iphone');

  // Carousel slide index (0 to 3)
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(4892);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedHashtags, setCopiedHashtags] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Comments state
  const [comments, setComments] = useState([
    { id: 1, user: 'budi_robotics', text: 'Akhirnya ada platform yang tracking dana lomba transparan gini! 🔥', time: '1h' },
    { id: 2, user: 'clara_bem_ui', text: 'Proses verifikasi SK Ormawa-nya cepet banget ga min? Mau daftarin BEM kita.', time: '45m' },
    { id: 3, user: 'techfest_id', text: 'Hackathon kami udah listing di sini, UI-nya super clean! 🚀', time: '20m' },
  ]);
  const [newComment, setNewComment] = useState('');
  const [showCommentsModal, setShowCommentsModal] = useState(false);

  // Story state
  const [storyProgress, setStoryProgress] = useState(0);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [pollVoted, setPollVoted] = useState<number | null>(null);

  // Platform browser preview state
  const [platformRoute, setPlatformRoute] = useState('/feed');
  const [browserViewport, setBrowserViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [browserRefreshKey, setBrowserRefreshKey] = useState(0);

  // Autoplay carousel slides
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && socialFormat === 'carousel') {
      timer = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % 4);
      }, 3500);
    }
    return () => clearInterval(timer);
  }, [isPlaying, socialFormat]);

  // Story progress timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (socialFormat === 'story') {
      interval = setInterval(() => {
        setStoryProgress((prev) => {
          if (prev >= 100) {
            setActiveStoryIndex((curr) => (curr + 1) % 3);
            return 0;
          }
          return prev + 2;
        });
      }, 80);
    }
    return () => clearInterval(interval);
  }, [socialFormat, activeStoryIndex]);

  // Double tap to like handler
  const handleDoubleTap = () => {
    if (!isLiked) {
      setIsLiked(true);
      setLikeCount((c) => c + 1);
    }
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 900);
  };

  const handleToggleLike = () => {
    if (isLiked) {
      setIsLiked(false);
      setLikeCount((c) => c - 1);
    } else {
      setIsLiked(true);
      setLikeCount((c) => c + 1);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setComments([
      ...comments,
      { id: Date.now(), user: 'you_official', text: newComment.trim(), time: 'Just now' },
    ]);
    setNewComment('');
  };

  const launchCaptionText = `🚀 IT'S OFFICIAL: Organice v1.0 is Live! 🌐🏛️\n\nWhere student ambition meets institutional trust. Organice is the all-in-one ecosystem uniting universities, student councils, clubs, and sponsors across the country.\n\n✨ What makes Organice game-changing:\n🛡️ Verified Institutional Letterhead Badges\n📊 Dual-Tracking Audit-Grade Financial Ledgers\n🏆 120+ Inter-Campus Hackathons & Contests\n🤝 Transparent Sponsor Grants & Student Onboarding\n\nClaim your organization or discover upcoming campus events today.\n👉 Link in bio or visit: organice.app`;

  const hashtagString = `#Organice #CampusGovernance #StudentAmbition #EdTech #FinTech #TransparentLedgers #UniversityTech #StudentClubs #Hackathon2026`;

  const copyToClipboard = (text: string, type: 'caption' | 'hashtags' | 'url') => {
    navigator.clipboard.writeText(text);
    if (type === 'caption') {
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } else if (type === 'hashtags') {
      setCopiedHashtags(true);
      setTimeout(() => setCopiedHashtags(false), 2000);
    } else {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white">
      {/* Top Launch Control Bar */}
      <header className="sticky top-0 z-50 bg-slate-900/90 backdrop-blur-xl border-b border-slate-800 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center space-x-3">
          <Link href="/" className="flex items-center space-x-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-extrabold shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              O
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm tracking-tight text-white">Organice</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  Insta Launch Studio
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">Live Browser Preview & Social Launch Campaign Hub</p>
            </div>
          </Link>
        </div>

        {/* Primary Viewport Switcher Tabs */}
        <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 shadow-inner">
          <button
            onClick={() => setActiveTab('social')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'social'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Instagram className="w-3.5 h-3.5" />
            <span>Instagram Launch Preview</span>
          </button>
          <button
            onClick={() => setActiveTab('platform')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'platform'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Instant Platform Browser</span>
          </button>
        </div>

        {/* Direct Action Links */}
        <div className="flex items-center space-x-2">
          <Link
            href="/feed"
            className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-slate-400" />
            <span>Open Feed</span>
          </Link>
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-sm shadow-emerald-600/30 transition-all hover:scale-[1.02]"
          >
            <span>Launch App</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Studio Canvas */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {activeTab === 'social' ? (
          /* ========================================================================= */
          /* SECTION A: INSTAGRAM LAUNCH CAMPAIGN PREVIEW                             */
          /* ========================================================================= */
          <div className="flex-1 flex flex-col xl:flex-row overflow-y-auto">
            {/* Interactive Preview Canvas */}
            <div className="flex-1 p-4 sm:p-8 flex flex-col items-center justify-center bg-radial-gradient from-slate-900 via-slate-950 to-slate-950 relative min-h-[700px]">
              {/* Background ambient glow */}
              <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

              {/* Sub-format Switcher (Feed Carousel vs Story vs Profile) */}
              <div className="z-10 mb-6 flex flex-wrap items-center justify-center gap-2 bg-slate-900/80 p-1.5 rounded-2xl border border-slate-800 backdrop-blur-md shadow-lg">
                <button
                  onClick={() => setSocialFormat('carousel')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                    socialFormat === 'carousel'
                      ? 'bg-slate-700 text-white shadow-sm border border-slate-600'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Feed Carousel (4:5)</span>
                </button>
                <button
                  onClick={() => setSocialFormat('story')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                    socialFormat === 'story'
                      ? 'bg-slate-700 text-white shadow-sm border border-slate-600'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>Story & Reels (9:16)</span>
                </button>
                <button
                  onClick={() => setSocialFormat('profile')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                    socialFormat === 'profile'
                      ? 'bg-slate-700 text-white shadow-sm border border-slate-600'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-teal-400" />
                  <span>Profile & Bio Grid</span>
                </button>

                {/* Frame Style toggle */}
                <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />
                <div className="hidden sm:flex items-center space-x-1 text-slate-400 text-xs font-medium">
                  <button
                    onClick={() => setDeviceFrame('iphone')}
                    className={`p-1.5 rounded-lg transition-colors ${
                      deviceFrame === 'iphone' ? 'bg-slate-700 text-white' : 'hover:text-white'
                    }`}
                    title="Phone Frame"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeviceFrame('borderless')}
                    className={`p-1.5 rounded-lg transition-colors ${
                      deviceFrame === 'borderless' ? 'bg-slate-700 text-white' : 'hover:text-white'
                    }`}
                    title="Clean Borderless"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {socialFormat === 'carousel' && (
                    <button
                      onClick={() => setDeviceFrame('grid')}
                      className={`p-1.5 rounded-lg transition-colors ${
                        deviceFrame === 'grid' ? 'bg-slate-700 text-white' : 'hover:text-white'
                      }`}
                      title="All 4 Slides Grid"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* SUB-FORMAT 1: FEED CAROUSEL VIEW                             */}
              {/* ------------------------------------------------------------- */}
              {socialFormat === 'carousel' && deviceFrame !== 'grid' && (
                <div
                  className={`w-full max-w-[410px] transition-all duration-300 relative ${
                    deviceFrame === 'iphone'
                      ? 'rounded-[3rem] p-3.5 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 ring-1 ring-slate-600 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)]'
                      : 'rounded-2xl border border-slate-800 bg-black shadow-2xl p-0'
                  }`}
                >
                  {/* Phone Chassis Features (Dynamic Island & Hardware) */}
                  {deviceFrame === 'iphone' && (
                    <>
                      {/* Dynamic Island */}
                      <div className="absolute top-6 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-30 flex items-center justify-between px-2.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800" />
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                      </div>
                      {/* Speaker Slit */}
                      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-12 h-1 bg-slate-700 rounded-full z-20" />
                    </>
                  )}

                  {/* Inner Screen Surface */}
                  <div className="bg-black text-white rounded-[2.3rem] overflow-hidden flex flex-col border border-slate-800/80 select-none">
                    {/* Status Bar */}
                    <div className="h-10 px-6 flex items-center justify-between text-xs text-slate-300 font-semibold pt-1">
                      <span>9:41</span>
                      <div className="flex items-center space-x-1.5 text-[10px]">
                        <span>5G</span>
                        <div className="w-4 h-2.5 border border-slate-300 rounded-sm p-0.5 flex items-center">
                          <div className="w-full h-full bg-slate-200 rounded-[1px]" />
                        </div>
                      </div>
                    </div>

                    {/* Instagram Post Header */}
                    <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-slate-900 bg-black">
                      <div className="flex items-center space-x-2.5">
                        {/* Avatar with Story Ring */}
                        <div className="p-0.5 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-emerald-500">
                          <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center text-white font-bold text-xs ring-2 ring-black">
                            O
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center space-x-1">
                            <span className="text-xs font-bold text-white tracking-tight">organice.platform</span>
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500" />
                          </div>
                          <span className="text-[10px] text-slate-400">Universities & Student Ecosystems</span>
                        </div>
                      </div>
                      <button className="text-slate-400 hover:text-white px-2 py-1">•••</button>
                    </div>

                    {/* Interactive Carousel Slides Container */}
                    <div
                      onDoubleClick={handleDoubleTap}
                      className="relative w-full aspect-[4/5] bg-slate-900 overflow-hidden cursor-pointer group"
                    >
                      {/* Heart Burst Animation */}
                      {showHeartBurst && (
                        <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none animate-in zoom-in-50 fade-in duration-200">
                          <Heart className="w-24 h-24 text-rose-500 fill-rose-500 drop-shadow-2xl animate-bounce" />
                        </div>
                      )}

                      {/* SLIDE 1: Official Launch Reveal */}
                      {currentSlide === 0 && (
                        <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white relative">
                          <div className="absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
                          
                          <div className="relative z-10 flex items-center justify-between">
                            <span className="text-[11px] font-bold tracking-widest text-emerald-400 uppercase bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-500/30">
                              Official Launch v1.0
                            </span>
                            <div className="w-6 h-6 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-extrabold text-xs shadow-md">
                              O
                            </div>
                          </div>

                          <div className="relative z-10 space-y-3 my-auto">
                            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-300 text-[11px]">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Institutional Trust Platform</span>
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                              Where Student Ambition Meets{' '}
                              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                                Institutional Trust.
                              </span>
                            </h2>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              One unified ecosystem for university councils, clubs, hackathons, and sponsors with 100% transparent ledgers.
                            </p>
                          </div>

                          <div className="relative z-10 p-3 rounded-xl bg-slate-900/90 border border-slate-800 backdrop-blur-md flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                              <span className="text-xs font-semibold text-slate-200">organice.app</span>
                            </div>
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center">
                              Swipe Next &rarr;
                            </span>
                          </div>
                        </div>
                      )}

                      {/* SLIDE 2: Transparent Financial Dual-Tracking */}
                      {currentSlide === 1 && (
                        <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-white relative">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold tracking-widest text-teal-400 uppercase bg-teal-950/80 px-2.5 py-1 rounded-full border border-teal-500/30">
                              Feature 01: Audit Integrity
                            </span>
                            <span className="text-xs text-slate-400 font-mono">02/04</span>
                          </div>

                          <div className="space-y-4 my-auto">
                            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                              Zero Hidden Funds.{' '}
                              <span className="text-teal-400">Dual-Tracking</span> Audit Ledgers.
                            </h2>

                            {/* Visual Card showing Gateway vs Manual Tracking */}
                            <div className="space-y-2.5 bg-slate-900/90 p-3.5 rounded-xl border border-slate-800">
                              <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/30">
                                <div className="flex items-center space-x-2">
                                  <div className="w-6 h-6 rounded-md bg-emerald-600/30 flex items-center justify-center">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                  </div>
                                  <div>
                                    <div className="text-[11px] font-bold text-emerald-300">GATEWAY_VERIFIED</div>
                                    <div className="text-[9px] text-emerald-400/80">Instant QRIS & Webhook</div>
                                  </div>
                                </div>
                                <span className="text-xs font-bold font-mono text-emerald-300">Rp 18.500.000</span>
                              </div>

                              <div className="flex items-center justify-between p-2 rounded-lg bg-amber-950/40 border border-amber-500/30">
                                <div className="flex items-center space-x-2">
                                  <div className="w-6 h-6 rounded-md bg-amber-600/30 flex items-center justify-center">
                                    <Wallet className="w-3.5 h-3.5 text-amber-400" />
                                  </div>
                                  <div>
                                    <div className="text-[11px] font-bold text-amber-300">MANUAL_UNVERIFIED</div>
                                    <div className="text-[9px] text-amber-400/80">Pending Treasurer Match</div>
                                  </div>
                                </div>
                                <span className="text-xs font-bold font-mono text-amber-300">Rp 3.200.000</span>
                              </div>
                            </div>

                            <p className="text-xs text-slate-300">
                              Sponsors and student members inspect verified transaction proofs in real-time. No more black box budgets.
                            </p>
                          </div>

                          <div className="text-right text-[11px] font-semibold text-teal-400">
                            Swipe Next &rarr;
                          </div>
                        </div>
                      )}

                      {/* SLIDE 3: Hackathons, Events & Discovery */}
                      {currentSlide === 2 && (
                        <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white relative">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold tracking-widest text-indigo-400 uppercase bg-indigo-950/80 px-2.5 py-1 rounded-full border border-indigo-500/30">
                              Feature 02: Campus Discovery
                            </span>
                            <span className="text-xs text-slate-400 font-mono">03/04</span>
                          </div>

                          <div className="space-y-4 my-auto">
                            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                              Discover 120+ Contests, Hackathons & Councils.
                            </h2>

                            {/* Mini Event Showcase */}
                            <div className="space-y-2 bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                              <div className="flex items-center space-x-2.5">
                                <div className="w-8 h-8 rounded-lg bg-indigo-600/30 flex items-center justify-center text-indigo-300">
                                  <Calendar className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                  <h4 className="text-xs font-bold text-white">National Robotics Championship 2026</h4>
                                  <p className="text-[10px] text-slate-400">Organized by Robotic Club • Rp 50M Prize Pool</p>
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[10px] text-slate-300">
                                <span className="flex items-center space-x-1 text-emerald-400">
                                  <Users className="w-3 h-3" />
                                  <span>248 Teams Registered</span>
                                </span>
                                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                                  Open Registration
                                </span>
                              </div>
                            </div>

                            <p className="text-xs text-slate-300">
                              Cross-campus collaboration made effortless. Find teammates, submit projects, and showcase club portfolios.
                            </p>
                          </div>

                          <div className="text-right text-[11px] font-semibold text-indigo-400">
                            Swipe Next &rarr;
                          </div>
                        </div>
                      )}

                      {/* SLIDE 4: Call To Action & Join */}
                      {currentSlide === 3 && (
                        <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white relative text-center">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold tracking-widest text-emerald-400 uppercase bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-500/30">
                              Claim Your Org
                            </span>
                            <span className="text-xs text-slate-400 font-mono">04/04</span>
                          </div>

                          <div className="space-y-4 my-auto flex flex-col items-center">
                            <div className="w-14 h-14 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shadow-lg shadow-emerald-500/20">
                              <Sparkles className="w-7 h-7" />
                            </div>

                            <h2 className="text-2xl font-extrabold tracking-tight">
                              Ready to elevate your student organization?
                            </h2>

                            <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                              Get verified with your institution's letterhead and unlock grant sponsorships, instant QRIS donations, and multi-campus reach.
                            </p>

                            <div className="w-full max-w-xs p-3 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center space-x-2 hover:bg-emerald-500 transition-colors">
                              <span>Join at organice.app</span>
                              <ArrowRight className="w-4 h-4" />
                            </div>
                          </div>

                          <div className="text-center text-[11px] text-slate-400">
                            Free for all accredited universities & clubs
                          </div>
                        </div>
                      )}

                      {/* Slide Indicator Pill */}
                      <div className="absolute top-3 right-3 z-20 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-semibold text-white/90">
                        {currentSlide + 1} / 4
                      </div>

                      {/* Chevron Navigation Controls */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentSlide((prev) => (prev > 0 ? prev - 1 : 3));
                        }}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
                        aria-label="Previous Slide"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentSlide((prev) => (prev < 3 ? prev + 1 : 0));
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
                        aria-label="Next Slide"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Instagram Engagement Action Bar */}
                    <div className="px-3.5 pt-3 pb-1 flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <button
                          onClick={handleToggleLike}
                          className="hover:scale-110 active:scale-95 transition-transform"
                          aria-label="Like Post"
                        >
                          <Heart
                            className={`w-6 h-6 transition-colors ${
                              isLiked ? 'text-rose-500 fill-rose-500' : 'text-white hover:text-slate-300'
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => setShowCommentsModal(true)}
                          className="text-white hover:text-slate-300 hover:scale-110 active:scale-95 transition-transform"
                          aria-label="Comment on Post"
                        >
                          <MessageCircle className="w-6 h-6" />
                        </button>
                        <button
                          onClick={() => copyToClipboard('https://organice.app/launch', 'url')}
                          className="text-white hover:text-slate-300 hover:scale-110 active:scale-95 transition-transform"
                          aria-label="Share Post"
                        >
                          <Send className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Dots Pagination */}
                      <div className="flex items-center space-x-1.5">
                        {[0, 1, 2, 3].map((idx) => (
                          <button
                            key={idx}
                            onClick={() => setCurrentSlide(idx)}
                            className={`h-1.5 rounded-full transition-all ${
                              currentSlide === idx ? 'w-4 bg-emerald-400' : 'w-1.5 bg-slate-600'
                            }`}
                          />
                        ))}
                      </div>

                      <button
                        onClick={() => setIsBookmarked(!isBookmarked)}
                        className="text-white hover:text-slate-300 hover:scale-110 active:scale-95 transition-transform"
                        aria-label="Bookmark Post"
                      >
                        <Bookmark
                          className={`w-6 h-6 ${isBookmarked ? 'text-amber-400 fill-amber-400' : ''}`}
                        />
                      </button>
                    </div>

                    {/* Likes & Caption Text */}
                    <div className="px-4 py-2 space-y-1 text-xs">
                      <div className="font-bold text-white">{likeCount.toLocaleString()} likes</div>
                      <div className="text-slate-300 leading-tight">
                        <span className="font-bold text-white mr-1.5">organice.platform</span>
                        <span>🚀 The official launch of Organice v1.0 is here. Student ambition meets institutional trust...</span>
                      </div>
                      <button
                        onClick={() => setShowCommentsModal(true)}
                        className="text-[11px] text-slate-500 hover:text-slate-400 block pt-0.5"
                      >
                        View all {comments.length} comments
                      </button>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider pt-0.5">
                        2 hours ago • Organice v1.0 Launch
                      </div>
                    </div>

                    {/* Bottom Home Indicator */}
                    <div className="h-6 flex items-center justify-center">
                      <div className="w-28 h-1 bg-slate-600 rounded-full" />
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* SUB-FORMAT 1 (ALT): ALL 4 SLIDES GRID VIEW                    */}
              {/* ------------------------------------------------------------- */}
              {socialFormat === 'carousel' && deviceFrame === 'grid' && (
                <div className="w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((slideNum) => (
                    <div
                      key={slideNum}
                      onClick={() => {
                        setCurrentSlide(slideNum);
                        setDeviceFrame('iphone');
                      }}
                      className="aspect-[4/5] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 cursor-pointer hover:border-emerald-500 transition-all hover:scale-[1.02] shadow-xl relative p-5 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-emerald-400">Slide {slideNum + 1} of 4</span>
                        <span className="text-slate-400">Click to preview</span>
                      </div>
                      <div className="my-auto text-left">
                        <h4 className="font-bold text-sm text-white mb-2">
                          {slideNum === 0 && '🚀 Official Launch Hero'}
                          {slideNum === 1 && '📊 Dual-Tracking Ledgers'}
                          {slideNum === 2 && '🏆 120+ Contests & Orgs'}
                          {slideNum === 3 && '✨ Claim Your Organization'}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          {slideNum === 0 && 'High-impact value proposition uniting councils and sponsors.'}
                          {slideNum === 1 && 'Gateway verified vs manual treasurer reconciliation.'}
                          {slideNum === 2 && 'Cross-campus hackathons and verified team rosters.'}
                          {slideNum === 3 && 'Call to action with free letterhead verification badge.'}
                        </p>
                      </div>
                      <div className="text-[10px] text-slate-500 text-right">4:5 Instagram Ratio</div>
                    </div>
                  ))}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* SUB-FORMAT 2: INSTAGRAM STORY & REELS VIEW                   */}
              {/* ------------------------------------------------------------- */}
              {socialFormat === 'story' && (
                <div className="w-full max-w-[360px] rounded-[3rem] p-3.5 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 ring-1 ring-slate-600 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] relative">
                  {/* Dynamic Island */}
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-30 flex items-center justify-between px-2.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800" />
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </div>

                  <div className="bg-black text-white rounded-[2.3rem] overflow-hidden aspect-[9/16] flex flex-col border border-slate-800/80 relative select-none">
                    {/* Story Segmented Progress Bars */}
                    <div className="absolute top-12 left-4 right-4 z-20 flex items-center space-x-1.5">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                          <div
                            className={`h-full bg-white transition-all ${
                              i < activeStoryIndex
                                ? 'w-full'
                                : i === activeStoryIndex
                                ? `w-[${storyProgress}%]`
                                : 'w-0'
                            }`}
                            style={{
                              width:
                                i < activeStoryIndex
                                  ? '100%'
                                  : i === activeStoryIndex
                                  ? `${storyProgress}%`
                                  : '0%',
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Story Header */}
                    <div className="absolute top-16 left-4 right-4 z-20 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs ring-2 ring-white">
                          O
                        </div>
                        <span className="text-xs font-bold text-white">organice.platform</span>
                        <span className="text-[11px] text-white/70">12m</span>
                      </div>
                      <button className="text-white/80 hover:text-white">✕</button>
                    </div>

                    {/* Story Background Visual */}
                    <div className="w-full h-full p-6 pt-24 pb-20 flex flex-col justify-between bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950 text-white relative">
                      <div className="absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:20px_20px] opacity-20" />

                      {/* Story Headline */}
                      <div className="relative z-10 text-center space-y-2 mt-4">
                        <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
                          🚀 GLOBAL LAUNCH
                        </div>
                        <h2 className="text-2xl font-black tracking-tight leading-tight">
                          ORGANICE IS OFFICIALLY LIVE!
                        </h2>
                      </div>

                      {/* Interactive Story Stickers */}
                      <div className="relative z-10 space-y-3">
                        {/* Countdown Sticker */}
                        <div className="p-3.5 rounded-2xl bg-black/70 backdrop-blur-md border border-white/20 text-center shadow-xl">
                          <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                            Launch Day Ticker
                          </div>
                          <div className="text-xl font-mono font-extrabold text-white mt-1">
                            ACTIVE NOW
                          </div>
                          <div className="text-[9px] text-slate-300 mt-0.5">Version 1.0 General Release</div>
                        </div>

                        {/* Interactive Poll Sticker */}
                        <div className="p-3.5 rounded-2xl bg-white text-slate-900 shadow-xl space-y-2">
                          <div className="text-xs font-bold text-center">
                            Are your student org funds transparent?
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                            <button
                              onClick={() => setPollVoted(1)}
                              className={`py-2 px-3 rounded-xl border text-center transition-all ${
                                pollVoted === 1
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              Yes, verified! {pollVoted !== null && '(84%)'}
                            </button>
                            <button
                              onClick={() => setPollVoted(2)}
                              className={`py-2 px-3 rounded-xl border text-center transition-all ${
                                pollVoted === 2
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              Need Organice {pollVoted !== null && '(16%)'}
                            </button>
                          </div>
                        </div>

                        {/* Link Sticker */}
                        <div className="flex justify-center">
                          <a
                            href="http://localhost:3000"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-blue-600 text-white font-bold text-xs shadow-lg hover:bg-blue-500 transition-colors"
                          >
                            <span>organice.app/launch</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>

                      {/* Bottom Story Controls */}
                      <div className="relative z-10 flex items-center justify-between text-xs text-white/80">
                        <div className="flex items-center space-x-2">
                          <Eye className="w-3.5 h-3.5" />
                          <span>1,420 views</span>
                        </div>
                        <span className="text-[10px] text-emerald-400 font-semibold">Tap sticker to interact</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* SUB-FORMAT 3: INSTAGRAM PROFILE & BIO LINKTREE               */}
              {/* ------------------------------------------------------------- */}
              {socialFormat === 'profile' && (
                <div className="w-full max-w-[410px] rounded-[3rem] p-3.5 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 ring-1 ring-slate-600 shadow-2xl relative">
                  <div className="bg-black text-white rounded-[2.3rem] overflow-hidden flex flex-col border border-slate-800/80 p-4 space-y-4">
                    {/* Profile Header */}
                    <div className="flex items-center justify-between pt-4">
                      <span className="font-bold text-sm">organice.platform</span>
                      <button className="text-slate-400">•••</button>
                    </div>

                    {/* Stats Row */}
                    <div className="flex items-center justify-between px-2">
                      <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-tr from-amber-500 via-rose-500 to-emerald-500">
                        <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center font-bold text-lg text-emerald-400">
                          O
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-sm">48</div>
                        <div className="text-[10px] text-slate-400">Posts</div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-sm">18.4K</div>
                        <div className="text-[10px] text-slate-400">Followers</div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-sm">142</div>
                        <div className="text-[10px] text-slate-400">Following</div>
                      </div>
                    </div>

                    {/* Bio Text */}
                    <div className="space-y-1 text-xs">
                      <div className="font-bold flex items-center space-x-1">
                        <span>Organice — Organization Hub</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500" />
                      </div>
                      <div className="text-slate-400 text-[11px]">Software & Community Platform</div>
                      <p className="text-slate-200 text-[11px] leading-snug">
                        🏛️ Connecting universities, student clubs & sponsors.<br />
                        🔐 Dual-tracking financial ledgers & official letterheads.<br />
                        🏆 Discover 120+ contests & hackathons.<br />
                        👇 Explore live platform:
                      </p>
                      <a
                        href="http://localhost:3000"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 font-semibold text-[11px] flex items-center space-x-1"
                      >
                        <Globe className="w-3 h-3" />
                        <span>organice.app/launch</span>
                      </a>
                    </div>

                    {/* Highlights Bubbles */}
                    <div className="flex items-center space-x-3 overflow-x-auto py-1 text-center">
                      {[
                        { title: '🚀 Launch', icon: Sparkles },
                        { title: '🛡️ Verify', icon: ShieldCheck },
                        { title: '🏆 Contests', icon: Award },
                        { title: '💰 Ledgers', icon: Wallet },
                      ].map((hl, i) => (
                        <div key={i} className="flex-shrink-0 flex flex-col items-center space-y-1">
                          <div className="w-12 h-12 rounded-full border border-slate-700 bg-slate-900 flex items-center justify-center text-emerald-400 hover:border-emerald-500 transition-colors">
                            <hl.icon className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] text-slate-300 font-medium">{hl.title}</span>
                        </div>
                      ))}
                    </div>

                    {/* 3x3 Photo Grid */}
                    <div className="grid grid-cols-3 gap-1 pt-2">
                      <div className="aspect-square bg-emerald-950/80 rounded border border-emerald-500/20 p-2 flex flex-col justify-end text-[9px] font-bold text-emerald-300">
                        Organice v1.0 Live
                      </div>
                      <div className="aspect-square bg-slate-900 rounded border border-slate-800 p-2 flex flex-col justify-end text-[9px] text-slate-300">
                        QRIS Dual Ledgers
                      </div>
                      <div className="aspect-square bg-indigo-950/80 rounded border border-indigo-500/20 p-2 flex flex-col justify-end text-[9px] text-indigo-300">
                        Hackathons 2026
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Side: Marketing Copy, Launch Assets & Action Panel */}
            <aside className="w-full xl:w-96 border-t xl:border-t-0 xl:border-l border-slate-800 bg-slate-900/60 p-6 flex flex-col space-y-6 overflow-y-auto">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Launch Kit & Copy Toolkit</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Ready-to-post captions, curated hashtags, and platform metadata for social distribution.
                </p>
              </div>

              {/* Instagram Caption Box */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Instagram Official Caption</span>
                  <button
                    onClick={() => copyToClipboard(launchCaptionText, 'caption')}
                    className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    {copiedCaption ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCaption ? 'Copied!' : 'Copy Caption'}</span>
                  </button>
                </div>
                <div className="text-[11px] text-slate-400 max-h-36 overflow-y-auto font-mono whitespace-pre-wrap p-2 bg-slate-900 rounded-lg border border-slate-800/80">
                  {launchCaptionText}
                </div>
              </div>

              {/* Hashtag Set Box */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Curated Hashtags</span>
                  <button
                    onClick={() => copyToClipboard(hashtagString, 'hashtags')}
                    className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    {copiedHashtags ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedHashtags ? 'Copied!' : 'Copy Tags'}</span>
                  </button>
                </div>
                <div className="text-[11px] text-emerald-400/90 font-mono p-2 bg-slate-900 rounded-lg border border-slate-800/80">
                  {hashtagString}
                </div>
              </div>

              {/* Brand Color Palette */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-bold text-slate-300">Brand Color Codes</span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center space-x-2 p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="w-4 h-4 rounded bg-emerald-600" />
                    <div>
                      <div className="font-semibold text-white text-[11px]">Emerald Trust</div>
                      <div className="text-[10px] text-slate-400 font-mono">#059669</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="w-4 h-4 rounded bg-teal-500" />
                    <div>
                      <div className="font-semibold text-white text-[11px]">Teal Spark</div>
                      <div className="text-[10px] text-slate-400 font-mono">#14B8A6</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="w-4 h-4 rounded bg-slate-900 border border-slate-700" />
                    <div>
                      <div className="font-semibold text-white text-[11px]">Obsidian Slate</div>
                      <div className="text-[10px] text-slate-400 font-mono">#0F172A</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="w-4 h-4 rounded bg-slate-100" />
                    <div>
                      <div className="font-semibold text-white text-[11px]">Paper Canvas</div>
                      <div className="text-[10px] text-slate-400 font-mono">#F8FAFC</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Carousel Control Controls */}
              {socialFormat === 'carousel' && (
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                  <span className="text-xs font-bold text-slate-300">Carousel Controls</span>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 transition-colors"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'Pause Autoplay' : 'Autoplay Slides'}</span>
                    </button>
                    <span className="text-xs text-slate-400">Slide {currentSlide + 1} of 4</span>
                  </div>
                </div>
              )}

              {/* Instant Browser Launch CTA */}
              <div className="pt-2">
                <a
                  href="http://localhost:3000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-2 transition-all hover:scale-[1.02]"
                >
                  <Globe className="w-4 h-4" />
                  <span>Launch Live Platform in Browser</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </aside>
          </div>
        ) : (
          /* ========================================================================= */
          /* SECTION B: INSTANT PLATFORM BROWSER PREVIEW                               */
          /* ========================================================================= */
          <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-hidden">
            {/* Browser Navigation Toolbar */}
            <div className="bg-slate-900 border border-slate-800 rounded-t-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
              {/* Traffic light window dots */}
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>

              {/* Quick Screen Selectors */}
              <div className="flex items-center space-x-1 overflow-x-auto text-xs font-semibold">
                {[
                  { name: 'Landing', path: '/' },
                  { name: 'Feed', path: '/feed' },
                  { name: 'Events & Contests', path: '/events' },
                  { name: 'Treasury & Finance', path: '/dashboard/finance' },
                  { name: 'Organizations', path: '/organizations' },
                  { name: 'Verification Hub', path: '/verification' },
                ].map((item) => (
                  <button
                    key={item.path}
                    onClick={() => setPlatformRoute(item.path)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      platformRoute === item.path
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>

              {/* Viewport switcher & Browser refresh */}
              <div className="flex items-center space-x-2">
                <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                  <button
                    onClick={() => setBrowserViewport('desktop')}
                    className={`p-1.5 rounded ${
                      browserViewport === 'desktop' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                    title="Desktop (100%)"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setBrowserViewport('tablet')}
                    className={`p-1.5 rounded ${
                      browserViewport === 'tablet' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                    title="Tablet (768px)"
                  >
                    <Tablet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setBrowserViewport('mobile')}
                    className={`p-1.5 rounded ${
                      browserViewport === 'mobile' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                    title="Mobile (390px)"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => setBrowserRefreshKey((k) => k + 1)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                  title="Reload Preview Frame"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>

                <a
                  href={`http://localhost:3000${platformRoute}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  <span>Open Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Address bar URL bar */}
            <div className="bg-slate-900/90 border-x border-b border-slate-800 px-4 py-2 flex items-center space-x-2 text-xs">
              <span className="text-emerald-400 flex items-center space-x-1 font-mono text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>https://organice.local:3000</span>
              </span>
              <span className="text-slate-500">/</span>
              <span className="text-white font-mono text-[11px] flex-1">{platformRoute.slice(1) || 'home'}</span>
              <span className="text-[10px] text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono">
                Port 3000 Connected
              </span>
            </div>

            {/* Interactive Browser Frame Container */}
            <div className="flex-1 bg-slate-950 border-x border-b border-slate-800 rounded-b-2xl overflow-hidden flex items-center justify-center p-2 sm:p-4">
              <div
                className={`h-full transition-all duration-300 rounded-xl overflow-hidden shadow-2xl border border-slate-800 bg-white ${
                  browserViewport === 'desktop'
                    ? 'w-full'
                    : browserViewport === 'tablet'
                    ? 'w-[768px]'
                    : 'w-[390px]'
                }`}
              >
                <iframe
                  key={`${platformRoute}-${browserRefreshKey}`}
                  src={`http://localhost:3000${platformRoute}`}
                  className="w-full h-full border-0 bg-white"
                  title="Organice Live Platform Preview"
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Comments Drawer Modal */}
      {showCommentsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-sm text-white">Community Comments ({comments.length})</span>
              </div>
              <button
                onClick={() => setShowCommentsModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {comments.map((comment) => (
                <div key={comment.id} className="flex space-x-3 text-xs">
                  <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-emerald-400 text-[11px] flex-shrink-0">
                    {comment.user[0].toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-white">{comment.user}</span>
                      <span className="text-[10px] text-slate-500">{comment.time}</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{comment.text}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Comment Input */}
            <form onSubmit={handleAddComment} className="p-4 border-t border-slate-800 flex space-x-2 bg-slate-950">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment for the launch..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
