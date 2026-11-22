'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MediaImage } from '@/components/ui/MediaImage';
import { isProfileHttpUrl, profileDocumentSchema, profileVisibilityFields, socialProviders, type ProfileDocument } from '@/lib/profiles';

const fieldClass = 'mt-1 min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const buttonClass = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const visibilityLabels = { email: 'Email address', institutionAffiliation: 'Institution', academicYear: 'Academic year', skills: 'Skills', socialLinks: 'Social links', eventPreferences: 'Followed topics', registeredEvents: 'Event history' };

function TopicList({ label, values, limit, onChange }: { label: string; values: string[]; limit: number; onChange: (values: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  function add() {
    const value = draft.trim().replace(/^#+/, '');
    if (!value) return;
    if (values.some(item => item.toLowerCase() === value.toLowerCase())) { setMessage('This entry is already added.'); return; }
    if (values.length >= limit) { setMessage(`Use at most ${limit} entries.`); return; }
    onChange([...values, value]); setDraft(''); setMessage('');
  }
  return <div className="space-y-2"><label className="block text-sm font-semibold">{label}<input aria-label={`Add ${label.toLowerCase()}`} maxLength={60} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); add(); } }} className={fieldClass}/></label>
    <div className="flex flex-wrap gap-2">{values.map(value => <span key={value} className="inline-flex max-w-full items-center rounded-lg border border-emerald-200 bg-emerald-50 pl-3 text-sm text-emerald-950"><span className="break-all">{value}</span><button type="button" aria-label={`Remove ${value} from ${label.toLowerCase()}`} onClick={() => onChange(values.filter(item => item !== value))} className="min-h-11 min-w-11 px-2 font-semibold">×</button></span>)}</div>
    <button type="button" onClick={add} className={buttonClass}>Add {label.toLowerCase()}</button><p className="text-xs text-slate-600">{values.length} of {limit} entries</p>{message && <p role="status" className="text-sm text-amber-900">{message}</p>}
  </div>;
}

