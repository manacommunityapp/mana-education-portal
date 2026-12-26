import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';

type Mode = 'campus' | 'welfare';
type SubTab = 'library' | 'hostel' | 'transport' | 'canteen' | 'procurement' | 'cctv' | 'health' | 'discipline' | 'houses' | 'ptm';

export default function EducationCampusOpsFullPage({ institutionId, mode }: { institutionId: number | null; mode: Mode }) {
  const [tab, setTab] = useState<SubTab>(mode === 'campus' ? 'library' : 'health');
  useEffect(() => { setTab(mode === 'campus' ? 'library' : 'health'); }, [mode]);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [books, setBooks] = useState<EduRecord[]>([]);
  const [overdue, setOverdue] = useState<EduRecord[]>([]);
  const [reservations, setReservations] = useState<EduRecord[]>([]);
  const [fines, setFines] = useState<EduRecord[]>([]);
  const [hostelAllocations, setHostelAllocations] = useState<EduRecord[]>([]);
  const [hostelLeaves, setHostelLeaves] = useState<EduRecord[]>([]);
  const [messMenu, setMessMenu] = useState<EduRecord[]>([]);
  const [routes, setRoutes] = useState<EduRecord[]>([]);
  const [buses, setBuses] = useState<EduRecord[]>([]);
  const [boardingLogs, setBoardingLogs] = useState<EduRecord[]>([]);
  const [canteenItems, setCanteenItems] = useState<EduRecord[]>([]);
  const [canteenOrders, setCanteenOrders] = useState<EduRecord[]>([]);
  const [vendors, setVendors] = useState<EduRecord[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<EduRecord[]>([]);
  const [assets, setAssets] = useState<EduRecord[]>([]);
  const [cctvLinks, setCctvLinks] = useState<EduRecord[]>([]);

  const [nurseVisits, setNurseVisits] = useState<EduRecord[]>([]);
  const [incidents, setIncidents] = useState<EduRecord[]>([]);
  const [houses, setHouses] = useState<EduRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<EduRecord[]>([]);
  const [ptmSlots, setPtmSlots] = useState<EduRecord[]>([]);
  const [complaints, setComplaints] = useState<EduRecord[]>([]);

  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [routeName, setRouteName] = useState('');
  const [canteenName, setCanteenName] = useState('');
  const [canteenPrice, setCanteenPrice] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [cameraCode, setCameraCode] = useState('');
  const [zoneLabel, setZoneLabel] = useState('');
  const [incidentNote, setIncidentNote] = useState('');
  const [houseName, setHouseName] = useState('');
  const [ptmSlotTime, setPtmSlotTime] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const res = await Promise.allSettled([
        eduApi.listLibraryBooks(institutionId),
        eduApi.listLibraryOverdue(institutionId),
        eduApi.listHostelAllocations(institutionId),
        eduApi.listHostelLeaves(institutionId),
        eduApi.listTransportRoutes(institutionId),
        eduApi.listSchoolBuses(),
        eduApi.listCanteenItems(institutionId),
        eduApi.listVendors(institutionId),
        eduApi.listPurchaseRequests(institutionId),
        eduApi.listAssets(institutionId),
        eduApi.listCctvLinks(institutionId),
        eduApi.listNurseVisits(institutionId),
        eduApi.listDisciplineIncidents(institutionId),
        eduApi.listHouses(institutionId),
        eduApi.getHouseLeaderboard(institutionId),
        eduApi.listPtmSlots(institutionId),
        eduApi.listComplaints(institutionId),
        eduApi.listLibraryReservations(institutionId),
        eduApi.listLibraryFines(institutionId),
        eduApi.getHostelMessMenu(institutionId),
        eduApi.listBoardingLogs(institutionId),
        eduApi.listCanteenOrders(institutionId),
      ]);
      if (res[0].status === 'fulfilled') setBooks(res[0].value);
      if (res[1].status === 'fulfilled') setOverdue(res[1].value);
      if (res[2].status === 'fulfilled') setHostelAllocations(res[2].value);
      if (res[3].status === 'fulfilled') setHostelLeaves(res[3].value);
      if (res[4].status === 'fulfilled') setRoutes(res[4].value);
      if (res[5].status === 'fulfilled') setBuses(res[5].value);
      if (res[6].status === 'fulfilled') setCanteenItems(res[6].value);
      if (res[7].status === 'fulfilled') setVendors(res[7].value);
      if (res[8].status === 'fulfilled') setPurchaseRequests(res[8].value);
      if (res[9].status === 'fulfilled') setAssets(res[9].value);
      if (res[10].status === 'fulfilled') setCctvLinks(res[10].value);
      if (res[11].status === 'fulfilled') setNurseVisits(res[11].value);
      if (res[12].status === 'fulfilled') setIncidents(res[12].value);
      if (res[13].status === 'fulfilled') setHouses(res[13].value);
      if (res[14].status === 'fulfilled') setLeaderboard(res[14].value);
      if (res[15].status === 'fulfilled') setPtmSlots(res[15].value);
      if (res[16].status === 'fulfilled') setComplaints(res[16].value);
      if (res[17].status === 'fulfilled') setReservations(res[17].value);
      if (res[18].status === 'fulfilled') setFines(res[18].value);
      if (res[19].status === 'fulfilled') setMessMenu(res[19].value);
      if (res[20].status === 'fulfilled') setBoardingLogs(res[20].value);
      if (res[21].status === 'fulfilled') setCanteenOrders(res[21].value);
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void load(); }, [load]);

  async function run(message: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: message });
      await load();
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  const tabs: Array<[SubTab, string]> = mode === 'campus'
    ? [
        ['library', 'Library'],
        ['hostel', 'Hostel'],
        ['transport', 'Transport & School Bus'],
        ['canteen', 'Canteen'],
        ['procurement', 'Procurement & Assets'],
        ['cctv', 'Campus CCTV'],
      ]
    : [
        ['health', 'Health & Infirmary'],
        ['discipline', 'Discipline Register'],
        ['houses', 'Houses & Leaderboard'],
        ['ptm', 'PTM & Complaints'],
      ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'campus' ? 'Campus Operations (Library, Hostel, Transport, Canteen, Assets & CCTV)' : 'Student Welfare, Houses, PTM & Complaints'}
        description={mode === 'campus'
          ? 'Operate campus library, hostel beds, GPS bus fleet, cashless canteen, vendors, assets, and CCTV streams.'
          : 'Track infirmary visits, discipline incidents, school house leaderboards, parent-teacher meetings, and grievance tickets.'}
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}

      {mode === 'campus' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Library Books" value={books.length} helper={`Overdue: ${overdue.length}`} />
          <StatCard label="Hostel Allocations" value={hostelAllocations.length} helper={`Leaves: ${hostelLeaves.length}`} />
          <StatCard label="Transport Routes" value={routes.length} helper={`Fleet buses: ${buses.length}`} />
          <StatCard label="Assets & Vendors" value={assets.length} helper={`Vendors: ${vendors.length} · CCTV: ${cctvLinks.length}`} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Nurse Visits" value={nurseVisits.length} />
          <StatCard label="Discipline Cases" value={incidents.length} />
          <StatCard label="School Houses" value={houses.length} />
          <StatCard label="PTM Slots / Tickets" value={`${ptmSlots.length} / ${complaints.length}`} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading campus data" /></div> : null}

      {!loading && tab === 'library' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Library Book</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Book title" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} />
              <Input placeholder="Author" value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} />
              <Button size="sm" disabled={busy || !bookTitle.trim()} onClick={() => void run('Book added to catalog.', async () => {
                await eduApi.createLibraryBook(institutionId, { title: bookTitle.trim(), author: bookAuthor.trim() || undefined, totalCopies: 1 });
                setBookTitle('');
                setBookAuthor('');
              })}>Add Book</Button>
            </CardContent>
          </Card>
          {books.map((b, idx) => (
            <Card key={String(b.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <div><p className="font-semibold">{textOf(b, 'title')}</p><p className="text-xs text-slate-500">{textOf(b, 'author')} · ISBN: {textOf(b, 'isbn')}</p></div>
              <Badge>Avail: {textOf(b, 'available_copies', 'availableCopies', 'total_copies')}</Badge>
            </CardContent></Card>
          ))}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Reservations ({reservations.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {reservations.length === 0 ? <p className="text-slate-500">No pending book reservations.</p> : reservations.map((r, idx) => (
                  <div key={String(r.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>Book #{textOf(r, 'book_id')} · Student #{textOf(r, 'student_id')}</span>
                    <Badge>{textOf(r, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Library Fines ({fines.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {fines.length === 0 ? <p className="text-slate-500">No open library fines.</p> : fines.map((f, idx) => (
                  <div key={String(f.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>Student #{textOf(f, 'student_id')} · INR {textOf(f, 'amount')}</span>
                    <Badge>{textOf(f, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'hostel' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Bed Allocations ({hostelAllocations.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {hostelAllocations.length === 0 ? <p className="text-slate-500">No active hostel allocations.</p> : hostelAllocations.map((a, idx) => (
                <div key={String(a.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>Student #{textOf(a, 'student_id')} · Room #{textOf(a, 'room_id')}</span>
                  <Badge>{textOf(a, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Hostel Leave Requests ({hostelLeaves.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {hostelLeaves.length === 0 ? <p className="text-slate-500">No hostel leave requests.</p> : hostelLeaves.map((l, idx) => (
                <div key={String(l.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>Student #{textOf(l, 'student_id')} · {textOf(l, 'reason')}</span>
                  <Badge>{textOf(l, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader><CardTitle>Weekly Hostel Mess Menu ({messMenu.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {messMenu.length === 0 ? <p className="text-slate-500">No mess menu items configured.</p> : messMenu.map((m, idx) => (
                <div key={String(m.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(m, 'day_of_week', 'day')} · {textOf(m, 'meal_type', 'meal')} — {textOf(m, 'menu_items', 'items')}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!loading && tab === 'transport' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create Transport Route</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Route name (e.g. Route A - Whitefield)" value={routeName} onChange={(e) => setRouteName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !routeName.trim()} onClick={() => void run('Transport route created.', async () => {
                await eduApi.createTransportRoute(institutionId, { name: routeName.trim(), code: `RT-${Date.now().toString().slice(-4)}` });
                setRouteName('');
              })}>Add Route</Button>
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Institution Routes ({routes.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {routes.map((r, idx) => (
                  <div key={String(r.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(r, 'name', 'routeName')}</span>
                    <Badge>{textOf(r, 'code', 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>School Bus Fleet ({buses.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {buses.map((b, idx) => (
                  <div key={String(b.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(b, 'busNumber', 'registrationNumber')}</span>
                    <Badge variant="success">{textOf(b, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle>Student Boarding Logs ({boardingLogs.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {boardingLogs.length === 0 ? <p className="text-slate-500">No bus boarding events recorded yet.</p> : boardingLogs.slice(0, 10).map((log, idx) => (
                <div key={String(log.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>Student #{textOf(log, 'student_id')} · Vehicle #{textOf(log, 'vehicle_id')}</span>
                  <Badge>{textOf(log, 'event_type', 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!loading && tab === 'canteen' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Cashless Canteen Menu Item</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Item name" value={canteenName} onChange={(e) => setCanteenName(e.target.value)} />
              <Input type="number" placeholder="Price (INR)" value={canteenPrice} onChange={(e) => setCanteenPrice(e.target.value)} className="max-w-xs" />
              <Button size="sm" disabled={busy || !canteenName.trim() || !canteenPrice} onClick={() => void run('Canteen item added.', async () => {
                await eduApi.createCanteenItem(institutionId, { name: canteenName.trim(), price: Number(canteenPrice) });
                setCanteenName('');
                setCanteenPrice('');
              })}>Add Menu Item</Button>
            </CardContent>
          </Card>
          {canteenItems.map((ci, idx) => (
            <Card key={String(ci.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(ci, 'name')}</span>
              <Badge>INR {textOf(ci, 'price')}</Badge>
            </CardContent></Card>
          ))}
          <Card>
            <CardHeader><CardTitle>Recent Canteen Orders ({canteenOrders.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {canteenOrders.length === 0 ? <p className="text-slate-500">No cashless canteen orders yet.</p> : canteenOrders.slice(0, 10).map((ord, idx) => (
                <div key={String(ord.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>Order #{textOf(ord, 'id')} · Student #{textOf(ord, 'student_id')}</span>
                  <Badge>{textOf(ord, 'status')} · INR {textOf(ord, 'total_amount', 'total')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!loading && tab === 'procurement' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Register Campus Vendor</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Vendor name" value={vendorName} onChange={(e) => setVendorName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !vendorName.trim()} onClick={() => void run('Vendor registered.', async () => {
                await eduApi.createVendor(institutionId, { name: vendorName.trim() });
                setVendorName('');
              })}>Add Vendor</Button>
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Purchase Requests ({purchaseRequests.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {purchaseRequests.map((pr, idx) => (
                  <div key={String(pr.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(pr, 'title', 'reference_no')}</span>
                    <Badge>{textOf(pr, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Fixed Assets ({assets.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {assets.map((as, idx) => (
                  <div key={String(as.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(as, 'name', 'asset_tag')}</span>
                    <Badge>{textOf(as, 'status', 'category')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'cctv' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Link Campus CCTV Stream</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Camera code (e.g. CAM-GATE-01)" value={cameraCode} onChange={(e) => setCameraCode(e.target.value)} />
              <Input placeholder="Campus zone (e.g. Main Gate / Lab 2)" value={zoneLabel} onChange={(e) => setZoneLabel(e.target.value)} />
              <Button size="sm" disabled={busy || !cameraCode.trim() || !zoneLabel.trim()} onClick={() => void run('CCTV camera linked.', async () => {
                await eduApi.createCctvLink(institutionId, { cameraCode: cameraCode.trim(), zoneLabel: zoneLabel.trim(), accessLevel: 'ADMIN_ONLY' });
                setCameraCode('');
                setZoneLabel('');
              })}>Link Camera</Button>
            </CardContent>
          </Card>
          {cctvLinks.map((c, idx) => (
            <Card key={String(c.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <div><p className="font-semibold">{textOf(c, 'zone_label')}</p><p className="text-xs text-slate-500">Camera: {textOf(c, 'camera_code')} · Access: {textOf(c, 'access_level')}</p></div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Camera removed.', () => eduApi.deleteCctvLink(institutionId, Number(c.id)))}>Remove</Button>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'health' ? (
        nurseVisits.length === 0 ? <EmptyState title="No infirmary visits logged" description="Nurse room visits and health check-ups appear here." /> : (
          <div className="space-y-2">
            {nurseVisits.map((v, idx) => (
              <Card key={String(v.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
                <span>Student #{textOf(v, 'student_id')} · {textOf(v, 'complaint', 'symptoms', 'notes')}</span>
                <Badge>{textOf(v, 'severity', 'outcome')}</Badge>
              </CardContent></Card>
            ))}
          </div>
        )
      ) : null}

      {!loading && tab === 'discipline' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Log Discipline Incident</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Incident summary" value={incidentNote} onChange={(e) => setIncidentNote(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !incidentNote.trim()} onClick={() => void run('Incident recorded.', async () => {
                await eduApi.createDisciplineIncident(institutionId, { description: incidentNote.trim(), severity: 'LOW' });
                setIncidentNote('');
              })}>Record Incident</Button>
            </CardContent>
          </Card>
          {incidents.map((inc, idx) => (
            <Card key={String(inc.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(inc, 'description', 'title')}</span>
              <Badge variant="warning">{textOf(inc, 'severity', 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'houses' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create School House</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="House name (e.g. Emerald House)" value={houseName} onChange={(e) => setHouseName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !houseName.trim()} onClick={() => void run('House created.', async () => {
                await eduApi.createHouse(institutionId, { name: houseName.trim(), color: '#047857' });
                setHouseName('');
              })}>Create House</Button>
            </CardContent>
          </Card>
          <div className="grid gap-3 md:grid-cols-2">
            {(leaderboard.length > 0 ? leaderboard : houses).map((h, idx) => (
              <Card key={String(h.id ?? h.house_id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
                <span className="font-semibold">{textOf(h, 'name', 'house_name')}</span>
                <Badge variant="success">{textOf(h, 'total_points', 'points', 'color')} pts</Badge>
              </CardContent></Card>
            ))}
          </div>
        </div>
      ) : null}

      {!loading && tab === 'ptm' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Parent-Teacher Meeting Slots</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="Slot label (e.g. Sat 10:00 AM)" value={ptmSlotTime} onChange={(e) => setPtmSlotTime(e.target.value)} />
                <Button size="sm" disabled={busy || !ptmSlotTime.trim()} onClick={() => void run('PTM slot published.', async () => {
                  await eduApi.createPtmSlot(institutionId, { slotTime: ptmSlotTime.trim() });
                  setPtmSlotTime('');
                })}>Publish</Button>
              </div>
              {ptmSlots.map((slot, idx) => (
                <div key={String(slot.id ?? idx)} className="flex items-center justify-between rounded border p-2.5 text-sm">
                  <span>{textOf(slot, 'slotTime', 'slot_time', 'date')}</span>
                  <Badge>{textOf(slot, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Campus Complaints ({complaints.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {complaints.length === 0 ? <p className="text-slate-500">No open parent or student complaints.</p> : complaints.map((c, idx) => (
                <div key={String(c.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(c, 'subject', 'title')}</span>
                  <Badge>{textOf(c, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
