'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { eventCategories, eventCategoryLabels, eventCreationSchema, publicEventRoleLabels, publicEventRoles, type PublicEventRole } from '@/lib/events';
import type { AccountOrganization } from '@/lib/organizations';
import { TagPicker } from '@/components/tags/TagPicker';

const inputClass = 'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const labelClass = 'block text-sm font-medium text-slate-700';

export function EventPublishingForm({ organizations }: { organizations: AccountOrganization[] }) {
  const router = useRouter();
  const [organizationId, setOrganizationId] = useState(organizations[0].id);
  const [category, setCategory] = useState<(typeof eventCategories)[number]>(eventCategories[0]);
  const [roles, setRoles] = useState<PublicEventRole[]>(['PARTICIPANT']);
  const [tags, setTags] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const organization = organizations.find(org => org.id === organizationId);

  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    const values = new FormData(event.currentTarget);
    const deadline = new Date(String(values.get('deadline')));
    const parsed = eventCreationSchema.safeParse({
      organizationId, title: values.get('title'), slug: values.get('slug'), description: values.get('description'),
      category: values.get('category'), date: values.get('date'), time: values.get('time'), location: values.get('location'),
      isOnline: values.get('format') === 'ONLINE', registrationDeadline: Number.isNaN(deadline.getTime()) ? '' : deadline.toISOString(),
      fee: Number(values.get('fee')), maxParticipants: Number(values.get('capacity')), registrationRoles: roles,
      ...(values.get('poster') ? { posterUrl: values.get('poster') } : {}),
      ...(tags.length > 0 ? { tags } : {}),
    });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Check the event details.'); return; }
    const payload = JSON.stringify(parsed.data);
    if (new TextEncoder().encode(payload).byteLength > 8192) { setError('These details are too long to publish. Shorten the description or poster address and try again.'); return; }
    setPending(true);
    try {
      const response = await fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message || 'The event could not be published. Please try again.'); return; }
      if (!result.event?.id) { setError('Publication could not be confirmed. Check the event directory before trying again.'); return; }
      router.push(`/events/${result.event.id}`); router.refresh();
    } catch { setError('The publishing service is unavailable. Please try again.'); }
    finally { setPending(false); }
  }

  return <form onSubmit={publish} aria-busy={pending} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
    <label className={labelClass}>Organization<select name="organization" value={organizationId} onChange={e => setOrganizationId(e.target.value)} className={inputClass}>{organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{organization?.isPublic ? 'This event will be visible to everyone.' : 'This event will be visible only to active organization members. An owner or administrator can make the organization public from your account.'} <Link href="/account" className="font-semibold text-emerald-800 underline">Organization settings</Link></p>
    <label className={labelClass}>Event title<input name="title" required minLength={2} maxLength={150} className={inputClass}/></label>
    <label className={labelClass}>Event address<input name="slug" required minLength={2} maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby="event-slug-help" className={inputClass}/></label>
    <p id="event-slug-help" className="text-sm text-slate-500">Use lowercase letters, numbers and single hyphens. Each event needs a unique address.</p>
    <label className={labelClass}>Description<textarea name="description" required maxLength={6000} rows={6} className={inputClass}/></label>
    <label className={labelClass}>Category<select name="category" value={category} onChange={e => setCategory(e.target.value as (typeof eventCategories)[number])} className={inputClass}>{eventCategories.map(value => <option key={value} value={value}>{eventCategoryLabels[value]}</option>)}</select></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>Event date (WIB)<input name="date" type="date" required className={inputClass}/></label>
      <label className={labelClass}>Start time (WIB)<input name="time" type="time" required className={inputClass}/></label>
      <label className={labelClass}>Format<select name="format" className={inputClass}><option value="OFFLINE">In person</option><option value="ONLINE">Online</option></select></label>
      <label className={labelClass}>Location<input name="location" required maxLength={300} placeholder="Venue or online platform" className={inputClass}/></label>
    </div>
    <label className={labelClass}>Registration deadline (your local time)<input name="deadline" type="datetime-local" required className={inputClass}/></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>Fee (IDR)<input name="fee" type="number" min={0} max={1000000000} step={1} defaultValue={0} required className={inputClass}/></label>
      <label className={labelClass}>Capacity<input name="capacity" type="number" min={1} max={100000} step={1} required className={inputClass}/></label>
    </div>
    <p className="text-sm text-slate-600">The fee is informational. Registration reserves a place; payment collection is not connected yet. Share payment instructions directly with registrants.</p>
    <fieldset className="space-y-2"><legend className="text-sm font-medium text-slate-700">Available registration roles</legend><p className="text-xs text-slate-600">Select Committee Member if contributors can apply to help organize this event.</p>{publicEventRoles.map(role => <label key={role} className="flex min-h-11 items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={roles.includes(role)} onChange={e => setRoles(current => e.target.checked ? [...current,role] : current.filter(value => value !== role))} className="h-5 w-5 accent-emerald-700"/>{publicEventRoleLabels[role]}</label>)}</fieldset>
    <label className={labelClass}>Poster URL (optional)<input name="poster" type="url" maxLength={1000} placeholder="https://…" aria-describedby="poster-help" className={inputClass}/></label>
    <p id="poster-help" className="text-sm text-slate-500">Use a public HTTP or HTTPS image you have permission to share. Private document upload is not connected.</p>
    <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
      <TagPicker selectedTags={tags} onChange={setTags} categoryHint={category} />
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? 'Publishing event…' : 'Publish event'}</button>
  </form>;
}