export function LiveProfileSettings({ initial, revision: initialRevision, userId }: { initial: ProfileDocument; revision: number; userId: string }) {
  const router = useRouter();
  const [document, setDocument] = useState(initial);
  const [savedDocument, setSavedDocument] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const dirty = JSON.stringify(document) !== JSON.stringify(savedDocument);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty]);
  const update = <K extends keyof ProfileDocument>(key: K, value: ProfileDocument[K]) => { setDocument(current => ({ ...current, [key]: value })); setMessage(''); };

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setConflict(false); setMessage('');
    const parsed = profileDocumentSchema.safeParse(document);
    if (!parsed.success) { const issue = parsed.error.issues[0]; setError(`${issue.path.join(' · ')}: ${issue.message}`); return; }
    if (new TextEncoder().encode(JSON.stringify({ document: parsed.data, expectedRevision: revision })).length > 16384) { setError('These settings are too large. Shorten your links or topic lists.'); return; }
    setPending(true);
    try {
      const response = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ document: parsed.data, expectedRevision: revision }) });
      const result = await response.json();
      if (!response.ok) { setConflict(result.error?.code === 'PROFILE_CHANGED'); throw new Error(result.error?.message || 'Your settings could not be saved.'); }
      const saved = profileDocumentSchema.safeParse(result.document);
      if (!saved.success || !Number.isInteger(result.revision) || result.revision < 1) throw new Error('The saved profile could not be confirmed. Reload before trying again.');
      setDocument(saved.data); setSavedDocument(saved.data); setRevision(result.revision);
      setMessage('Your profile, appearance and privacy settings are saved.'); router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to save. Please try again.'); }
    finally { setPending(false); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' }));
    const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = 'organice-profile-draft.json'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <form onSubmit={save} className="min-w-0 space-y-6">
    <fieldset disabled={pending} className="min-w-0 space-y-6 disabled:opacity-70">
      <section aria-labelledby="profile-identity-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="profile-identity-heading" className="text-lg font-bold">Your identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Full name<input required minLength={2} maxLength={100} value={document.fullName} onChange={event => update('fullName', event.target.value)} className={fieldClass}/></label>
          <label className="text-sm font-semibold">Profile handle<input required maxLength={41} value={document.handle} onChange={event => update('handle', event.target.value)} className={fieldClass}/></label>
          <div className="sm:col-span-2"><label htmlFor="profile-headline" className="text-sm font-semibold">Headline</label><input id="profile-headline" aria-describedby="profile-headline-help" maxLength={100} value={document.headline} onChange={event => update('headline', event.target.value)} className={fieldClass}/><p id="profile-headline-help" className="mt-1 text-xs text-slate-600">Your headline describes you. It does not grant an organization or platform role.</p></div>
          <label className="text-sm font-semibold">Institution<input maxLength={150} value={document.institutionAffiliation} onChange={event => update('institutionAffiliation', event.target.value)} className={fieldClass}/></label>
          <label className="text-sm font-semibold">Academic year<input maxLength={60} value={document.academicYear} onChange={event => update('academicYear', event.target.value)} className={fieldClass}/></label>
        </div>
        <label className="block text-sm font-semibold">Bio<textarea rows={4} maxLength={2000} value={document.bio} onChange={event => update('bio', event.target.value)} className={fieldClass}/></label>
      </section>
      <section aria-labelledby="profile-appearance-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="profile-appearance-heading" className="text-lg font-bold">Appearance</h2><p className="text-sm text-slate-600">Use public image URLs you have permission to share. Direct media uploads are being connected.</p>
        <div className="grid gap-4 sm:grid-cols-2">{(['avatarUrl', 'coverPhotoUrl'] as const).map(key => <label key={key} className="text-sm font-semibold">{key === 'avatarUrl' ? 'Avatar URL' : 'Cover image URL'}<input type="url" maxLength={1000} value={document[key]} onChange={event => update(key, event.target.value)} className={fieldClass}/></label>)}</div>
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          {isProfileHttpUrl(document.coverPhotoUrl) ? <MediaImage src={document.coverPhotoUrl} alt="Cover preview" className="h-36 w-full object-cover"/> : <div className="flex h-24 items-center justify-center text-sm text-slate-600">No cover image selected</div>}
          <div className="flex items-center gap-3 bg-white p-4"><MediaImage src={isProfileHttpUrl(document.avatarUrl) ? document.avatarUrl : undefined} alt="Avatar preview" className="size-14 rounded-full border border-slate-200 object-cover"/><p className="min-w-0 break-words text-sm font-semibold">{document.fullName}</p></div>
        </div>
      </section>
      <section aria-labelledby="profile-topics-heading" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="profile-topics-heading" className="text-lg font-bold">Skills and interests</h2><TopicList label="Skills" values={document.skills} limit={20} onChange={values => update('skills', values)}/><TopicList label="Topics" values={document.eventPreferences} limit={30} onChange={values => update('eventPreferences', values)}/><p className="text-sm text-slate-600">These save to your account and profile. Personalized live feeds are still being connected.</p></section>
      <section aria-labelledby="profile-links-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="profile-links-heading" className="text-lg font-bold">Social and portfolio links</h2><div className="grid gap-4 sm:grid-cols-2">{socialProviders.map(provider => <label key={provider} className="text-sm font-semibold">{provider === 'x' ? 'X' : provider === 'github' ? 'GitHub' : provider === 'linkedin' ? 'LinkedIn' : provider === 'instagram' ? 'Instagram' : 'Website'} URL<input type="url" maxLength={1000} value={document.socialLinks[provider]} onChange={event => update('socialLinks', { ...document.socialLinks, [provider]: event.target.value })} className={fieldClass}/></label>)}</div></section>
      <section aria-labelledby="profile-privacy-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="profile-privacy-heading" className="text-lg font-bold">Privacy and preferences</h2>
        <label className="flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={document.isDiscoverable} onChange={event => update('isDiscoverable', event.target.checked)} className="mt-1 size-5 shrink-0"/><span>Make my profile discoverable<span className="mt-1 block font-normal text-slate-600">Turning this off hides your profile from visitors and unconnected accounts. Approved connections can still open it.</span></span></label>
        <div className="grid gap-4 sm:grid-cols-2">{profileVisibilityFields.map(field => <label key={field} className="text-sm font-semibold">{visibilityLabels[field]} visibility<select value={document.fieldVisibility[field]} onChange={event => update('fieldVisibility', { ...document.fieldVisibility, [field]: event.target.value as ProfileDocument['fieldVisibility'][typeof field] })} className={fieldClass}><option value="PUBLIC">Everyone</option><option value="CONNECTIONS_ONLY">Approved connections</option><option value="PRIVATE">Only me</option></select></label>)}</div>
        <p className="text-xs text-slate-600">Event-history visibility controls your shared participation history. Private events still require organization access; withdrawn/cancelled records remain visible only to you. Sensitive finance and verification documents always remain private.</p>
        <label className="flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={document.emailNotifications} onChange={event => update('emailNotifications', event.target.checked)} className="mt-1 size-5 shrink-0"/><span>Email notification preference<span className="mt-1 block font-normal text-slate-600">Your choice is saved. Notification email delivery is still being connected.</span></span></label>
      </section>
      <div className="flex flex-wrap gap-3"><button type="submit" className="min-h-11 rounded-lg bg-emerald-800 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50">{pending ? 'Saving profile…' : 'Save profile settings'}</button><button type="button" className={buttonClass} disabled={!dirty} onClick={() => { setDocument(savedDocument); setError(''); setMessage('Unsaved changes reset.'); }}>Reset unsaved changes</button><Link href={`/profile/${userId}`} className={buttonClass}>View your profile</Link></div>
    </fieldset>
    {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">{message}</p>}
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{error}</p>}
    <div className="flex flex-wrap gap-3"><button type="button" onClick={download} className={buttonClass}>Download unsaved settings</button>{conflict && <button type="button" onClick={() => window.location.reload()} className={buttonClass}>Reload latest profile</button>}</div>
  </form>;
}
