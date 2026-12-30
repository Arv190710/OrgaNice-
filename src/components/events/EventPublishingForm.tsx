'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { eventCategories, eventCreationSchema, publicEventRoles, type PublicEventRole } from '@/lib/events';
import type { AccountOrganization } from '@/lib/organizations';
import { TagPicker } from '@/components/tags/TagPicker';

const inputClass = 'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const labelClass = 'block text-sm font-medium text-slate-700';

export function EventPublishingForm({ organizations }: { organizations: AccountOrganization[] }) {
  const { t } = useI18n();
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
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || t('eventsFlow.publishCheckDetails')); return; }
    const payload = JSON.stringify(parsed.data);
    if (new TextEncoder().encode(payload).byteLength > 8192) { setError(t('eventsFlow.publishTooLarge')); return; }
    setPending(true);
    try {
      const response = await fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message || t('eventsFlow.publishFailed')); return; }
      if (!result.event?.id) { setError(t('eventsFlow.publishUnconfirmed')); return; }
      router.push(`/events/${result.event.id}`); router.refresh();
    } catch { setError(t('eventsFlow.publishServiceDown')); }
    finally { setPending(false); }
  }

  return <form onSubmit={publish} aria-busy={pending} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
    <label className={labelClass}>{t('eventsFlow.formOrg')}<select name="organization" value={organizationId} onChange={e => setOrganizationId(e.target.value)} className={inputClass}>{organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{organization?.isPublic ? t('eventsFlow.formPublicVisible') : t('eventsFlow.formMembersVisible')} <Link href="/account" className="font-semibold text-emerald-800 underline">{t('eventsFlow.orgSettingsLink')}</Link></p>
    <label className={labelClass}>{t('eventsFlow.formTitle')}<input name="title" required minLength={2} maxLength={150} className={inputClass}/></label>
    <label className={labelClass}>{t('eventsFlow.formSlug')}<input name="slug" required minLength={2} maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby="event-slug-help" className={inputClass}/></label>
    <p id="event-slug-help" className="text-sm text-slate-500">{t('eventsFlow.formSlugHelp')}</p>
    <label className={labelClass}>{t('eventsFlow.formDescription')}<textarea name="description" required maxLength={6000} rows={6} className={inputClass}/></label>
    <label className={labelClass}>{t('eventsFlow.formCategory')}<select name="category" value={category} onChange={e => setCategory(e.target.value as (typeof eventCategories)[number])} className={inputClass}>{eventCategories.map(value => <option key={value} value={value}>{t(`labels.eventCategory.${value}`)}</option>)}</select></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>{t('eventsFlow.formDate')}<input name="date" type="date" required className={inputClass}/></label>
      <label className={labelClass}>{t('eventsFlow.formTime')}<input name="time" type="time" required className={inputClass}/></label>
      <label className={labelClass}>{t('eventsFlow.formFormat')}<select name="format" className={inputClass}><option value="OFFLINE">{t('eventsFlow.inPerson')}</option><option value="ONLINE">{t('eventsFlow.online')}</option></select></label>
      <label className={labelClass}>{t('eventsFlow.formLocation')}<input name="location" required maxLength={300} placeholder={t('eventsFlow.formLocationPlaceholder')} className={inputClass}/></label>
    </div>
    <label className={labelClass}>{t('eventsFlow.formDeadlineLocal')}<input name="deadline" type="datetime-local" required className={inputClass}/></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>{t('eventsFlow.formFeeIdr')}<input name="fee" type="number" min={0} max={1000000000} step={1} defaultValue={0} required className={inputClass}/></label>
      <label className={labelClass}>{t('eventsFlow.formCapacity')}<input name="capacity" type="number" min={1} max={100000} step={1} required className={inputClass}/></label>
    </div>
    <p className="text-sm text-slate-600">{t('eventsFlow.formFeeNote')}</p>
    <fieldset className="space-y-2"><legend className="text-sm font-medium text-slate-700">{t('eventsFlow.formRolesLegend')}</legend><p className="text-xs text-slate-600">{t('eventsFlow.formRolesHelp')}</p>{publicEventRoles.map(role => <label key={role} className="flex min-h-11 items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={roles.includes(role)} onChange={e => setRoles(current => e.target.checked ? [...current,role] : current.filter(value => value !== role))} className="h-5 w-5 accent-emerald-700"/>{t(`labels.participationRole.${role}`)}</label>)}</fieldset>
    <label className={labelClass}>{t('eventsFlow.formPosterUrl')}<input name="poster" type="url" maxLength={1000} placeholder="https://…" aria-describedby="poster-help" className={inputClass}/></label>
    <p id="poster-help" className="text-sm text-slate-500">{t('eventsFlow.formPosterHelp')}</p>
    <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
      <TagPicker selectedTags={tags} onChange={setTags} categoryHint={category} />
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? t('eventsFlow.publishingEvent') : t('eventsFlow.publishEventBtn')}</button>
  </form>;
}
