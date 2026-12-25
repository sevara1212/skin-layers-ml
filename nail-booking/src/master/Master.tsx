import { useState } from 'preact/hooks';
import type { Me } from '../../shared/types.ts';
import { T } from '../i18n/index.ts';
import { tap } from '../tg.ts';
import { Icon } from '../ui.tsx';
import { DayTab } from './Day.tsx';
import { ClientsTab, StatsTab } from './People.tsx';
import { SettingsTab } from './Settings.tsx';

export function Master({ me, asClient }: { me: Me; asClient: () => void }) {
  const [tab, setTab] = useState<'day' | 'clients' | 'stats' | 'settings'>('day'), off = me.profile.tz_offset_min;
  const tabs = [['day', 'cal', T.tab_day], ['clients', 'users', T.tab_clients], ['stats', 'chart', T.tab_stats], ['settings', 'gear', T.tab_settings]] as const;
  return (
    <div class="master">
      {tab === 'day' ? <DayTab off={off} /> : tab === 'clients' ? <ClientsTab off={off} /> : tab === 'stats' ? <StatsTab /> : <SettingsTab bot={me.bot} asClient={asClient} />}
      <nav class="tabs">{tabs.map(([k, icon, name]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => { tap(); setTab(k); }}><Icon n={icon} />{name}</button>)}</nav>
    </div>
  );
}
