import { useState } from 'preact/hooks';
import type { Hours, MasterBooking, Service, Settings } from '../../shared/types.ts';
import { addDays, hhmm } from '../../shared/time.ts';
import { T, dur, loc, money } from '../i18n/index.ts';
import { api, get } from '../api.ts';
import { AskSheet, Failed, Field, Icon, LangSwitch, MainAction, Row, Screen, Sheet, Skeleton, Toggle, toast, useAction, useLoad } from '../ui.tsx';
import { weekdayName } from '../client/Client.tsx';

interface Data { settings: Settings; services: Service[]; hours: Hours[] }
type Page = 'services' | 'hours' | 'rules' | 'deposit' | 'photos' | 'profile';
type Props = { d: Data; set: (d: Data) => void; back: () => void };

export function SettingsTab({ bot, asClient }: { bot: string; asClient: () => void }) {
  const { data: d, error, reload, set } = useLoad(() => get<Data>('/m/settings'), []), [page, setPage] = useState<Page | null>(null);
  const link = `t.me/${bot}?startapp`;
  if (!d) return <main class="screen"><h1>{T.tab_settings}</h1>{error ? <Failed e={error} retry={reload} /> : <Skeleton />}</main>;
  const p = { d, set, back: () => setPage(null) };
  if (page === 'services') return <Services {...p} />;
  if (page === 'hours') return <HoursPage {...p} />;
  if (page === 'rules') return <Form {...p} title={T.set_rules} keys={['cancel_cutoff_min', 'buffer_min', 'slot_step_min', 'min_notice_min']} />;
  if (page === 'deposit') return <Deposit {...p} />;
  if (page === 'photos') return <Photos {...p} />;
  if (page === 'profile') return <Form {...p} title={T.set_profile} keys={['name', 'name_uz', 'name_gen', 'bio', 'address', 'map_url', 'instagram', 'rating', 'reviews_count']} />;
  return (
    <main class="screen"><h1>{T.tab_settings}</h1>
      <button class="card linkcard" onClick={async () => { try { await navigator.clipboard.writeText('https://' + link); toast(T.copied); } catch { toast(link); } }}><span><span class="muted">{T.set_link}</span><b>{link}</b></span><Icon n="copy" /></button>
      <div class="card rows">
        <Row icon="plus" onClick={() => setPage('services')}>{T.set_services}</Row>
        <Row icon="image" onClick={() => setPage('photos')}>{T.set_photos}</Row>
        <Row icon="clock" onClick={() => setPage('hours')}>{T.set_hours}</Row>
        <Row icon="cal" onClick={() => setPage('rules')}>{T.set_rules}</Row>
        <Row icon="lock" onClick={() => setPage('deposit')}>{T.set_deposit}<small class="muted">{d.settings.deposit_enabled && d.settings.payments_ready ? `${T.set_on}, ${money(d.settings.deposit_amount)}` : T.set_off}</small></Row>
        <Row icon="users" onClick={() => setPage('profile')}>{T.set_profile}</Row>
        <div class="row"><span class="dot"><Icon n="chat" s={20} /></span><span>{T.set_lang}</span><LangSwitch /></div>
        <Row icon="eye" onClick={asClient}>{T.as_client}</Row>
      </div>
    </main>
  );
}

