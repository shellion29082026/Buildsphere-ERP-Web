import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  add,
  api,
  can,
  orgName,
  planModule,
  putSetting,
  refresh,
  saveSettings,
  step,
  useGet,
  useMe,
  useRows,
  useRowsSoon,
  useSettings,
  type Rec,
} from '@buildsphere/data';
import {
  Actions,
  Bar,
  Btn,
  byFloor,
  Chip,
  Columns,
  day,
  Dialog,
  Elevation,
  ElevationKey,
  Figs,
  Files,
  Head,
  inDays,
  Input,
  inr,
  KV,
  num,
  Pane,
  Picture,
  Preview,
  RecordForm,
  screenPath,
  Seg,
  Table,
  toast,
  TODAY,
  useFiles,
} from '@buildsphere/ui';

/** What a new company needs, checked against what is already saved. */
export function SetupWizard() {
  const me = useMe();
  const company = useSettings('company'),
    projects = useRows('projects'),
    sites = useRows('sites'),
    users = useRows('users'),
    materials = useRows('materials'),
    stores = useRows('stores'),
    accounts = useRows('accounts');
  const steps: [title: string, note: string, done: boolean, to: string][] = [
    ['Company details', 'Address and contact for orders and invoices', Object.keys(company).length > 0, 'E06'],
    ['Tax rates and approval rules', 'Confirm GST and TDS with your tax adviser', !!company['Tax checked'], 'E10'],
    [
      'Chart of accounts',
      `${accounts.length} accounts are ready. Add your own if needed.`,
      accounts.length > 0,
      'E118',
    ],
    ['First project', projects[0]?.name ?? 'Name, client, dates and budget', projects.length > 0, 'E30'],
    ['First site', sites[0]?.name ?? 'Where attendance and deliveries are recorded', sites.length > 0, 'E33'],
    [
      'Materials and a store',
      `${materials.length} materials, ${stores.length} stores`,
      materials.length > 0 && stores.length > 0,
      'E88',
    ],
    ['Invite your team', `${users.length} people can sign in`, users.length > 1, 'E198'],
  ];
  const done = steps.filter((s) => s[2]).length;
  return (
    <>
      <Head title="Set up your company" sub={`${orgName(me)}. ${done} of ${steps.length} steps are done.`} />
      <Bar value={(done / steps.length) * 100} />
      <div className="pane">
        {steps.map(([t, note, ok, to]) => (
          <div key={t} className="row between wrap" style={{ padding: '14px 16px', borderBottom: '1px solid #dfe5e3' }}>
            <div>
              <b>{t}</b>
              <p className="muted">{note}</p>
            </div>
            <div className="row">
              <Chip tone={ok ? 'g' : 'y'}>{ok ? 'Done' : 'To do'}</Chip>
              {t.startsWith('Tax') && !ok && (
                <Btn
                  onClick={async () => {
                    await saveSettings('company', { 'Tax checked': TODAY });
                    toast('Marked as checked');
                  }}
                >
                  Mark as checked
                </Btn>
              )}
              <Link className={`btn ${ok ? '' : 'primary'}`} to={screenPath(to)}>
                Open
              </Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
/** These settings are used by the server when it posts bills and checks approvals. */
export function TaxSettings() {
  const tax = useSettings('tax'),
    check = useSettings('budgetCheck') as unknown,
    self = useSettings('allowSelfApproval') as unknown;
  const [gst, setGst] = useState<number | ''>(tax.gst ?? 18);
  const [tds, setTds] = useState<number | ''>(tax.tds ?? 2);
  const [budget, setBudget] = useState(check === 'block' ? 'Stop the request' : 'Show a warning');
  const [own, setOwn] = useState(self === true ? 'Allowed' : 'Not allowed');
  return (
    <>
      <Head title="Financial year and tax" sub="The rates are examples until your tax adviser confirms them">
        <Btn
          kind="primary"
          onClick={async () => {
            await putSetting('tax', { gst: +gst, tds: +tds });
            await putSetting('budgetCheck', budget === 'Stop the request' ? 'block' : 'warn');
            await putSetting('allowSelfApproval', own === 'Allowed');
            toast('Settings saved');
          }}
        >
          Save changes
        </Btn>
      </Head>
      <Pane title="Tax">
        <div className="grid">
          <Input label="GST rate, %" type="number" value={gst} onChange={setGst} />
          <Input label="TDS on contractors, %" type="number" value={tds} onChange={setTds} />
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>
          Used for new contractor bills, supplier invoices and client invoices. Documents that already exist do not
          change.
        </p>
      </Pane>
      <Pane title="Approvals">
        <div className="grid">
          <Input
            label="When a request is over budget"
            value={budget}
            options={['Show a warning', 'Stop the request']}
            onChange={(x) => x && setBudget(x)}
          />
          <Input
            label="Approving your own request"
            value={own}
            options={['Not allowed', 'Allowed']}
            onChange={(x) => x && setOwn(x)}
          />
        </div>
      </Pane>
      <Pane title="Accounting periods">
        <p>
          Periods are monthly.{' '}
          <Link className="link" to={screenPath('E120')}>
            Open or close a period
          </Link>
        </p>
      </Pane>
    </>
  );
}
const Empty = ({ title, note }: { title: string; note: string }) => (
  <div className="pane empty">
    <b>{title}</b>
    <p>{note}</p>
  </div>
);
export function AiOverview() {
  const a = useRows('alerts'),
    c = useRows('cameras');
  const n = (s: string) => a.filter((x) => x.status === s).length;
  const days = Array.from({ length: 7 }, (_, i) => inDays(i - 6));
  const by = (s: string) => days.map((d) => a.filter((x) => x.date === d && x.status === s).length);
  return (
    <>
      <Head title="AI monitoring" sub="Camera models suggest. People decide.">
        <Link className="btn primary" to={screenPath('E188')}>
          Open alert inbox
        </Link>
      </Head>
      <Figs
        items={[
          ['Waiting for review', n('New')],
          ['Confirmed', n('Confirmed')],
          ['Dismissed', n('Dismissed')],
          ['Cameras online', `${c.filter((x) => x.status === 'Online').length} of ${c.length}`],
        ]}
      />
      <div className="split">
        <Pane className="wide" title="Alerts in the last 7 days">
          <Columns
            unit="alerts"
            labels={days.map((d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short' }))}
            series={[
              { name: 'Confirmed', color: '#0E5A47', values: by('Confirmed') },
              { name: 'Dismissed', color: '#F0B41C', values: by('Dismissed') },
            ]}
          />
        </Pane>
        <Pane title="Cameras">
          {c.map((x) => (
            <div key={x._id} className="kv">
              <span>
                {x.name}
                <br />
                <span className="small muted">{x.view}</span>
              </span>
              <Chip>{x.status}</Chip>
            </div>
          ))}
          {!c.length && <p className="muted">No cameras yet.</p>}
        </Pane>
      </div>
      <p className="note info">
        No camera system or AI model is connected yet, so alerts come only from records people add. Models can miss
        things and do not replace safety walks.
      </p>
    </>
  );
}
export function LiveCameras() {
  const c = useRows('cameras');
  return (
    <>
      <Head title="Live cameras" sub="Video shows here after a camera system is connected" />
      {c.length ? (
        <div className="photos" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(420px,100%),1fr))' }}>
          {c.map((x) => (
            <figure key={x._id} className="pane">
              <div
                className="row muted"
                style={{ aspectRatio: '8 / 4', justifyContent: 'center', background: 'var(--steel)' }}
              >
                No video connected
              </div>
              <figcaption className="pad row between wrap">
                <div>
                  <b>{x.name}</b>
                  <div className="small muted">
                    {x.view}, {x.site}
                  </div>
                </div>
                <div className="row">
                  <Chip>{x.status}</Chip>
                  <Actions e="cameras" r={x} small />
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <Empty title="No cameras yet" note="Add cameras under Camera setup." />
      )}
    </>
  );
}
export function AlertReview() {
  const { id } = useParams();
  const all = useRows('alerts');
  const a = id ? all.find((x) => x._id === id) : (all.find((x) => x.status === 'New') ?? all[0]);
  if (!a)
    return (
      <Empty
        title={id ? 'This alert was not found' : 'No alerts yet'}
        note="Alerts show here when a camera model sends one."
      />
    );
  return <Review key={a._id} a={a} others={all.filter((x) => x._id !== a._id)} />;
}
function Review({ a, others }: { a: Rec; others: Rec[] }) {
  const me = useMe();
  const people = useRowsSoon('users').map((u) => u.name as string),
    site = useRows('cameras').find((c) => c._id === a.cameraId)?.siteId,
    file = useFiles('alerts', a._id).data?.data[0];
  const [who, setWho] = useState(me.user.name);
  const [note, setNote] = useState('');
  const may = (to: string) => a.steps?.some((s) => s.to === to);
  const open = !!a.steps?.length;
  const move = async (to: string, said: string) => {
    if (to !== 'Escalated' && !note.trim()) throw new Error('Write a note first');
    await step('alerts', a._id, to, note.trim() || said);
  };
  return (
    <>
      <Head title={a.title} sub={`${a.camera}, ${a.zone}, ${day(a.date)} at ${a.time}`}>
        <Chip>{a.status}</Chip>
        {may('Escalated') && <Btn onClick={() => move('Escalated', 'Escalated')}>Escalate</Btn>}
        {may('Dismissed') && (
          <Btn
            kind="danger"
            onClick={async () => {
              await move('Dismissed', 'Dismissed');
              toast('Alert dismissed');
            }}
          >
            Dismiss alert
          </Btn>
        )}
        {may('Confirmed') && (
          <Btn
            kind="primary"
            onClick={async () => {
              await move('Confirmed', 'Confirmed');
              if (site)
                await add('aiActions', { action: note.trim(), alert: a.title, who, due: inDays(1), siteId: site });
              toast(site ? `Action assigned to ${who}` : 'Alert confirmed');
            }}
          >
            Confirm and assign action
          </Btn>
        )}
      </Head>
      <div className="split">
        <div className="col wide">
          <Pane title="Picture">
            {file ? (
              <Preview e="alerts" id={a._id} f={file} />
            ) : (
              <p className="muted">No picture is attached to this alert.</p>
            )}
          </Pane>
          <p className="note info">
            This is a suggestion from a camera model, not a finding. It becomes an incident only if you confirm it.
          </p>
        </div>
        <div className="col fix">
          <Pane title="Alert">
            <KV
              items={[
                ['Confidence', `${a.confidence}%`],
                ['Rule', a.rule],
                ['Model version', a.model],
                ['Reviewer', a.reviewer],
              ]}
            />
          </Pane>
          {open && (
            <Pane title="Your decision">
              <div className="col">
                <Input label="Assign action to" value={who} options={people} free onChange={setWho} />
                <Input label="Note" type="long" value={note} onChange={setNote} />
              </div>
            </Pane>
          )}
          <Files e="alerts" id={a._id} />
          <Pane title="Other alerts">
            {others.slice(0, 8).map((x) => (
              <div key={x._id} className="kv">
                <Link className="link" to={screenPath('E189', x._id)}>
                  {x.title}, {day(x.date, false)}
                </Link>
                <Chip>{x.status}</Chip>
              </div>
            ))}
          </Pane>
        </div>
      </div>
    </>
  );
}
type Shot = { doc: Rec; id: string };
function DocPictures({ d, onFind }: { d: Rec; onFind: (s: Shot) => void }) {
  const f = useFiles('documents', d._id).data?.data.filter((x) => x.mime.startsWith('image/')) ?? [];
  return (
    <>
      {f.map((x) => (
        <button key={x.id} onClick={() => onFind({ doc: d, id: x.id })}>
          <Picture path={`/documents/${d._id}/files/${x.id}`} alt={d.name} />
          <b style={{ display: 'block', marginTop: 6 }}>{d.name}</b>
          <span className="small muted">
            {d.project}, {day(d.date)}
          </span>
        </button>
      ))}
    </>
  );
}
/** Site pictures are documents of the kind "Photo". Choose two to see them side by side. */
export function ImageComparison() {
  const docs = useRows('documents')
    .filter((x) => /photo|picture/i.test(x.kind))
    .sort((a, b) => b.date.localeCompare(a.date));
  const [pick, setPick] = useState<Shot[]>([]);
  const [adding, setAdding] = useState(false);
  const me = useMe();
  return (
    <>
      <Head title="Image comparison" sub="Select two pictures to compare them">
        {can('documents', 'create') && (
          <Btn icon="plus" onClick={() => setAdding(true)}>
            Add picture record
          </Btn>
        )}
      </Head>
      {adding && (
        <Dialog drawer title="Add picture record" onClose={() => setAdding(false)}>
          <p className="muted">Save the record, then add the pictures to it under Documents.</p>
          <RecordForm
            e="documents"
            start={{ kind: 'Photo', rev: '1', size: 'See files', by: me.user.name, date: TODAY }}
            onDone={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        </Dialog>
      )}
      {pick.length === 2 && (
        <div className="split">
          {[...pick]
            .sort((a, b) => a.doc.date.localeCompare(b.doc.date))
            .map((s) => (
              <Pane key={s.id} title={`${s.doc.name}, ${day(s.doc.date)}`}>
                <Picture path={`/documents/${s.doc._id}/files/${s.id}`} alt={s.doc.name} />
              </Pane>
            ))}
        </div>
      )}
      {docs.length ? (
        <div className="photos">
          {docs.slice(0, 30).map((d) => (
            <DocPictures
              key={d._id}
              d={d}
              onFind={(s) => setPick([...pick.filter((x) => x.id !== s.id), s].slice(-2))}
            />
          ))}
        </div>
      ) : (
        <Empty title="No pictures yet" note="Add a document of the kind Photo and attach the pictures to it." />
      )}
    </>
  );
}
export function ProgressSummary() {
  const projects = useRows('projects'),
    all = useRows('tasks');
  const [chosen, setProject] = useState('');
  const p =
    projects.find((x) => x._id === chosen) ??
    projects.find((x) => all.some((t) => t.projectId === x._id)) ??
    projects[0];
  if (!p) return <Empty title="No projects yet" note="Add a project first." />;
  return (
    <Summary
      key={p._id}
      p={p}
      tasks={all.filter((t) => t.projectId === p._id)}
      pick={
        <Input
          label="Project"
          value={p._id}
          pairs={projects.map((x) => [x._id, x.name])}
          onChange={(x) => x && setProject(x)}
        />
      }
    />
  );
}
function Summary({ p, tasks, pick }: { p: Rec; tasks: Rec[]; pick: ReactNode }) {
  const saved = useSettings('progressSummary')[p._id] as { text: string; by: string; on: string } | undefined;
  const [text, set] = useState(saved?.text ?? '');
  const me = useMe();
  const grid = byFloor(tasks);
  const trades = [...new Set(tasks.map((t) => t.trade as string))];
  return (
    <>
      <Head title="Progress summary" sub={saved ? `Checked by ${saved.by} on ${day(saved.on)}` : 'Not written yet'}>
        <Btn
          kind="primary"
          disabled={!text.trim() || text === saved?.text}
          onClick={async () => {
            await saveSettings('progressSummary', { [p._id]: { text: text.trim(), by: me.user.name, on: TODAY } });
            toast('Summary saved as checked');
          }}
        >
          Save as checked
        </Btn>
      </Head>
      <div style={{ maxWidth: 360 }}>{pick}</div>
      <div className="split">
        <Pane className="wide" title="Summary">
          <Input label="Write what was done and what is late" type="long" value={text} onChange={set} />
          <div style={{ height: 14 }} />
          <Table
            head={['Trade', '>Tasks', '>Done', '>Blocked', 'Average progress']}
            rows={trades.map((t) => {
              const l = tasks.filter((x) => x.trade === t);
              const avg = Math.round(l.reduce((n, x) => n + x.done, 0) / l.length);
              return [
                t,
                l.length,
                l.filter((x) => x.status === 'Done').length,
                l.filter((x) => x.status === 'Blocked').length,
                `${avg}%`,
              ];
            })}
          />
        </Pane>
        <Pane title={`Reported progress, ${p.done}%`}>
          {grid ? (
            <>
              <Elevation p={grid} w={420} h={420} />
              <ElevationKey />
            </>
          ) : (
            <Bar value={p.done} mark={p.planned} />
          )}
        </Pane>
      </div>
      <p className="note info">
        Drafting this text from camera pictures needs an AI service, which is not connected yet.
      </p>
    </>
  );
}
const perms: [string, string][] = [
  ['view', 'View'],
  ['create', 'Create'],
  ['edit', 'Edit'],
  ['delete', 'Delete'],
  ['submit', 'Submit'],
  ['approve', 'Approve'],
  ['export', 'Export'],
];
const modNames: Record<string, string> = {
  projects: 'Projects and tasks',
  dailyReports: 'Daily site reports',
  documents: 'Documents',
  drawings: 'Drawings',
  messages: 'Client messages',
  workforce: 'Workers and payroll',
  attendance: 'Labour attendance',
  inventory: 'Materials and stock',
  requisitions: 'Material requests',
  goodsReceipt: 'Goods receipt',
  procurement: 'Suppliers and orders',
  contractors: 'Contractors and work orders',
  measurements: 'Measurements',
  raBills: 'RA bills',
  budget: 'BOQ, budgets and costs',
  finance: 'Invoices and vouchers',
  payments: 'Payments',
  accounting: 'Accounts and periods',
  equipment: 'Equipment',
  quality: 'Quality and safety',
  incidents: 'Incidents',
  ai: 'AI monitoring',
  clients: 'Clients and leads',
  admin: 'Administration',
  support: 'Support tickets',
};
export function PermissionMatrix() {
  const roles = useRows('roles');
  const [chosen, setRole] = useState('');
  const [adding, setAdding] = useState(false);
  const r = roles.find((x) => x._id === chosen) ?? roles[1] ?? roles[0];
  if (!r) return <Empty title="No roles" note="Your account cannot see roles." />;
  return (
    <>
      {adding && (
        <Dialog title="Add role" onClose={() => setAdding(false)}>
          <RoleForm
            onCancel={() => setAdding(false)}
            onDone={(x) => {
              setAdding(false);
              if (x) setRole(x._id);
            }}
          />
        </Dialog>
      )}
      <Matrix
        key={r._id + r.version}
        r={r}
        pick={
          <div className="row wrap" style={{ alignItems: 'end' }}>
            <Input
              label="Role"
              value={r._id}
              pairs={roles.map((x) => [x._id, x.name])}
              onChange={(x) => x && setRole(x)}
            />
            <Btn icon="plus" onClick={() => setAdding(true)}>
              Add role
            </Btn>
          </div>
        }
      />
    </>
  );
}
function Matrix({ r, pick }: { r: Rec; pick: ReactNode }) {
  const me = useMe();
  const from = r.permissions as Record<string, string[]>;
  const [draft, setDraft] = useState<Record<string, string[]>>(from);
  const [limit, setLimit] = useState<number | ''>(r.approveLimit);
  const has = (p: Record<string, string[]>, m: string, a: string) => !!p[m]?.includes(a);
  const mods = Object.keys(planModule);
  const changes =
    mods.flatMap((m) => perms.filter(([a]) => has(draft, m, a) !== has(from, m, a))).length +
    (limit !== r.approveLimit ? 1 : 0);
  const flip = (m: string, a: string) => {
    const now = draft[m] ?? [];
    let next = now.includes(a) ? now.filter((x) => x !== a) : [...now, a];
    if (a === 'view' && !next.includes('view')) next = [];
    else if (next.length && !next.includes('view')) next = ['view', ...next];
    setDraft({ ...draft, [m]: next });
  };
  const own = r.name === me.role;
  return (
    <>
      <Head
        title={`Role: ${r.name}`}
        sub={
          own
            ? 'This is your own role, so someone else must change it'
            : `${r.people} people have this role. Changes apply at once.`
        }
      >
        {changes > 0 && <Chip tone="y">{`${changes} not saved`}</Chip>}
        <Btn
          disabled={!changes}
          onClick={() => {
            setDraft(from);
            setLimit(r.approveLimit);
          }}
        >
          Undo
        </Btn>
        <Btn
          kind="primary"
          disabled={!changes || own}
          onClick={async () => {
            await api('PUT', `/roles/${r._id}`, {
              name: r.name,
              approveLimit: +limit || 0,
              offline: !!r.offlineOn,
              permissions: Object.fromEntries(Object.entries(draft).filter(([, x]) => x.length)),
            });
            refresh();
            toast('Permissions saved');
          }}
        >
          Save changes
        </Btn>
      </Head>
      <div className="row wrap" style={{ alignItems: 'end' }}>
        {pick}
        <Input label="Can approve up to, ₹" type="number" value={limit} onChange={setLimit} disabled={own} />
      </div>
      <Pane flush>
        <Table
          head={['Module', ...perms.map((p) => p[1])]}
          rows={mods.map((m) => [
            <b>{modNames[m] ?? m}</b>,
            ...perms.map(([a, l]) => (
              <input
                type="checkbox"
                className="tick"
                aria-label={`${modNames[m] ?? m}: ${l}`}
                checked={has(draft, m, a)}
                disabled={own || !has(me.permissions, m, a)}
                onChange={() => flip(m, a)}
              />
            )),
          ])}
        />
      </Pane>
      <p className="small muted">
        Turning off View removes all other permissions for that module. You can give only what your own role has.
      </p>
    </>
  );
}
export function RoleForm({ onDone, onCancel }: { onDone: (r?: Rec) => void; onCancel: () => void }) {
  const roles = useRowsSoon('roles');
  const [name, setName] = useState('');
  const [like, setLike] = useState('');
  const [err, setErr] = useState('');
  return (
    <div className="col">
      <div className="grid">
        <Input label="Role name" value={name} error={err} onChange={setName} />
        <Input
          label="Start with the permissions of"
          value={like}
          pairs={roles.map((r) => [r._id, r.name])}
          onChange={setLike}
        />
      </div>
      <div className="row">
        <Btn
          kind="primary"
          onClick={async () => {
            if (!name.trim()) return setErr('Enter a name');
            const b = roles.find((r) => r._id === like);
            const r = await api('POST', '/roles', {
              name: name.trim(),
              approveLimit: b?.approveLimit ?? 0,
              offline: !!b?.offlineOn,
              permissions: b?.permissions ?? { projects: ['view'] },
            });
            refresh();
            toast(`${name.trim()} added`);
            onDone({ _id: r.id });
          }}
        >
          Add role
        </Btn>
        <Btn onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}
/** Invites a person by email or mobile number. */
export function InviteForm({ onDone, onCancel }: { onDone: (r?: Rec) => void; onCancel: () => void }) {
  const roles = useRowsSoon('roles').filter((r) => r.status === 'Active'),
    projects = useRowsSoon('projects');
  const [v, set] = useState({ name: '', email: '', phone: '', roleId: '', all: 'All projects' });
  const [ids, setIds] = useState<string[]>([]);
  const [err, setErr] = useState<Record<string, string>>({});
  const f = (k: keyof typeof v) => ({ value: v[k], error: err[k], onChange: (x: string) => set({ ...v, [k]: x }) });
  return (
    <div className="col">
      <div className="grid">
        <Input label="Name" {...f('name')} />
        <Input label="Role" pairs={roles.map((r) => [r._id, r.name])} {...f('roleId')} />
        <Input label="Email" type="email" {...f('email')} />
        <Input label="Mobile number (optional)" type="tel" {...f('phone')} />
      </div>
      <Seg
        label="Projects this person can see"
        value={v.all}
        options={['All projects', 'Only some']}
        onChange={(all) => set({ ...v, all })}
      />
      {v.all === 'Only some' &&
        projects.map((p) => (
          <label key={p._id} className="row">
            <input
              type="checkbox"
              className="tick"
              checked={ids.includes(p._id)}
              onChange={() => setIds(ids.includes(p._id) ? ids.filter((x) => x !== p._id) : [...ids, p._id])}
            />
            {p.name}
          </label>
        ))}
      <div className="row">
        <Btn
          kind="primary"
          onClick={async () => {
            const bad: Record<string, string> = {};
            if (!v.name.trim()) bad.name = 'Enter the name';
            if (!v.roleId) bad.roleId = 'Choose a role';
            if (!v.email.trim() && !v.phone.trim()) bad.email = 'Enter an email or mobile number';
            setErr(bad);
            if (Object.keys(bad).length) return;
            await api('POST', '/users/invite', {
              name: v.name.trim(),
              roleId: v.roleId,
              ...(v.email.trim() && { email: v.email.trim() }),
              ...(v.phone.trim() && { phone: v.phone.trim() }),
              projectIds: v.all === 'Only some' ? ids : null,
            });
            refresh();
            toast(`${v.name.trim()} was invited`);
            onDone();
          }}
        >
          Send invitation
        </Btn>
        <Btn onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}
/** Changes a person's role or projects. */
export function ChangeAccess({ r }: { r: Rec }) {
  const [on, set] = useState(false);
  const roles = useRowsSoon('roles'),
    projects = useRowsSoon('projects');
  const [role, setRole] = useState(r.roleId as string);
  const [ids, setIds] = useState<string[] | null>(r.projectIds);
  if (r.portal !== 'staff' || !can('users', 'edit')) return null;
  return (
    <>
      <Btn onClick={() => set(true)}>Change access</Btn>
      {on && (
        <Dialog title={`Access for ${r.name}`} onClose={() => set(false)}>
          <Input
            label="Role"
            value={role}
            pairs={roles.map((x) => [x._id, x.name])}
            onChange={(x) => x && setRole(x)}
          />
          <Seg
            label="Projects"
            value={ids ? 'Only some' : 'All projects'}
            options={['All projects', 'Only some']}
            onChange={(x) => setIds(x === 'Only some' ? [] : null)}
          />
          {ids &&
            projects.map((p) => (
              <label key={p._id} className="row">
                <input
                  type="checkbox"
                  className="tick"
                  checked={ids.includes(p._id)}
                  onChange={() => setIds(ids.includes(p._id) ? ids.filter((x) => x !== p._id) : [...ids, p._id])}
                />
                {p.name}
              </label>
            ))}
          <div className="row">
            <Btn
              kind="primary"
              onClick={async () => {
                await api('PATCH', `/users/${r._id}`, { roleId: role, projectIds: ids });
                refresh();
                set(false);
                toast('Access changed');
              }}
            >
              Save access
            </Btn>
            <Btn onClick={() => set(false)}>Cancel</Btn>
          </div>
        </Dialog>
      )}
    </>
  );
}
type StepRow = { roleId: string; role: string; above: number; hours: number };
export function WorkflowEditor() {
  const flows = useRows('workflows');
  const [chosen, setFlow] = useState('');
  const w = flows.find((x) => x._id === chosen) ?? flows[0];
  const { data, error } = useGet<{ data: StepRow[] }>(w && `/workflows/${w._id}/approvers`);
  if (!w) return <Empty title="No approval workflows" note="They are created with the company." />;
  const pick = (
    <Input label="Workflow" value={w._id} pairs={flows.map((x) => [x._id, x.name])} onChange={(x) => x && setFlow(x)} />
  );
  return data ? (
    <Steps key={w._id} w={w} from={data.data} pick={pick} />
  ) : (
    <p className="muted">{error ?? 'Loading'}</p>
  );
}
function Steps({ w, from, pick }: { w: Rec; from: StepRow[]; pick: ReactNode }) {
  const roles = useRows('roles', { status: 'Active' });
  const [steps, set] = useState<StepRow[]>(from);
  const [test, setTest] = useState<number | ''>(500_000);
  const up = (i: number, x: Partial<StepRow>) => set(steps.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const name = (id: string) => roles.find((r) => r._id === id)?.name ?? '';
  return (
    <>
      <Head title={`${w.name} workflow`} sub="Each step is needed only above its amount">
        <Btn icon="plus" onClick={() => set([...steps, { roleId: roles[0]._id, role: '', above: 0, hours: 24 }])}>
          Add step
        </Btn>
        <Btn
          kind="primary"
          disabled={!steps.length}
          onClick={async () => {
            await api('PUT', `/workflows/${w._id}/approvers`, {
              steps: steps.map((x) => ({ roleId: x.roleId, above: +x.above || 0, hours: +x.hours || 24 })),
            });
            refresh();
            toast('Workflow saved');
          }}
        >
          Save workflow
        </Btn>
      </Head>
      <div style={{ maxWidth: 360 }}>{pick}</div>
      <div className="split">
        <div className="col wide">
          {steps.map((x, i) => (
            <Pane
              key={i}
              title={`Step ${i + 1}`}
              actions={
                <Btn kind="danger" disabled={steps.length === 1} onClick={() => set(steps.filter((_, j) => j !== i))}>
                  Remove
                </Btn>
              }
            >
              <div className="grid">
                <Input
                  label="Approved by"
                  value={x.roleId}
                  pairs={roles.map((r) => [r._id, r.name])}
                  onChange={(v) => v && up(i, { roleId: v })}
                />
                <Input label="Needed from, ₹" type="number" value={x.above} onChange={(v) => up(i, { above: v })} />
                <Input
                  label="Should answer within, hours"
                  type="number"
                  value={x.hours}
                  onChange={(v) => up(i, { hours: v })}
                />
              </div>
            </Pane>
          ))}
        </div>
        <Pane title="Try an amount">
          <Input label="Request amount, ₹" type="number" value={test} onChange={setTest} />
          <p style={{ margin: '14px 0 6px' }}>A request for {inr(+test || 0)} goes to:</p>
          <ol style={{ paddingLeft: 20 }}>
            {steps
              .filter((x) => +test >= +x.above)
              .map((x, i) => (
                <li key={i} className="bold">
                  {name(x.roleId)}
                </li>
              ))}
          </ol>
        </Pane>
      </div>
    </>
  );
}
export function PlanUsage() {
  const me = useMe();
  const inv = useRows('planInvoices'),
    sub = useRows('subscriptions')[0],
    users = useRows('users', { status: 'Active' }).filter((u) => u.portal === 'staff'),
    projects = useRows('projects');
  return (
    <>
      <Head title="Plan, usage and invoices" sub={sub ? `${sub.plan} plan, renews on ${day(sub.renews)}` : orgName(me)}>
        {can('tickets', 'create') && (
          <Btn
            onClick={async () => {
              await add('tickets', {
                subject: 'Please change our plan',
                area: 'Billing',
                raised: TODAY,
                priority: 'Medium',
                owner: 'Support desk',
              });
              toast('Request sent to BuildSphere');
            }}
          >
            Ask to change plan
          </Btn>
        )}
      </Head>
      <div className="split">
        <Pane title="Usage">
          <KV
            items={[
              ['People who can sign in', num(users.length)],
              ['Projects', num(projects.length)],
              ['Modules in your plan', num(me.modules?.length ?? 0)],
            ]}
          />
        </Pane>
        <Pane title="Plan">
          {sub ? (
            <KV
              items={[
                ['Plan', sub.plan],
                ['Price', `${inr(sub.price)}, ${String(sub.cycle).toLowerCase()}`],
                ['Status', <Chip>{sub.status}</Chip>],
                ['Renews by itself', sub.auto],
              ]}
            />
          ) : (
            <p className="muted">No subscription is recorded yet.</p>
          )}
        </Pane>
      </div>
      <Pane flush title="Invoices">
        {inv.length ? (
          <Table
            head={['Invoice', 'Period', 'Date', '>Amount', 'Status']}
            rows={inv.map((i) => [i.no, i.period, day(i.date), inr(i.amount), <Chip>{i.status}</Chip>])}
          />
        ) : (
          <p className="pad muted">No invoices yet.</p>
        )}
      </Pane>
    </>
  );
}
/** Reorder levels, which the server uses to warn about low stock. */
export function ReorderLevels() {
  const l = useRows('stock');
  const may = can('stores', 'edit');
  return (
    <>
      <Head title="Reorder levels" sub="A material is marked as low when the free stock falls below its level" />
      <Pane flush>
        {l.length ? (
          <Table
            head={['Material', 'Store', '>Free now', '>Reorder at', 'Unit', '']}
            rows={l.map((s) => [
              s.material,
              s.store,
              num(s.available),
              <input
                className="input right"
                style={{ width: 110 }}
                type="number"
                min={0}
                disabled={!may}
                aria-label={`Reorder level of ${s.material} in ${s.store}`}
                key={s.reorder}
                defaultValue={s.reorder}
                onBlur={(e) => {
                  if (+e.target.value !== s.reorder)
                    api('PATCH', `/stock/${s._id}`, { reorder: +e.target.value }).then(
                      () => {
                        toast('Saved');
                        refresh();
                      },
                      (x: Error) => toast(x.message, true),
                    );
                }}
              />,
              s.unit,
              <Chip tone={s.low ? 'x' : 'g'}>{s.low ? 'Low' : 'Enough'}</Chip>,
            ])}
          />
        ) : (
          <p className="pad muted">No stock yet.</p>
        )}
      </Pane>
    </>
  );
}
