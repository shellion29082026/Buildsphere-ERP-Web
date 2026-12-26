import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { add, can, edit, remove, session, useRows, type Rec } from '@buildsphere/data';
import {
  Actions,
  Bar,
  Btn,
  byFloor,
  Chip,
  csv,
  day,
  daysBetween,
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
  mayOpen,
  monday,
  num,
  Pane,
  Preview,
  RecordForm,
  screenPath,
  Seg,
  short,
  sum,
  Table,
  toast,
  TODAY,
  Upload,
  upload,
  useApp,
  useFiles,
} from '@buildsphere/ui';

const projectTabs: [string, string][] = [
  ['Schedule', 'E37'],
  ['Tasks', 'E38'],
  ['Daily reports', 'E40'],
  ['Budget', 'E55'],
  ['Contractors', 'E80'],
  ['Drawings', 'E170'],
  ['Issues', 'E42'],
  ['Team', 'E45'],
];
export function ProjectOverview() {
  const { id } = useParams();
  const all = useRows('projects');
  const p = id ? all.find((x) => x._id === id) : all[0];
  const tasks = useRows('tasks'),
    miles = useRows('milestones'),
    costs = useRows('costs');
  const [pick, setPick] = useState<[number, string]>();
  const [adding, setAdding] = useState(false);
  const app = useApp();
  if (!p)
    return (
      <Pane>
        <div className="empty">
          <b>This project was not found</b>
          <p>Choose one from the project list.</p>
          <Link className="btn" to={screenPath('E29')}>
            Project list
          </Link>
        </div>
      </Pane>
    );
  const own = tasks.filter((t) => t.projectId === p._id);
  const grid = byFloor(own);
  const cost = costs.filter((c) => c.projectId === p._id);
  const money = p.budget !== undefined && can('costs', 'view');
  const over = p.forecast - p.budget;
  const found = pick
    ? own.filter((t) => t.trade === pick[1] && /\d+|g/i.exec(t.floor)?.[0].toUpperCase() === String(pick[0] || 'G'))
    : [];
  return (
    <>
      <Head title={p.name} sub={`${p.kind} project in ${p.place}. Client: ${p.client}`}>
        <Chip>{p.status}</Chip>
        <Actions e="projects" r={p} />
        {can('projects', 'edit') && (
          <Link className="btn" to={screenPath('E32', p._id)}>
            Edit project
          </Link>
        )}
        {can('tasks', 'create') && (
          <Btn kind="primary" icon="plus" onClick={() => setAdding(true)}>
            Add task
          </Btn>
        )}
      </Head>
      <nav className="tabs" aria-label="Project">
        <a className="on" aria-current="page">
          Overview
        </a>
        {projectTabs
          .filter(([, b]) => mayOpen(app.screens[b]))
          .map(([a, b]) => (
            <Link key={a} to={screenPath(b)}>
              {a}
            </Link>
          ))}
      </nav>
      <div className="split">
        {grid ? (
          <Pane
            className="wide"
            title="Progress by floor and trade"
            actions={<b style={{ fontSize: 20 }}>{p.done}% complete</b>}
          >
            <Elevation p={grid} onPick={(f, t) => setPick([f, t])} />
            <div className="row between wrap" style={{ marginTop: 12 }}>
              <ElevationKey />
              <span className="muted small">Select a cell to open its tasks</span>
            </div>
          </Pane>
        ) : (
          <Pane
            className="wide"
            title="Work packages and tasks"
            actions={<b style={{ fontSize: 20 }}>{p.done}% complete</b>}
          >
            <Bar value={p.done} mark={p.planned} />
            <p className="small muted" style={{ margin: '6px 0 18px' }}>
              {p.planned}% planned by today
            </p>
            {own.length ? (
              own.map((t) => (
                <div key={t._id} className="kv">
                  <Link className="link" to={screenPath('E39', t._id)}>
                    {t.title}
                  </Link>
                  <span className="row">
                    <span style={{ width: 120 }}>
                      <Bar value={t.done} />
                    </span>
                    {t.done}%
                  </span>
                </div>
              ))
            ) : (
              <p className="muted">No tasks yet. Add the first one to track progress.</p>
            )}
          </Pane>
        )}
        <div className="col">
          <Pane title="Key facts">
            <KV
              items={[
                ['Started', day(p.start)],
                ['Planned finish', day(p.finish)],
                ['Project manager', p.manager],
                ['Days left', daysBetween(TODAY, p.finish)],
              ]}
            />
          </Pane>
          {money && (
            <Pane title="Cost">
              <KV
                items={[
                  ['Budget', short(p.budget)],
                  ...(cost.length
                    ? ([
                        ['Committed', short(sum(cost, 'committed'))],
                        ['Actual', short(sum(cost, 'actual'))],
                      ] as [string, string][])
                    : []),
                  ['Forecast', short(p.forecast)],
                ]}
              />
              <div style={{ marginTop: 10 }}>
                <Chip tone={over > 0 ? 'y' : 'g'}>
                  {over > 0
                    ? `${short(over)} over budget, ${((over / (p.budget || 1)) * 100).toFixed(1)}%`
                    : over < 0
                      ? `${short(-over)} under budget`
                      : 'On budget'}
                </Chip>
              </div>
            </Pane>
          )}
          <Files e="projects" id={p._id} />
          <Pane title="Milestones">
            {miles
              .filter((m) => m.projectId === p._id && m.status !== 'Done')
              .slice(0, 4)
              .map((m) => (
                <div key={m._id} className="kv">
                  <Link className="link" to={screenPath('E36')}>
                    {m.name}
                  </Link>
                  <span className="row nowrap">
                    {day(m.forecast, false)} <Chip>{m.status}</Chip>
                  </span>
                </div>
              ))}
          </Pane>
        </div>
      </div>
      {adding && (
        <Dialog drawer title="Add task" onClose={() => setAdding(false)}>
          <RecordForm
            e="tasks"
            start={{ project: p._id }}
            onDone={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        </Dialog>
      )}
      {pick && (
        <Dialog title={`Floor ${pick[0] || 'G'}, ${pick[1].toLowerCase()}`} onClose={() => setPick(undefined)}>
          <p>{grid?.cell(pick[0], pick[1])}</p>
          {found.map((t) => (
            <div key={t._id} className="kv">
              <Link className="link" to={screenPath('E39', t._id)}>
                {t.title}
              </Link>
              <Chip>{t.status}</Chip>
            </div>
          ))}
          {!found.length && <p className="muted">No task is recorded for this floor and trade.</p>}
        </Dialog>
      )}
    </>
  );
}
export function Schedule() {
  const all = useRows('tasks');
  const projects = [...new Set(all.map((t) => t.project))];
  const [chosen, setP] = useState('');
  const p = chosen || projects[0];
  const [zoom, setZoom] = useState('Weeks');
  const nav = useNavigate();
  const list = all.filter((t) => t.project === p);
  const [from, setFrom] = useState(monday(inDays(-21)));
  const px = { Days: 22, Weeks: 12, Months: 6 }[zoom]!;
  const days = 84,
    L = 270,
    W = L + days * px;
  const groups = [...new Set(list.map((t) => t.trade))];
  let y = 40;
  const x = (d: string) => L + daysBetween(from, d) * px;
  const rowsOut = groups.map((g) => {
    const gy = y;
    y += 32;
    const kids = list
      .filter((t) => t.trade === g)
      .map((t) => {
        const ty = y;
        y += 36;
        return { t, ty };
      });
    return { g, gy, kids };
  });
  const H = y + 24;
  const every = zoom === 'Months' ? 14 : 7;
  return (
    <>
      <Head title="Schedule" sub="Each bar runs from the start to the due date and fills as work is done">
        <Seg label="Zoom" value={zoom} options={['Days', 'Weeks', 'Months']} onChange={setZoom} />
        <Btn onClick={() => setFrom(inDays(-28, from))}>Earlier</Btn>
        <Btn onClick={() => setFrom(inDays(28, from))}>Later</Btn>
        <Btn kind="primary" icon="plus" onClick={() => nav(screenPath('E38'))}>
          Add task
        </Btn>
      </Head>
      <div style={{ maxWidth: 340 }}>
        <Input label="Project" value={p} options={projects} onChange={(v) => v && setP(v)} />
      </div>
      {!list.length && <p className="note">No tasks yet. Add tasks with start and due dates to see the schedule.</p>}
      <div className="pane scroll">
        <svg
          width={W}
          height={H}
          style={{ display: 'block' }}
          fontSize="13"
          role="img"
          aria-label={`Schedule for ${p}`}
        >
          {Array.from({ length: Math.ceil(days / every) }, (_, k) => {
            const d = new Date(from + 'T00:00:00');
            d.setDate(d.getDate() + k * every);
            return (
              <g key={k}>
                <rect x={L + k * every * px} width={every * px} height={H} fill={k % 2 ? '#F5F7F6' : '#fff'} />
                <text x={L + k * every * px + 8} y="25" fontWeight="600" fill="#55655F">
                  {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </text>
              </g>
            );
          })}
          {rowsOut.map(({ g, gy, kids }) => (
            <g key={g}>
              <rect y={gy} width={W} height="32" fill="#DCEBE5" />
              <text x="16" y={gy + 21} fontWeight="700">
                {g}
              </text>
              {kids.map(({ t, ty }) => {
                const a = Math.max(L, x(t.start)),
                  w = Math.max(0, Math.min(W, x(t.due) + px) - a),
                  c = t.priority === 'High' ? '#B93527' : '#0E5A47';
                return (
                  <g key={t._id} style={{ cursor: 'pointer' }} onClick={() => nav(screenPath('E39', t._id))}>
                    <path d={`M0 ${ty + 36}H${W}`} stroke="#DFE5E3" />
                    <text x="28" y={ty + 22}>
                      {t.title}
                    </text>
                    <text x={L - 12} y={ty + 22} textAnchor="end" fill="#55655F">
                      {t.done}%
                    </text>
                    <rect x={a} y={ty + 8} width={w} height="17" fill="#fff" stroke={c} strokeWidth="1.5" />
                    <rect x={a} y={ty + 8} width={(w * t.done) / 100} height="17" fill={c} />
                    <title>{`${t.title}: ${day(t.start)} to ${day(t.due)}`}</title>
                  </g>
                );
              })}
            </g>
          ))}
          <path d={`M${L} 0V${H}`} stroke="#CBD4D1" />
          {x(TODAY) >= L && x(TODAY) <= W && (
            <>
              <path d={`M${x(TODAY) + px / 2} 34V${H - 20}`} stroke="#18231F" strokeWidth="2" />
              <rect x={x(TODAY) + px / 2 - 26} y={H - 20} width="52" height="20" fill="#18231F" />
              <text x={x(TODAY) + px / 2} y={H - 6} fill="#fff" textAnchor="middle" fontWeight="600">
                Today
              </text>
            </>
          )}
        </svg>
      </div>
      <p className="small muted">Red bars are high priority work that can delay the finish date.</p>
    </>
  );
}
const usual = [
  'Substructure',
  'Blockwork',
  'RCC structure',
  'Plaster and waterproofing',
  'Services',
  'Finishes',
  'External and preliminaries',
];
export function BoqEditor() {
  const all = useRows('boqItems');
  const [sec, setSec] = useState('Blockwork');
  const [on, setOn] = useState('');
  const [adding, setAdding] = useState(false);
  const mayEdit = can('boqItems', 'edit');
  const sections = [...new Set([...usual, ...all.map((r) => r.section as string)])];
  const [gone, setGone] = useState<Rec>();
  const parts = useRows('rateParts');
  const nav = useNavigate();
  const list = all.filter((r) => r.section === sec);
  const sel = list.find((r) => r._id === on) ?? list[0];
  const amount = (r: Rec) => r.qty * r.rate;
  const total = all.reduce((n, r) => n + amount(r), 0);
  const save = (r: Rec, v: object) =>
    void edit('boqItems', r._id, v, r.version).then(
      () => toast('Saved'),
      (x: Error) => toast(x.message, true),
    );
  const change = (r: Rec, k: string, v: string) => {
    const n = Number(v);
    if (v !== '' && Number.isFinite(n) && n >= 0) save(r, { [k]: n });
  };
  const no = (x: string) => sections.indexOf(x) + 1;
  const next = `${no(sec)}.${Math.max(0, ...list.map((r) => +String(r.item).split('.')[1] || 0)) + 1}`;
  const mine = sel ? parts.filter((p) => p.item === sel.item) : [];
  return (
    <>
      <Head title="Bill of quantities" sub={`${all.length} items, ${short(total)}`}>
        <Btn icon="upload" onClick={() => nav(screenPath('E49'))}>
          Import
        </Btn>
        <Btn onClick={() => nav(screenPath('E50'))}>Compare revisions</Btn>
        <Btn
          icon="download"
          onClick={() =>
            csv(
              'BOQ',
              ['Item', 'Description', 'Section', 'Unit', 'Quantity', 'Rate', 'Amount'],
              all.map((r) => [r.item, r.desc, r.section, r.unit, r.qty, r.rate, amount(r)]),
            )
          }
        >
          Export
        </Btn>
      </Head>
      <div className="split" style={{ alignItems: 'flex-start' }}>
        <Pane flush title="Sections" className="fix">
          {sections.map((s) => (
            <button
              key={s}
              className="link"
              aria-pressed={s === sec}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                width: '100%',
                padding: '11px 16px',
                textDecoration: 'none',
                color: 'var(--ink)',
                fontWeight: s === sec ? 680 : 400,
                background: s === sec ? 'var(--wash)' : undefined,
                borderBottom: '1px solid #dfe5e3',
              }}
              onClick={() => setSec(s)}
            >
              <span>
                {no(s)}. {s}
              </span>
              <span className="muted">
                {short(all.filter((r) => r.section === s).reduce((n, r) => n + amount(r), 0))}
              </span>
            </button>
          ))}
        </Pane>
        <div className="col" style={{ flex: 3 }}>
          <Pane
            flush
            title={sec}
            actions={
              can('boqItems', 'create') && (
                <Btn icon="plus" onClick={() => setAdding(true)}>
                  Add item
                </Btn>
              )
            }
          >
            <Table
              head={['Item', 'Description', 'Unit', '>Quantity', '>Rate, ₹', '>Amount', '']}
              on={list.indexOf(sel!)}
              rows={list.map((r) => [
                <button className="link" onClick={() => setOn(r._id)}>
                  {r.item}
                </button>,
                <input
                  className="input"
                  style={{ minWidth: 240 }}
                  disabled={!mayEdit}
                  aria-label={`Description of ${r.item}`}
                  defaultValue={r.desc}
                  key={r.desc}
                  onBlur={(e) => e.target.value !== r.desc && save(r, { desc: e.target.value })}
                />,
                r.unit,
                <input
                  className="input right"
                  style={{ width: 100 }}
                  type="number"
                  min={0}
                  disabled={!mayEdit}
                  aria-label={`Quantity of ${r.item}`}
                  defaultValue={r.qty}
                  key={`q${r.qty}`}
                  onBlur={(e) => +e.target.value !== r.qty && change(r, 'qty', e.target.value)}
                />,
                <input
                  className="input right"
                  style={{ width: 100 }}
                  type="number"
                  min={0}
                  disabled={!mayEdit}
                  aria-label={`Rate of ${r.item}`}
                  defaultValue={r.rate}
                  key={`r${r.rate}`}
                  onBlur={(e) => +e.target.value !== r.rate && change(r, 'rate', e.target.value)}
                />,
                inr(amount(r)),
                can('boqItems', 'delete') ? (
                  <button className="iconbtn" aria-label={`Remove ${r.item}`} onClick={() => setGone(r)}>
                    ×
                  </button>
                ) : (
                  ''
                ),
              ])}
              total={['', 'Section total', '', '', '', inr(list.reduce((n, r) => n + amount(r), 0)), '']}
            />
          </Pane>
          {sel && (
            <div className="split">
              <Pane flush className="wide" title={`Item ${sel.item} rate build-up, per ${sel.unit}`}>
                {mine.length ? (
                  <Table
                    head={['Component', '>Quantity', '>Rate', '>Amount']}
                    rows={mine.map((p) => [p.part, `${num(p.qty)} ${p.unit}`, inr(p.rate, 2), inr(p.qty * p.rate, 2)])}
                    total={[
                      'Rate',
                      '',
                      '',
                      inr(
                        mine.reduce((n, p) => n + p.qty * p.rate, 0),
                        2,
                      ),
                    ]}
                  />
                ) : (
                  <p className="pad muted">No rate build-up yet. Add components under Rate analysis.</p>
                )}
              </Pane>
              <Pane title="Linked to">
                <KV
                  items={[
                    ['Cost code', sel.code],
                    ['Section', sel.section],
                    ['Amount', inr(amount(sel))],
                  ]}
                />
                <p style={{ marginTop: 12 }}>
                  <Link className="link" to={screenPath('E48', sel._id)}>
                    Open item details
                  </Link>
                </p>
              </Pane>
            </div>
          )}
        </div>
      </div>
      {adding && (
        <Dialog drawer title="Add BOQ item" onClose={() => setAdding(false)}>
          <RecordForm
            e="boqItems"
            start={{ item: next, section: sec, code: list[0]?.code }}
            onCancel={() => setAdding(false)}
            onDone={(r) => {
              setAdding(false);
              if (r) {
                setSec(r.section);
                setOn(r._id);
              }
            }}
          />
        </Dialog>
      )}
      {gone && (
        <Dialog title={`Remove item ${gone.item}?`} onClose={() => setGone(undefined)}>
          <p>{gone.desc} will be deleted. This cannot be undone.</p>
          <div className="row">
            <Btn
              kind="danger"
              onClick={async () => {
                await remove('boqItems', gone._id);
                setGone(undefined);
                toast('Item removed');
              }}
            >
              Remove item
            </Btn>
            <Btn onClick={() => setGone(undefined)}>Keep it</Btn>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function BoqImport() {
  const [text, set] = useState('');
  const nav = useNavigate();
  const sample =
    'Item,Description,Section,Unit,Quantity,Rate,Cost code\n6.2,Granite skirting,Finishes,m,2150,320,CC-600\n6.3,Wall putty and paint,Finishes,m²,58000,185,CC-600';
  const parsed = useMemo(
    () =>
      text
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .filter(Boolean)
        .map((l, i) => {
          const c = (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((x) =>
            x.replace(/,$/, '').replace(/^"|"$/g, '').replaceAll('""', '"').trim(),
          );
          const [item, desc, section, unit, qty, rate, code] = c;
          const errs = [
            !item && 'item number is missing',
            !desc && 'description is missing',
            !section && 'section is missing',
            !unit && 'unit is missing',
            !(+qty > 0) && 'quantity must be above 0',
            !(+rate > 0) && 'rate must be above 0',
          ].filter(Boolean);
          return {
            line: i + 2,
            errs,
            r: { item, desc, section, unit, qty: +qty, rate: +rate, code: code || 'CC-100' },
          };
        }),
    [text],
  );
  const good = parsed.filter((p) => !p.errs.length);
  return (
    <>
      <Head title="BOQ import" sub="Choose a CSV file or paste rows. Nothing is saved until you import.">
        <Btn
          icon="download"
          onClick={() => {
            const [h, ...b] = sample.split('\n').map((l) => l.split(','));
            csv('BOQ template', h, b);
          }}
        >
          Download template
        </Btn>
      </Head>
      <div className="split">
        <Pane title="1. Add rows">
          <label className="field">
            <span>CSV file</span>
            <input
              className="input"
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) set(await f.text());
              }}
            />
          </label>
          <div style={{ height: 14 }} />
          <Input label="Or paste here, with the heading row" type="long" value={text} onChange={set} />
          <div style={{ marginTop: 12 }}>
            <Btn onClick={() => set(sample)}>Use example rows</Btn>
          </div>
        </Pane>
        <Pane
          flush
          className="wide"
          title={`2. Check ${parsed.length} rows`}
          actions={
            <Btn
              kind="primary"
              disabled={!good.length}
              onClick={async () => {
                let n = 0;
                const refused: string[] = [];
                for (const g of good) {
                  try {
                    await add('boqItems', g.r);
                    n++;
                  } catch (x) {
                    refused.push(`line ${g.line}: ${(x as Error).message}`);
                  }
                }
                if (refused.length)
                  return toast(`${n} imported. Not imported: ${refused.slice(0, 3).join('; ')}`, true);
                toast(`${n} items imported`);
                nav(screenPath('E47'));
              }}
            >
              Import {good.length} correct rows
            </Btn>
          }
        >
          {parsed.length ? (
            <Table
              head={['Line', 'Item', 'Description', '>Quantity', '>Rate', 'Result']}
              rows={parsed.map((p) => [
                p.line,
                p.r.item,
                p.r.desc,
                p.r.qty || '',
                p.r.rate || '',
                p.errs.length ? (
                  <span style={{ color: 'var(--red)' }}>{p.errs.join(', ')}</span>
                ) : (
                  <Chip tone="g">Correct</Chip>
                ),
              ])}
            />
          ) : (
            <p className="pad muted">Rows will show here with any errors.</p>
          )}
        </Pane>
      </div>
    </>
  );
}
export function BoqRevisions() {
  const all = useRows('boqs');
  const names = [...new Set(all.map((x) => x.project as string))].sort();
  const [chosen, set] = useState('');
  const project = chosen || names[0];
  const list = all.filter((x) => x.project === project).sort((x, y) => y.rev - x.rev);
  const [b, a] = list;
  return (
    <>
      <Head title="BOQ revisions" sub={project} />
      {names.length > 1 && (
        <div style={{ maxWidth: 360 }}>
          <Input label="Project" value={project} options={names} onChange={(x) => x && set(x)} />
        </div>
      )}
      {a && b && (
        <Figs
          items={[
            [`Revision ${a.rev}, ${a.status.toLowerCase()}`, short(a.amount), `${a.items} items`],
            [`Revision ${b.rev}, ${b.status.toLowerCase()}`, short(b.amount), `${b.items} items`],
            ['Difference', inr(b.amount - a.amount), b.change],
          ]}
        />
      )}
      <Pane flush title="All revisions">
        <Table
          head={['BOQ', '>Revision', 'Date', 'What changed', '>Amount', 'Status', '']}
          rows={list.map((r) => [
            r.no,
            r.rev,
            day(r.date),
            r.change,
            inr(r.amount),
            <Chip>{r.status}</Chip>,
            <div className="row">
              <Actions e="boqs" r={r} small />
            </div>,
          ])}
        />
      </Pane>
    </>
  );
}
export function RateAnalysis() {
  const parts = useRows('rateParts'),
    items = useRows('boqItems');
  const [chosen, set] = useState('');
  const it = chosen || (parts[0]?.item ?? items[0]?.item ?? '');
  const mine = parts.filter((p) => p.item === it),
    item = items.find((i) => i.item === it);
  const total = mine.reduce((n, p) => n + p.qty * p.rate, 0);
  const save = (p: Rec, v: object) => void edit('rateParts', p._id, v).catch((x: Error) => toast(x.message, true));
  return (
    <>
      <Head title="Rate analysis" sub="Change a quantity or rate to see the effect on the item rate">
        <Btn
          icon="plus"
          disabled={!item || !can('rateParts', 'create')}
          onClick={() =>
            add('rateParts', { part: 'New component', item: it, kind: 'Material', qty: 1, unit: 'no', rate: 0 })
          }
        >
          Add component
        </Btn>
        <Btn
          kind="primary"
          disabled={!item || Math.abs(total - item.rate) < 0.01 || !can('boqItems', 'edit')}
          onClick={async () => {
            await edit('boqItems', item!._id, { rate: +total.toFixed(2) }, item!.version);
            toast('BOQ rate updated');
          }}
        >
          Use this rate in the BOQ
        </Btn>
      </Head>
      <div style={{ maxWidth: 420 }}>
        <Input label="BOQ item" value={it} options={items.map((i) => i.item)} onChange={(v) => v && set(v)} />
        <p className="muted" style={{ marginTop: 6 }}>
          {item?.desc}
        </p>
      </div>
      <Figs
        items={[
          ['Calculated rate', inr(total, 2)],
          ['Rate in BOQ', inr(item?.rate ?? 0, 2)],
          ['Difference', inr(total - (item?.rate ?? 0), 2)],
        ]}
      />
      <Pane flush>
        {mine.length ? (
          <Table
            head={['Component', 'Type', '>Quantity', 'Unit', '>Rate, ₹', '>Amount', '']}
            rows={mine.map((p) => [
              <input
                className="input"
                aria-label="Component"
                key={p.part}
                defaultValue={p.part}
                onBlur={(e) => e.target.value !== p.part && save(p, { part: e.target.value })}
              />,
              p.kind,
              <input
                className="input right"
                style={{ width: 100 }}
                aria-label="Quantity"
                type="number"
                key={`qty${p.qty}`}
                defaultValue={p.qty}
                onBlur={(e) => +e.target.value !== p.qty && save(p, { qty: +e.target.value })}
              />,
              p.unit,
              <input
                className="input right"
                style={{ width: 110 }}
                aria-label="Rate"
                type="number"
                key={`rate${p.rate}`}
                defaultValue={p.rate}
                onBlur={(e) => +e.target.value !== p.rate && save(p, { rate: +e.target.value })}
              />,
              inr(p.qty * p.rate, 2),
              <button
                className="iconbtn"
                aria-label={`Remove ${p.part}`}
                onClick={() => remove('rateParts', p._id).catch((x: Error) => toast(x.message, true))}
              >
                ×
              </button>,
            ])}
            total={['Rate', '', '', '', '', inr(total, 2), '']}
          />
        ) : (
          <div className="empty">
            <b>No components yet</b>
            <p>Add materials, labour and overhead to build this rate.</p>
          </div>
        )}
      </Pane>
    </>
  );
}
export function EstimateComparison() {
  const all = useRows('costs');
  const names = [...new Set(all.map((x) => x.project as string))].sort();
  const [chosen, set] = useState('');
  const project = chosen || names[0];
  const c = all.filter((x) => x.project === project);
  return (
    <>
      <Head title="Estimate comparison" sub="First estimate against the approved budget" />
      <div style={{ maxWidth: 360 }}>
        <Input label="Project" value={project} options={names} onChange={(x) => x && set(x)} />
      </div>
      <Figs
        items={[
          ['Estimate', short(sum(c, 'estimate'))],
          ['Approved budget', short(sum(c, 'budget'))],
          ['Difference', short(sum(c, 'budget') - sum(c, 'estimate'))],
        ]}
      />
      <Pane flush>
        <Table
          head={['Cost code', '>Estimate', '>Budget', '>Difference', '>Change']}
          rows={c.map((x) => [
            `${x.code} ${x.name}`,
            inr(x.estimate),
            inr(x.budget),
            inr(x.budget - x.estimate),
            x.estimate ? `${(((x.budget - x.estimate) / x.estimate) * 100).toFixed(1)}%` : '',
          ])}
          total={[
            'Total',
            inr(sum(c, 'estimate')),
            inr(sum(c, 'budget')),
            inr(sum(c, 'budget') - sum(c, 'estimate')),
            '',
          ]}
        />
      </Pane>
    </>
  );
}
export function DrawingViewer() {
  const { id } = useParams();
  const all = useRows('drawings');
  const d = id ? all.find((x) => x._id === id) : all[0];
  const [zoom, setZoom] = useState(100);
  const files = useFiles('drawings', d?._id).data?.data ?? [];
  const [pick, setPick] = useState('');
  if (!d)
    return (
      <div className="pane empty">
        <b>{id ? 'This drawing was not found' : 'No drawings yet'}</b>
        <Link className="btn" to={screenPath('E170')}>
          Go to drawings
        </Link>
      </div>
    );
  const f = files.find((x) => x.id === pick) ?? files[0];
  const others = all.filter((x) => x.no === d.no && x.projectId === d.projectId);
  return (
    <>
      <Head title={`${d.no}, ${d.title}`} sub={`${d.project}. Revision ${d.rev}, issued by ${d.by} on ${day(d.date)}`}>
        <Chip>{d.status}</Chip>
        <Actions e="drawings" r={d} />
      </Head>
      {d.status === 'Superseded' && (
        <p className="note">
          <b>Do not build from this drawing.</b> A newer revision exists.
        </p>
      )}
      <div className="split">
        <Pane
          className="wide"
          title="Drawing"
          actions={
            f?.mime.startsWith('image/') && (
              <>
                <Btn aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}>
                  −
                </Btn>
                <span>{zoom}%</span>
                <Btn aria-label="Zoom in" disabled={zoom >= 300} onClick={() => setZoom(zoom + 25)}>
                  +
                </Btn>
              </>
            )
          }
        >
          {files.length > 1 && (
            <div style={{ maxWidth: 360, marginBottom: 12 }}>
              <Input label="File" value={f!.id} pairs={files.map((x) => [x.id, x.name])} onChange={setPick} />
            </div>
          )}
          {f ? (
            <Preview e="drawings" id={d._id} f={f} zoom={zoom} />
          ) : (
            <div className="empty">
              <b>No drawing file is attached</b>
              <p>Add a PDF or picture under Files.</p>
            </div>
          )}
        </Pane>
        <div className="col fix">
          <Pane title="What changed">
            <p>{d.change || 'Nothing was written.'}</p>
          </Pane>
          <Files e="drawings" id={d._id} />
          <Pane title="Revisions">
            {others.map((o) => (
              <div key={o._id} className="kv">
                <Link className="link" to={screenPath('E171', o._id)}>
                  Revision {o.rev}, {day(o.date)}
                </Link>
                <Chip>{o.status}</Chip>
              </div>
            ))}
          </Pane>
        </div>
      </div>
    </>
  );
}
const Side = ({ d }: { d: Rec }) => {
  const f = useFiles('drawings', d._id).data?.data[0];
  return (
    <Pane title={`Revision ${d.rev}`}>
      {f ? <Preview e="drawings" id={d._id} f={f} /> : <p className="muted">No file is attached.</p>}
    </Pane>
  );
};
function NewRevision({ cur, onClose }: { cur: Rec; onClose: () => void }) {
  const last = String(cur.rev);
  const [rev, setRev] = useState(
    /^[A-Y]$/.test(last) ? String.fromCharCode(last.charCodeAt(0) + 1) : /^\d+$/.test(last) ? String(+last + 1) : '',
  );
  const [change, setChange] = useState('');
  const [file, setFile] = useState<File>();
  const [err, setErr] = useState<Record<string, string>>({});
  return (
    <Dialog title={`New revision of ${cur.no}`} onClose={onClose}>
      <div className="grid">
        <Input label="Revision" value={rev} error={err.rev} onChange={setRev} />
        <Input label="What changed" type="long" value={change} error={err.change} onChange={setChange} />
      </div>
      <div className="row">
        <Upload
          label={file ? 'Choose another file' : 'Choose the drawing file'}
          multiple={false}
          onPick={([f]) => setFile(f)}
        />
        <span className="muted">{file?.name}</span>
      </div>
      <div className="row">
        <Btn
          kind="primary"
          onClick={async () => {
            const bad = {
              ...(!rev.trim() && { rev: 'Enter the revision' }),
              ...(!change.trim() && { change: 'Say what changed' }),
            };
            setErr(bad as Record<string, string>);
            if (Object.keys(bad).length) return;
            const d = await add('drawings', {
              no: cur.no,
              title: cur.title,
              discipline: cur.discipline,
              projectId: cur.projectId,
              rev: rev.trim(),
              date: TODAY,
              by: session().me!.user.name,
              change: change.trim(),
              clientVisible: !!cur.clientVisible,
            });
            if (file) await upload('drawings', d._id, [file]);
            toast('New revision added. It waits for approval.');
            onClose();
          }}
        >
          Add revision
        </Btn>
        <Btn onClick={onClose}>Cancel</Btn>
      </div>
    </Dialog>
  );
}
export function DrawingRevisions() {
  const all = useRows('drawings');
  const key = (d: Rec) => `${d.no}, ${d.project}`;
  const nos = [...new Set(all.map(key))].sort();
  const [chosen, set] = useState('');
  const [adding, setAdding] = useState(false);
  const no = chosen || nos.find((n) => all.filter((d) => key(d) === n).length > 1) || nos[0];
  const list = all.filter((d) => key(d) === no).sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length)
    return (
      <div className="pane empty">
        <b>No drawings yet</b>
        <Link className="btn" to={screenPath('E170')}>
          Go to drawings
        </Link>
      </div>
    );
  return (
    <>
      <Head title="Drawing revisions" sub="See an old and a new revision side by side">
        {can('drawings', 'create') && (
          <Btn kind="primary" icon="upload" onClick={() => setAdding(true)}>
            Add revision
          </Btn>
        )}
      </Head>
      {adding && <NewRevision cur={list[0]} onClose={() => setAdding(false)} />}
      <div style={{ maxWidth: 420 }}>
        <Input label="Drawing" value={no} options={nos} onChange={(v) => v && set(v)} />
      </div>
      {list.length > 1 && (
        <div className="split">
          <Side key={list[1]._id} d={list[1]} />
          <Side key={list[0]._id} d={list[0]} />
        </div>
      )}
      <Pane flush>
        <Table
          head={['Drawing', 'Revision', 'Date', 'What changed', 'Status']}
          rows={list.map((d) => [
            <Link className="link" to={screenPath('E171', d._id)}>
              {d.no}
            </Link>,
            d.rev,
            day(d.date),
            d.change,
            <Chip>{d.status}</Chip>,
          ])}
        />
      </Pane>
    </>
  );
}