const labels = (): Record<string, [string, string?]> => ({
  name: [T.f_master], name_uz: [T.f_master_uz], name_gen: [T.f_master_gen, T.f_master_gen_hint], bio: [T.f_bio], address: [T.f_address], map_url: [T.f_map, T.f_map_hint], instagram: [T.f_insta], rating: [T.f_rating], reviews_count: [T.f_reviews],
  buffer_min: [T.f_buffer], slot_step_min: [T.f_step], min_notice_min: [T.f_notice], cancel_cutoff_min: [T.f_cutoff],
});
function Form({ d, set, back, title, keys }: Props & { title: string; keys: (keyof Settings)[] }) {
  const show = (k: keyof Settings) => (k === 'cancel_cutoff_min' ? d.settings[k] / 60 : d.settings[k] ?? '');
  const [v, setV] = useState<Record<string, any>>(Object.fromEntries(keys.map((k) => [k, show(k)]))), [busy, go] = useAction();
  const save = () => go(async () => {
    const out: Record<string, unknown> = { ...v };
    if ('cancel_cutoff_min' in out) out.cancel_cutoff_min = Math.round(Number(String(v.cancel_cutoff_min).replace(',', '.')) * 60);
    set(await api('PATCH', '/m/settings', out)); toast(T.saved); back();
  });
  return (
    <Screen title={title} back={back}>
      {keys.map((k) => { const num = /_min$|_count$|^rating$/.test(k), on = (e: any) => setV({ ...v, [k]: e.currentTarget.value }); return (
        <Field key={k} label={labels()[k][0]} hint={labels()[k][1]}>{k === 'bio' ? <textarea rows={3} value={v[k]} onInput={on} /> : <input inputMode={num ? 'decimal' : k === 'map_url' ? 'url' : 'text'} value={v[k]} onInput={on} />}</Field>); })}
      {keys.includes('map_url') && <p class="muted small pinnote"><Icon n="pin" s={20} />{d.settings.has_pin ? T.pin_yes : T.pin_no}</p>}
      {keys.includes('map_url') && <p class="muted small pinnote"><Icon n="play" s={20} />{d.settings.has_video ? T.video_yes : T.video_no}</p>}
      <MainAction text={T.save} busy={busy} onClick={save} />
    </Screen>
  );
}

function Deposit({ d, set, back }: Props) {
  const s = d.settings, [on, setOn] = useState(s.deposit_enabled && s.payments_ready), [sum, setSum] = useState(String(s.deposit_amount)), [busy, go] = useAction();
  return (
    <Screen title={T.set_deposit} back={back}>
      <p class="muted under">{s.payments_ready ? T.dep_text : T.dep_off}</p>
      <div class="card pad"><Toggle label={T.dep_toggle} on={on} set={setOn} disabled={!s.payments_ready} /></div>
      {on && <Field label={T.dep_amount}><Money v={sum} set={setSum} /></Field>}
      {s.payments_ready && <MainAction text={T.save} busy={busy} onClick={() => go(async () => { set(await api('PATCH', '/m/settings', { deposit_enabled: on, deposit_amount: Number(sum) })); toast(T.saved); back(); })} />}
    </Screen>
  );
}
/** 250000 shows as "250 000" while typing. */
const Money = ({ v, set }: { v: string; set: (v: string) => void }) => <input inputMode="numeric" value={v.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} onInput={(e) => { const x = e.currentTarget.value.replace(/\D/g, '').slice(0, 9); set(x); e.currentTarget.value = x.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }} />;

