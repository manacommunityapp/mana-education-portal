import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createHubApi } from '@manacommunityapp/api-sdk';
import type { EducationInstitutionSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const hubApi = createHubApi(api);

export default function EducationInstitutionsPage({
  selectedId,
  onSelect,
}: {
  selectedId: number | null;
  onSelect(id: number): void;
}) {
  const [items, setItems] = useState<EducationInstitutionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [institutionType, setInstitutionType] = useState('SCHOOL');
  const [city, setCity] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await hubApi.getEducationInstitutions();
      setItems(list);
      if (list.length > 0 && selectedId === null) {
        onSelect(list[0].id);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load institutions.');
    } finally {
      setLoading(false);
    }
  }, [selectedId, onSelect]);

  useEffect(() => { void load(); }, [load]);

  async function createInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !code.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const created = await hubApi.createEducationInstitution({
        name: name.trim(),
        code: code.trim(),
        institutionType,
        city: city.trim() || undefined,
      });
      setName('');
      setCode('');
      setCity('');
      setNotice('Institution registered.');
      onSelect(created.id);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create institution.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Schools & Colleges"
        description="Manage registered schools, colleges, and campus institutions."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="font-semibold">Register school or college</h2>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={createInstitution}>
            <Input required placeholder="Institution name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input required placeholder="Institution code (e.g. MANA-HS-01)" value={code} onChange={(e) => setCode(e.target.value)} />
            <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={institutionType} onChange={(e) => setInstitutionType(e.target.value)}>
              <option value="SCHOOL">School</option>
              <option value="COLLEGE">College</option>
              <option value="UNIVERSITY">University</option>
            </select>
            <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Create institution'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading institutions" /></div> : items.length === 0 ? (
        <EmptyState title="No institutions yet" description="Register a school or college above to begin." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((inst) => (
            <Card key={inst.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{inst.name}</h3>
                  <Badge>{inst.institutionType || 'SCHOOL'}</Badge>
                </div>
                <p className="text-sm text-slate-600">{[inst.code, inst.city].filter(Boolean).join(' · ') || 'Campus'}</p>
                <Button size="sm" variant={selectedId === inst.id ? 'primary' : 'outline'} onClick={() => onSelect(inst.id)}>
                  {selectedId === inst.id ? 'Selected institution' : 'Select institution'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
