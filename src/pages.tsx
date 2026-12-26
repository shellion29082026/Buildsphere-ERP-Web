import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { add, api, edit, put, refresh, useGet, useRows, type Rec } from '@buildsphere/data';
import {
  Avatar,
  Bar,
  Btn,
  Chip,
  day,
  Figs,
  Head,
  Icon,
  initials,
  Input,
  inr,
  KV,
  num,
  Pane,
  screenPath,
  Seg,
  short,
  sum,
  Table,
  toast,
  TODAY,
  Upload,
  upload,
} from '@buildsphere/ui';

export { Notifications as Notices } from '@buildsphere/ui';
export function Dashboard() {
  const wo = useRows('workOrders', { status: 'In progress' }),
    bills = useRows('raBills'),
    ret = useRows('retentions', { kind: 'Retention' }),
    docs = useRows('compliance', { status: ['Expiring', 'Expired'] });
  const by = (s: string) => bills.filter((b) => b.status === s);
  const paid = by('Paid'),
    review = by('Waiting'),
    ready = by('Approved');
  const nav = useNavigate();
  return (
    <>
      <Head title="What you are owed" sub={`${wo.length} active work orders`} />
      <div className="split" style={{ gap: 0 }}>
        <div className="pane pad" style={{ background: 'var(--deep)', color: '#fff', flex: 1.4 }}>
          <p>Under review or ready for payment</p>
          <div style={{ fontSize: 'clamp(32px,4vw,46px)', fontWeight: 680, fontStretch: '112%', lineHeight: 1.25 }}>
            {inr(sum([...review, ...ready], 'net'))}
          </div>
          <p>
            {ready.length ? `${ready.length} certified` : 'Nothing certified yet'}, {review.length} under review
          </p>
        </div>
        <div style={{ flex: 2 }}>
          <Figs
            items={[
              ['Held as retention', inr(sum(ret, 'held') - sum(ret, 'released')), 'Released after the defect period'],
              ['Paid', inr(sum(paid, 'net')), `${paid.length} RA bills`],
              ['Order value', short(sum(wo, 'value')), `${wo.length} orders`],
            ]}
          />
        </div>
      </div>
      <div className="split">
        <div className="col wide">
          <Pane flush title="Active work orders">
            <Table
              head={['Work order', 'Site', 'Measured', '>Value', 'Finish']}
              rows={wo.map((w) => [
                <>
                  <Link className="link" to={screenPath('C10', w._id)}>
                    {w.no}
                  </Link>
                  <div className="small muted">{w.work}</div>
                </>,
                w.project,
                <div style={{ minWidth: 130 }}>
                  <span className="small">{w.done}%</span>
                  <Bar value={w.done} />
                </div>,
                short(w.value),
                day(w.finish),
              ])}
            />
          </Pane>
          <Pane flush title="Recent payments">
            <Table
              head={['Bill', 'Work order', 'Submitted', '>Amount']}
              rows={paid.map((b) => [b.no, b.order, day(b.date), inr(b.net)])}
            />
          </Pane>
        </div>
        <Pane title="Needs action">
          {docs.map((d) => (
            <div key={d._id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid #dfe5e3' }}>
              <Icon name="warning" fill />
              <div style={{ flex: 1 }}>
                <b>
                  {d.doc} {d.status === 'Expired' ? 'has expired' : `expires ${day(d.expires)}`}
                </b>
                <div className="small muted">Upload the renewed document to keep getting paid</div>
              </div>
            </div>
          ))}
          {!docs.length && (
            <p className="muted" style={{ paddingBottom: 14 }}>
              Your documents are valid.
            </p>
          )}
          <div className="row wrap">
            <Btn kind="primary" onClick={() => nav(screenPath('C12'))}>
              Submit measurement
            </Btn>
            <Btn onClick={() => nav(screenPath('C06'))}>Open documents</Btn>
          </div>
        </Pane>
      </div>
    </>
  );
}
const NoOrders = () => (
  <div className="pane empty">
    <b>No work orders yet</b>
    <p>Work orders show here after a builder connects your account and gives you work.</p>
  </div>
);
export function WorkOrder() {
  const { id } = useParams();
  const all = useRows('workOrders');
  const w = id ? all.find((x) => x._id === id) : all[0];
  const bills = useRows('raBills').filter((x) => x.orderId === w?._id),
    ms = useRows('measurements').filter((x) => x.orderId === w?._id),
    items = useRows('workOrderItems').filter((x) => x.orderId === w?._id),
    builder = useRows('contractorProjects').find((x) => x._id === w?.projectId)?.builder;
  if (!w) return <NoOrders />;
  const measured = (item: string) =>
    sum(
      ms.filter((m) => m.item === item && m.status === 'Approved'),
      'accepted',
    );
  return (
    <>
      <Head title={`${w.no}, ${w.work.toLowerCase()}`} sub={[w.project, builder].filter(Boolean).join(', ')}>
        <Chip>{w.status}</Chip>
        <Link className="btn" to={screenPath('C11')}>
          Update progress
        </Link>
        <Link className="btn primary" to={screenPath('C12')} state={{ order: w._id }}>
          Submit measurement
        </Link>
      </Head>
      <div className="split">
        <div className="col wide">
          <Pane flush title="Items and rates">
            {items.length ? (
              <Table
                head={['Item', 'Unit', '>Quantity', '>Rate', '>Amount', 'Accepted so far']}
                rows={items.map((i) => {
                  const pct = i.qty ? Math.round((measured(i.item) / i.qty) * 100) : 0;
                  return [
                    i.item,
                    i.unit,
                    num(i.qty),
                    inr(i.rate),
                    inr(i.qty * i.rate),
                    <div style={{ minWidth: 110 }}>
                      <span className="small">{pct}%</span>
                      <Bar value={pct} />
                    </div>,
                  ];
                })}
                total={['Total', '', '', '', inr(items.reduce((n, i) => n + i.qty * i.rate, 0)), '']}
              />
            ) : (
              <p className="pad muted">
                The builder has not added items and rates yet. They are needed before you can bill.
              </p>
            )}
          </Pane>
          <Pane flush title="Measurements">
            {ms.length ? (
              <Table
                head={['Number', 'Item', 'Place', '>Claimed', '>Accepted', 'Status']}
                rows={ms.map((m) => [
                  m.no,
                  m.item,
                  m.place,
                  `${num(m.claimed)} ${m.unit}`,
                  m.status === 'Waiting' ? 'Not checked' : `${num(m.accepted)} ${m.unit}`,
                  <Chip>{m.status}</Chip>,
                ])}
              />
            ) : (
              <p className="pad muted">No measurements yet.</p>
            )}
          </Pane>
          <Pane flush title="Bills">
            {bills.length ? (
              <Table
                head={['Bill', 'Submitted', '>Work done', '>Net', 'Status']}
                rows={bills.map((b) => [b.no, day(b.date), inr(b.work), inr(b.net), <Chip>{b.status}</Chip>])}
              />
            ) : (
              <p className="pad muted">No bills yet. Submit a bill after your measurement is accepted.</p>
            )}
          </Pane>
        </div>
        <Pane title="Terms">
          <KV
            items={[
              ['Value', inr(w.value)],
              ['Start', day(w.start)],
              ['Finish', day(w.finish)],
              ['Retention', `${w.retention}% of each bill`],
            ]}
          />
        </Pane>
      </div>
    </>
  );
}
type Wall = { at: string; l: string; h: string; less: string };
const blank = { at: '', l: '', h: '', less: '0' };
export function Measure() {
  const wo = useRows('workOrders', { status: 'In progress' }),
    items = useRows('workOrderItems');
  const from = (useLocation().state as { order?: string } | null)?.order;
  const [order, setOrder] = useState(from ?? wo[0]?._id ?? '');
  const own = items.filter((i) => i.orderId === order);
  const [item, setItem] = useState('');
  const it = own.find((i) => i._id === item) ?? own[0];
  const [place, setPlace] = useState('');
  const [walls, set] = useState<Wall[]>([blank]);
  const [qty, setQty] = useState<number | ''>('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [err, setErr] = useState('');
  const nav = useNavigate();
  if (!wo.length) return <NoOrders />;
  const byWall = it?.unit === 'm²';
  const area = (w: Wall) => Math.max(0, (+w.l || 0) * (+w.h || 0) - (+w.less || 0));
  const total = byWall ? +walls.reduce((n, w) => n + area(w), 0).toFixed(2) : +qty || 0;
  const up = (i: number, x: Partial<Wall>) => set(walls.map((w, j) => (j === i ? { ...w, ...x } : w)));
  const send = async () => {
    setErr('');
    if (!it) return setErr('The builder must add items and rates to this work order first');
    if (!place.trim()) return setErr('Enter the floor or area');
    if (byWall && walls.some((w) => !w.at || area(w) <= 0))
      return setErr('Give every wall a location, length and height');
    if (total <= 0) return setErr('Enter the measured quantity');
    const m = await add('measurements', {
      orderId: order,
      orderItemId: it._id,
      item: it.item,
      place: place.trim(),
      claimed: total,
      unit: it.unit,
      date: TODAY,
    });
    if (byWall)
      await api('POST', `/measurements/${m._id}/comments`, {
        text: walls.map((w) => `${w.at}: ${w.l} x ${w.h} m, less ${w.less || 0} m²`).join('\n'),
      });
    if (photos.length) await upload('measurements', m._id, photos);
    toast(`Measurement ${m.no} sent for checking`);
    nav(screenPath('C13'));
  };
  const cell = (i: number, k: keyof Wall, label: string) => (
    <input
      className="input"
      style={{ width: k === 'at' ? 170 : 90 }}
      aria-label={`${label}, row ${i + 1}`}
      type={k === 'at' ? 'text' : 'number'}
      min={0}
      step="0.01"
      value={walls[i][k]}
      onChange={(e) => up(i, { [k]: e.target.value })}
    />
  );
  return (
    <>
      <Head title="Submit measurement" sub="The site engineer checks it with you before it can be billed">
        <Btn kind="primary" onClick={send}>
          Submit for checking
        </Btn>
      </Head>
      {err && (
        <p role="alert" className="note" style={{ background: 'var(--redw)' }}>
          <b>{err}</b>
        </p>
      )}
      <div className="split">
        <Pane className="wide" title={byWall ? 'Wall by wall' : 'Measured work'}>
          <div className="grid" style={{ marginBottom: 14 }}>
            <Input
              label="Work order"
              value={order}
              pairs={wo.map((w) => [w._id, `${w.no}, ${w.work}`])}
              onChange={(x) => x && setOrder(x)}
            />
            <Input label="Work item" value={it?._id} pairs={own.map((i) => [i._id, i.item])} onChange={setItem} />
            <Input label="Floor or area" value={place} onChange={setPlace} />
            {!byWall && it && <Input label={`Quantity, ${it.unit}`} type="number" value={qty} onChange={setQty} />}
          </div>
          {byWall && (
            <>
              <Table
                head={['Location', 'Length, m', 'Height, m', 'Openings, m²', '>Area', '']}
                rows={walls.map((w, i) => [
                  cell(i, 'at', 'Location'),
                  cell(i, 'l', 'Length'),
                  cell(i, 'h', 'Height'),
                  cell(i, 'less', 'Openings'),
                  `${area(w).toFixed(2)} m²`,
                  <button
                    className="iconbtn"
                    aria-label={`Remove row ${i + 1}`}
                    disabled={walls.length === 1}
                    onClick={() => set(walls.filter((_, j) => j !== i))}
                  >
                    <Icon name="trash" />
                  </button>,
                ])}
                total={['Total', '', '', '', `${total.toFixed(2)} m²`, '']}
              />
              <div style={{ marginTop: 12 }}>
                <Btn icon="plus" onClick={() => set([...walls, blank])}>
                  Add wall
                </Btn>
              </div>
            </>
          )}
        </Pane>
        <Pane title="Evidence">
          {photos.map((f, i) => (
            <div key={i} className="kv">
              <span style={{ overflowWrap: 'anywhere' }}>{f.name}</span>
              <button
                className="iconbtn"
                aria-label={`Remove ${f.name}`}
                onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
          <div className="row" style={{ margin: '12px 0' }}>
            <Upload label="Add photos" accept="image/*" onPick={(l) => setPhotos([...photos, ...l])} />
            <span className="muted">Photos help the engineer to accept it</span>
          </div>
          <KV
            items={[
              ['Total', `${num(total)} ${it?.unit ?? ''}`],
              ['Estimated value', inr(total * (it?.rate ?? 0))],
            ]}
          />
        </Pane>
      </div>
    </>
  );
}
export function RaBillForm() {
  const wo = useRows('workOrders', { status: 'In progress' }),
    ms = useRows('measurements', { status: 'Approved' }),
    items = useRows('workOrderItems');
  const free = ms.filter((m) => !m.bill);
  const [order, setOrder] = useState(wo.find((w) => free.some((m) => m.orderId === w._id))?._id ?? wo[0]?._id ?? '');
  const [off, setOff] = useState<string[]>([]);
  const nav = useNavigate();
  const w = wo.find((x) => x._id === order);
  if (!w) return <NoOrders />;
  const own = free.filter((m) => m.orderId === order);
  const pick = own.filter((m) => !off.includes(m._id));
  const rate = (m: Rec) => items.find((i) => i._id === m.orderItemId)?.rate ?? 0;
  const work = pick.reduce((n, m) => n + m.accepted * rate(m), 0);
  return (
    <>
      <Head title="Submit RA bill" sub="Choose the accepted measurements to bill">
        <Btn
          kind="primary"
          disabled={!pick.length}
          onClick={async () => {
            const b = put(
              'raBills',
              await api('POST', '/ra-bills', { orderId: order, measurementIds: pick.map((m) => m._id) }),
            );
            refresh();
            toast(`Bill ${b.no} submitted`);
            nav(screenPath('C15'));
          }}
        >
          Submit bill
        </Btn>
      </Head>
      <div className="split">
        <Pane className="wide" flush title="Accepted measurements">
          <div className="pad" style={{ maxWidth: 420 }}>
            <Input
              label="Work order"
              value={order}
              pairs={wo.map((x) => [x._id, `${x.no}, ${x.work}`])}
              onChange={(x) => x && setOrder(x)}
            />
          </div>
          {own.length ? (
            <Table
              head={['', 'Number', 'Item', 'Place', '>Accepted', '>Rate', '>Amount']}
              rows={own.map((m) => [
                <input
                  type="checkbox"
                  className="tick"
                  aria-label={`Bill ${m.no}`}
                  checked={!off.includes(m._id)}
                  onChange={() => setOff(off.includes(m._id) ? off.filter((x) => x !== m._id) : [...off, m._id])}
                />,
                m.no,
                m.item,
                m.place,
                `${num(m.accepted)} ${m.unit}`,
                inr(rate(m)),
                inr(m.accepted * rate(m)),
              ])}
            />
          ) : (
            <p className="pad muted">
              Nothing to bill on this order. Measurements show here after the site engineer accepts them.
            </p>
          )}
        </Pane>
        <Pane title="This bill">
          <KV
            items={[
              ['Work done', inr(work)],
              ['Retention', `${w.retention}% is held back`],
            ]}
          />
          <p className="small muted" style={{ marginTop: 10 }}>
            GST, TDS and the final amount are worked out with the builder's tax settings when you submit.
          </p>
        </Pane>
      </div>
    </>
  );
}
export function Bills() {
  const b = useRows('raBills');
  return (
    <>
      <Head title="Submitted bills">
        <Link className="btn primary" to={screenPath('C14')}>
          Submit RA bill
        </Link>
      </Head>
      <Pane flush>
        <Table
          head={['Bill', 'Work order', 'Submitted', '>Work done', '>GST', '>Deductions', '>Net', 'Status']}
          rows={b.map((x) => [
            x.no,
            x.order,
            day(x.date),
            inr(x.work),
            inr(x.gst),
            inr(x.retention + x.tds + x.recovery),
            inr(x.net),
            <Chip>{x.status}</Chip>,
          ])}
        />
      </Pane>
    </>
  );
}
const Reason = ({ id }: { id: string }) => {
  const note = useGet<{ data: { note?: string }[] }>(`/ra-bills/${id}/history`).data?.data.find((x) => x.note)?.note;
  return note ? (
    <p className="note" style={{ marginTop: 12 }}>
      {note}
    </p>
  ) : null;
};
export function PaymentStatus() {
  const b = useRows('raBills');
  const steps = ['Submitted', 'Site checked', 'Project approval', 'Finance check', 'Paid'];
  return (
    <>
      <Head title="Payment status" sub="Where each bill is now" />
      {!b.length && (
        <div className="pane empty">
          <b>No bills yet</b>
          <p>Each bill you submit shows here.</p>
        </div>
      )}
      {b.map((x) => {
        const at = { Waiting: 2, Returned: 1, Approved: 3, Paid: 5 }[x.status as string] ?? 2;
        return (
          <Pane key={x._id} title={x.no} actions={<b>{inr(x.net)}</b>}>
            <div className="steps">
              {steps.map((s, i) => (
                <div key={s} className={i < at ? 'done' : i === at ? 'now' : ''}>
                  <b>{s}</b>
                </div>
              ))}
            </div>
            {x.status === 'Returned' && <Reason id={x._id} />}
          </Pane>
        );
      })}
    </>
  );
}
export function Attendance() {
  const g = useRows('gang');
  const n = (s: string) => g.filter((x) => x.today === s).length;
  return (
    <>
      <Head title="Labour attendance" sub="Your own record of who worked. The site engineer keeps the official one." />
      <Figs
        items={[
          ['Present', n('Present')],
          ['Half day', n('Half day')],
          ['Absent', n('Absent')],
          [
            'Wages today',
            inr(g.reduce((t, x) => t + (x.today === 'Present' ? x.wage : x.today === 'Half day' ? x.wage / 2 : 0), 0)),
          ],
        ]}
      />
      <div className="pane">
        {g.map((x) => (
          <div
            key={x._id}
            className="row between wrap"
            style={{ padding: '12px 16px', borderBottom: '1px solid #dfe5e3' }}
          >
            <div className="row">
              <Avatar>{initials(x.name)}</Avatar>
              <div>
                <b>{x.name}</b>
                <div className="small muted">{x.trade}</div>
              </div>
            </div>
            <Seg
              label={x.name}
              value={x.today}
              options={['Present', 'Half day', 'Absent']}
              onChange={(v) => edit('gang', x._id, { today: v }).catch((x: Error) => toast(x.message, true))}
            />
          </div>
        ))}
      </div>
    </>
  );
}