function HoursPage({ d, set, back }: Props) {
  const [h, setH] = useState(d.hours), [busy, go] = useAction();
  const upd = (i: number, x: Partial<Hours>) => setH(h.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return (
    <Screen title={T.set_hours} back={back}>
      <p class="muted under">{T.set_hours_text}</p>
      <div class="card week">{h.map((x, i) => { const name = weekdayName(addDays('2024-01-01', x.weekday)); return (
        <div key={x.weekday}><Toggle label={name} on={!x.is_off} set={(v) => upd(i, { is_off: !v })} />
          {!x.is_off && <div class="pair"><input type="time" step={300} aria-label={`${name}, ${T.from}`} value={hhmm(x.start_min)} onInput={(e) => e.currentTarget.value && upd(i, { start_min: min(e.currentTarget.value) })} /><input type="time" step={300} aria-label={`${name}, ${T.to}`} value={hhmm(x.end_min % 1440)} onInput={(e) => e.currentTarget.value && upd(i, { end_min: min(e.currentTarget.value) || 1440 })} /></div>}</div>); })}</div>
      <MainAction text={T.save} busy={busy} onClick={() => go(async () => { const r = await api<Data & { conflicts: MasterBooking[] }>('PUT', '/m/hours', { hours: h }); set(r); toast(r.conflicts.length ? T.conflicts(r.conflicts.length) : T.saved, r.conflicts.length > 0); back(); })} />
    </Screen>
  );
}

function Photos({ d, set, back }: Props) {
  const [busy, go] = useAction(), id = (src: string) => src.match(/^\/api\/photo\/(\d+)$/)?.[1], stock = !d.settings.photos.some(id);
  return (
    <Screen title={T.set_photos} back={back}>
      <p class="muted under">{stock ? T.photos_stock : T.photos_how}</p>
      <div class="photos">{d.settings.photos.map((src, i) => <figure key={src}><img src={src} alt={T.photo(i + 1, d.settings.photos.length)} />
        {!stock && <figcaption>{i === 0 ? <span class="tag done">{T.cover}</span> : <button class="link" disabled={busy} onClick={() => go(async () => set(await api('POST', `/m/photos/${id(src)}/cover`)))}>{T.make_cover}</button>}
          <button class="link" disabled={busy} onClick={() => go(async () => set(await api('DELETE', `/m/photos/${id(src)}`)))}>{T.delete}</button></figcaption>}</figure>)}</div>
    </Screen>
  );
}

function Services({ d, set, back }: Props) {
  const [edit, setEdit] = useState<Partial<Service> | null>(null);
  return (
    <Screen title={T.set_services} back={edit ? undefined : back}>
      {d.services.map((s) => <button key={s.id} class={'card service' + (s.active ? '' : ' dim')} onClick={() => setEdit(s)}>
        <span><b>{loc(s)}</b><span class="muted">{dur(s.duration_min)}{!s.active && `, ${T.hidden.toLowerCase()}`}</span><span class="price">{s.price ? money(s.price) : T.no_price}</span></span><Icon n="right" s={18} /></button>)}
      <button class="btn wide outline" onClick={() => setEdit({ active: true, duration_min: 60, sort: Math.max(0, ...d.services.map((s) => s.sort)) + 1 })}><Icon n="plus" s={20} />{T.add_service}</button>
      {edit && <ServiceSheet s={edit} cats={new Map(d.services.filter((s) => s.category).map((s) => [s.category, s.category_uz]))} set={(x) => { set(x); setEdit(null); toast(T.saved); }} onClose={() => setEdit(null)} />}
    </Screen>
  );
}
function ServiceSheet({ s, cats, set, onClose }: { s: Partial<Service>; cats: Map<string, string>; set: (d: Data) => void; onClose: () => void }) {
  const [v, setV] = useState({ name: s.name ?? '', name_uz: s.name_uz ?? '', category: s.category ?? '', category_uz: s.category_uz ?? '', price: s.price ? String(s.price) : '', duration_min: String(s.duration_min ?? 60), active: s.active ?? true }), [busy, go] = useAction(), [del, setDel] = useState(false);
  const body = () => ({ ...s, ...v, price: Number(v.price), duration_min: Number(v.duration_min) });
  if (del) return <AskSheet a={{ title: T.delete, text: T.delete_ask, yes: T.delete, danger: true, run: async () => set(await api('DELETE', '/m/services/' + s.id)) }} onClose={() => setDel(false)} />;
  return (
    <Sheet title={s.id ? loc(s as Service) : T.add_service} onClose={onClose}>
      <Field label={T.f_name}><input value={v.name} maxLength={80} onInput={(e) => setV({ ...v, name: e.currentTarget.value })} /></Field>
      <Field label={T.f_name_uz}><input lang="uz" value={v.name_uz} maxLength={80} onInput={(e) => setV({ ...v, name_uz: e.currentTarget.value })} /></Field>
      <div class="pair"><Field label={T.f_price}><Money v={v.price} set={(price) => setV({ ...v, price })} /></Field><Field label={T.f_duration}><input inputMode="numeric" value={v.duration_min} onInput={(e) => setV({ ...v, duration_min: e.currentTarget.value.replace(/\D/g, '') })} /></Field></div>
      <Field label={T.f_category}><input list="cats" value={v.category} maxLength={40} onInput={(e) => { const category = e.currentTarget.value; setV({ ...v, category, category_uz: cats.get(category) ?? v.category_uz }); }} /></Field><datalist id="cats">{[...cats.keys()].map((c) => <option key={c} value={c} />)}</datalist>
      <Field label={T.f_category_uz}><input lang="uz" value={v.category_uz} maxLength={40} onInput={(e) => setV({ ...v, category_uz: e.currentTarget.value })} /></Field>
      <Toggle label={T.visible} on={v.active} set={(active) => setV({ ...v, active })} />
      <button class="btn wide" disabled={busy || !v.name.trim() || !Number(v.duration_min)} onClick={() => go(async () => set(await api(s.id ? 'PUT' : 'POST', '/m/services' + (s.id ? '/' + s.id : ''), body())))}>{T.save}</button>
      {s.id && <button class="btn wide quiet" onClick={() => setDel(true)}>{T.delete}</button>}
    </Sheet>
  );
}
