'use strict';
const D = window.ROMEL;
const $ = s => document.querySelector(s);
const page = $('#page');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = n => Number(n ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const words = s => String(s).replace(/([a-z\d])([A-Z])/g, '$1 $2');
const by = (list, key) => Object.fromEntries(list.map(x => [x[key], x]));
const group = (list, key) => { const g = {}; for (const x of list) { for (const k of [].concat(key(x) ?? [])) (g[k] ??= []).push(x); } return g; };
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

// ---------- what belongs to what ----------

// What cards cast (and orb recipes, which are off) is no skill to learn.
const learned = D.skills.filter(s => !(s.Traits ?? '').includes('OfRecipe')), Skill = by(learned, 'Id');
const Monster = by(D.monsters, 'Id'), Item = by(D.items, 'Id'), Card = by(D.cards, 'Id'), cardSkills = by(D.skills.filter(s => /Card$/.test(s.Id)), 'Id'), Job = by(D.jobs, 'Job');
// Classes that can't be chosen yet are listed by name only, as in the game.
const canPlay = job => !Job[job]?.ComingSoon, skillsNow = learned.filter(s => canPlay(s.Job));
// The Fatedealer's deck: what a card of each size does, and what each race adds.
const isDeckOn = !!D.card_effects && D.jobs.some(j => j.OrbsAreCards), raceOf = m => m.Race ?? 'Formless';
const cardHits = { Small: ['SmallCard', 'one target'], Medium: ['MediumCard', '3 targets'], Large: ['LargeCard', 'everyone around the target (AoE)'] };
const cardDamage = (m, more = 0) => (hit => hit && Math.floor(hit.Numbers.DamagePercent * (100 + more + m.Level + (m.IsBoss ? 50 : 0) + (D.card_effects.find(e => e.Race === raceOf(m)).DamagePercent ?? 0)) / 100))(cardSkills[cardHits[m.Size ?? 'Medium'][0]]);
const effectText = { Lingers: e => `${e.Amount}% of the hit again over ${e.Seconds} s (DoT); if the target dies, it jumps on`, StrikesTwice: e => `hits again for ${e.Amount}%`, Roots: e => `roots for ${e.Amount} s, bosses for a fifth of that`, Weakens: e => `the target takes ${e.Amount}% more damage for ${e.Seconds} s`, Heals: e => `+${e.DamagePercent}% damage, heals you for ${e.Amount}% of your max HP`, Boosts: e => `the next card deals ${e.Amount}% more`, Draws: e => `the next card comes ${e.Amount} spell sooner` };
const deckBoxes = () => `<h2>The deck</h2><div class="cols">${box('How it works', '<p>Five monster cards, one boss at most. Every attack spell draws. After 4 the next spell is instant and plays the next card: its monster comes and attacks once, in its own element. A card the target is immune to is skipped.</p><p>10 shards are enough to play a card, and you keep them. The card itself works too.</p><p>Every card in the deck adds 20% to what they all deal. All your other damage is 16% lower, and fire spells deal another 30% less to bosses.</p><p>There are two decks. Switch between them any time, for free.</p>')}${box('Damage (MATK)', rows(Object.entries(cardHits).map(([size, [id, whom]]) => [`${size}: ${whom}`, num(cardSkills[id].Numbers.DamagePercent) + '%'])) + '<p>+1% per level of the monster, +50% for a boss, +50% once the card is in the Album.</p>')}${box('What each race adds', rows(D.card_effects.map(e => [words(e.Race), effectText[e.Effect](e)])) + '<p>50% stronger for a boss, and for 3 cards of that race in the deck.</p>')}${box('Yours from the start', rows(D.cards.filter(c => c.Starter).map(c => [itemLink(c.Id), monsterLink(c.MonsterId)])))}</div><p>What a card deals is on its page, under <a href="#/cards">Cards</a>.</p>`;
const World = D.maps.filter(m => !m.Tower), rooms = D.maps.filter(m => m.Tower);  // the tower's rooms are on its own page
const Npc = by(D.npcs, 'Id'), MapOf = by(D.maps, 'Id'), Quest = by(D.quests, 'Id');
const spawnsOfMonster = group(D.spawns, s => s.Monster), spawnsOfMap = group(D.spawns, s => s.Map), npcsOfMap = group(D.npcs, n => n.Map);
const skillsOfJob = group(skillsNow, s => s.Job), buildsOfJob = group(D.builds, b => b.Job);
const soldBy = i => [i.SoldBy, ...(i.AlsoSoldBy || [])].filter(Boolean);
const soldAt = group(D.items.filter(i => i.BuyPrice), soldBy);
const droppedBy = {};
for (const m of D.monsters) for (const d of m.Drops || []) (droppedBy[d.Item] ??= []).push({ m, rate: d.RateBasisPoints });
const craftOf = by(D.crafting, 'Item'), dishOf = by(D.cooking, 'Dish');
const count = x => x.Count ?? 1;
// CookBook.LevelFor
const stars = r => '★'.repeat(r.Stars), cookLevel = r => [0, 1, 1, 3, 5, 8][r.Stars];
const usedIn = {};
const use = (list, what, link) => { for (const x of list || []) (usedIn[x.Item] ??= []).push({ n: count(x), what, link }); };
for (const r of D.crafting) use(r.Materials, 'Craft ' + Item[r.Item].DisplayName, itemUrl(r.Item));
for (const r of D.cooking) use(r.Ingredients, 'Cook ' + Item[r.Dish].DisplayName, itemUrl(r.Dish));
for (const i of D.items) {
  (i.Upgrades || []).forEach((u, n) => use(u.Materials, `${i.DisplayName}, upgrade ${['I', 'II', 'III'][n]}`, itemUrl(i.Id)));
  use(i.EndMaterials, `${i.DisplayName}, End upgrade`, itemUrl(i.Id));
}
for (const r of D.refine) if (r.Material) (usedIn[r.Material] ??= []).push({ n: 1, what: 'Refine ' + words(r.Id), link: '#/rules' });
const rewardOf = {}, wantedBy = {};
for (const q of D.quests) { for (const i of q.Items || []) (rewardOf[i.Item] ??= []).push(q); if (q.TargetId) (wantedBy[q.TargetId] ??= []).push(q); }
const petOfMonster = by(D.pets, 'Monster');
const upgradeFrom = group(D.items, i => i.UpgradesInto);
// First jobs in the order they came out, then those still to come. Add each one here when it opens.
const released = ['Merchant', 'Mage', 'Acolyte'], releasedAs = j => released.includes(j.Job) ? released.indexOf(j.Job) : released.length;
const firstJobs = D.jobs.filter(j => j.Tier === 1).sort((a, b) => releasedAs(a) - releasedAs(b)), secondJobs = group(D.jobs, j => j.Tier === 2 ? j.FirstJob ?? j.Parent : null);

function url(k, id) { return `#/${k}/${encodeURIComponent(id)}`; }
function itemUrl(id) { return url('items', id); }

// The most a spawn can give: every monster killed the moment it's back.
const perHour = s => (s.Count ?? 1) * 3600 / s.RespawnSeconds;
const cap = (id, what) => sum(spawnsOfMonster[id] || [], s => perHour(s)) * (Monster[id][what] || 0);

// ---------- pieces ----------

const pic = (src, size = '') => `<img class="icon ${size}" src="img/${src}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
const itemPic = (id, size) => Card[id] ? pic('card', size) : pic('items/' + id, size);
// Pixels stay whole: the largest multiple that fits the box (a big creature in a small box is shrunk to it).
function sprite(key, box = 40) {
  const [n, size] = D.frames[key] ?? [];
  return n ? `<span class="sprite" style="--box:${box}px;--s:${size > box ? box : size * Math.floor(box / size)}px;--n:${n}"><i style="background-image:url('img/${key}.png')"></i></span>` : '';
}
const itemName = id => Item[id]?.DisplayName ?? Card[id]?.DisplayName ?? words(id);
const itemLink = (id, n) => `<a href="${Card[id] ? url('cards', id) : itemUrl(id)}" data-tip="item:${id}">${itemPic(id, 's')} ${n ? num(n) + ' x ' : ''}${esc(itemName(id))}</a>`;
// Which level it is better for, told by the numbers as MonsterDefinition.Leaning does.
const leaning = m => m.IsBoss ? '' : m.JobExp >= m.BaseExp ? 'Job' : m.JobExp * 2 < m.BaseExp ? 'Base' : '';
const leaningTag = m => leaning(m) ? ` <span class="tag" title="Gives more ${leaning(m)} EXP than others of its level">${leaning(m)}</span>` : '';
const monsterLink = id => Monster[id] ? `<a href="${url('monsters', id)}" data-tip="monster:${id}">${sprite('monsters/' + id, 28)} ${esc(Monster[id].DisplayName)}</a>` : esc(id);
const mapLink = id => `<a href="${url('maps', id)}">${esc(MapOf[id]?.Name ?? id)}</a>`;
const npcLink = id => Npc[id] ? `<a href="${url('maps', Npc[id].Map)}">${sprite('npcs/' + id, 28)} ${esc(Npc[id].Name)}</a> <small>${esc(MapOf[Npc[id].Map].Name)}</small>` : esc(words(id));
const skillLink = (id, lv) => Skill[id] && !canPlay(Skill[id].Job) ? esc(Skill[id].Name) + (lv ? ' ' + lv : '') : Skill[id] ? `<a href="${url('skills', id)}" data-tip="skill:${id}">${pic('skills/' + id, 's')} ${esc(Skill[id].Name)}${lv ? ' ' + lv : ''}</a>` : esc(words(id));
const questLink = q => `<a href="${url('quests', q.Id)}">${esc(q.Title)}</a>`;
const rate = bp => num(bp / 100) + '%';
const tags = list => list.filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join('');
const kv = pairs => `<dl class="kv">${pairs.filter(p => p && p[1] !== undefined && p[1] !== '' && p[1] !== null).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const box = (title, body) => body ? `<section class="panel"><h3>${title}</h3>${body}</section>` : '';
const rows = list => list.length ? `<div class="list">${list.map(([a, b]) => `<div class="row"><span>${a}</span><span>${b ?? ''}</span></div>`).join('')}</div>` : '';

const StatNames = { MaxHp: 'Max HP', MaxSp: 'Max SP', Atk: 'ATK', Matk: 'MATK', HardDef: 'DEF', SoftDef: 'Soft DEF', Mdef: 'MDEF', Hit: 'ACC', Flee: 'AVD', Crit: 'CRIT', Aspd: 'ASPD', Str: 'STR', Agi: 'AGI', Vit: 'VIT', Int: 'INT', Dex: 'DEX', Luk: 'LUK' };
const stat = s => StatNames[s] ?? words(s);
const signed = v => (v > 0 ? '+' : '') + num(v);
function bonus(b) {
  const out = [];
  for (const [k, v] of Object.entries(b || {})) {
    if (!Array.isArray(v)) out.push(k === 'MoveSpeed' ? `Move speed ${signed(v)}%` : `${stat(k)} ${signed(v)}`);
    else for (const x of v) {
      if (k === 'SkillDamage') out.push(`${esc(Skill[x.Skill]?.Name ?? words(x.Skill))} damage ${signed(x.Percent)}%`);
      else if (k === 'DamageVsRace') out.push(`Damage to ${words(x.Race)} ${signed(x.Percent)}%`);
      else if (k === 'DamageVsSize') out.push(`Damage to ${words(x.Size)} ${signed(x.Percent)}%`);
      else if (k === 'ResistRace') out.push(`Damage from ${words(x.Race)} -${num(x.Percent)}%`);
      else out.push(`${words(k)} ${Object.values(x).map(y => typeof y === 'number' ? signed(y) : words(y)).join(' ')}`);
    }
  }
  return out;
}
function itemLines(i) {
  const t = [];
  if (i.Atk) t.push('ATK ' + num(i.Atk)); if (i.Matk) t.push('MATK ' + num(i.Matk)); if (i.Def) t.push('DEF ' + num(i.Def));
  if (i.Element && i.Element !== 'Neutral') t.push(i.Element + ' element');
  t.push(...bonus(i.EquipBonus));
  if (i.HealMax) t.push(`Heals ${num(i.HealMin)} to ${num(i.HealMax)} HP`); if (i.SpMax) t.push(`Restores ${num(i.SpMin)} to ${num(i.SpMax)} SP`);
  if (i.Cures?.length) t.push('Cures ' + i.Cures.join(', '));
  if (i.Kind === 'Dish') t.push([...bonus(i.DishBonus), i.DishHpRegenPerTick && `+${i.DishHpRegenPerTick} HP per tick`, i.DishSpRegenPerTick && `+${i.DishSpRegenPerTick} SP per tick`].filter(Boolean).join(', ') + ` for ${num((i.DishSeconds ?? 1800) / 60)} min`);
  if (i.DishPoolHp || i.DishPoolSp) t.push(`Pool: ${num(i.DishPoolHp)} HP, ${num(i.DishPoolSp)} SP`);
  if (i.MealPoolHp) t.push(`Pool: ${num(i.MealPoolHp)} HP, ${num(i.MealPoolSp)} SP (${i.MealHpPerTick} / ${i.MealSpPerTick} every 6 s)`);
  if (i.Kind === 'Wing') t.push(i.FliesTo === 'Town' ? 'Takes you back to the nearest town' : 'Takes you to a random spot on the map', `${i.CastSeconds} s cast`);
  if (i.CardSlots) t.push(i.CardSlots + (i.CardSlots > 1 ? ' card slots' : ' card slot'));
  return t;
}
const itemKind = i => i.Kind === 'Equipment' ? (i.Part === 'Weapon' ? `${words(i.WeaponType)}, weapon Lv ${i.WeaponLevel ?? 1}` : words(i.Part)) : words(i.Kind);

// ---------- sortable, filterable table (or grid) ----------

const kept = {};
function listing(name, { title, intro = '', data, columns, search, selects = [], checks = [], sort, tile }) {
  const state = kept[name] ??= { text: '', pick: {}, on: {}, sort: sort ?? null, down: false };
  const values = s => [...new Set(data.flatMap(x => s.of(x) ?? []))].sort((a, b) => s.order ? s.order.indexOf(a) - s.order.indexOf(b) : String(a).localeCompare(String(b)));
  page.innerHTML = `<h1>${title}</h1>${intro}<div class="filters"><input type="search" placeholder="Filter" aria-label="Filter" value="${esc(state.text)}">
    ${selects.map((s, i) => `<select data-s="${i}" aria-label="${s.name}"><option value="">${s.name}: all</option>${values(s).map(v => `<option ${state.pick[i] === String(v) ? 'selected' : ''} value="${esc(v)}">${esc(s.label ? s.label(v) : words(v))}</option>`).join('')}</select>`).join('')}
    ${checks.map((c, i) => `<label><input type="checkbox" data-c="${i}" ${state.on[i] ? 'checked' : ''}>${c.name}</label>`).join('')}<span class="count"></span></div><div class="out"></div>`;
  const draw = () => {
    const text = state.text.toLowerCase();
    let list = data.filter(x => (!text || search(x).toLowerCase().includes(text))
      && selects.every((s, i) => !state.pick[i] || [].concat(s.of(x) ?? []).map(String).includes(state.pick[i]))
      && checks.every((c, i) => !state.on[i] || c.of(x)));
    const c = columns?.find(x => x.name === state.sort);
    if (c) list = list.map((x, i) => [c.value(x), i, x]).sort((a, b) => ((typeof a[0] === 'number' && typeof b[0] === 'number' ? a[0] - b[0] : String(a[0]).localeCompare(String(b[0]))) || a[1] - b[1]) * (state.down ? -1 : 1)).map(x => x[2]);
    $('.count').textContent = `${list.length} of ${data.length}`;
    $('.out').innerHTML = tile ? `<div class="cards">${list.map(tile).join('')}</div>`
      : `<div class="scroll"><table><thead><tr>${columns.map(x => `<th class="${x.n ? 'n' : ''} ${x.name === state.sort ? 'by' : ''}" ${x.name === state.sort ? `aria-sort="${state.down ? 'descending' : 'ascending'}"` : ''}><button data-by="${esc(x.name)}" ${x.hint ? `title="${esc(x.hint)}"` : ''}>${x.name}${x.name === state.sort ? (state.down ? ' ▼' : ' ▲') : ''}</button></th>`).join('')}</tr></thead>
        <tbody>${list.map(x => `<tr>${columns.map(k => `<td class="${k.n ? 'n' : ''} ${k.wrap ? 'wrap' : ''}">${k.show ? k.show(x) : k.n ? num(k.value(x)) : esc(k.value(x))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('[data-by]').forEach(b => b.onclick = () => { const k = columns.find(x => x.name === b.dataset.by); state.down = state.sort === k.name ? !state.down : !!k.n && k.name !== 'Lv'; state.sort = k.name; draw(); });
  };
  $('.filters input[type=search]').oninput = e => { state.text = e.target.value; draw(); };
  document.querySelectorAll('[data-s]').forEach(s => s.onchange = () => { state.pick[s.dataset.s] = s.value; draw(); });
  document.querySelectorAll('[data-c]').forEach(c => c.onchange = () => { state.on[c.dataset.c] = c.checked; draw(); });
  draw();
}

// ---------- trees: each thing to the right of what it needs ----------

function tree(nodes, needs, { w = 200, h = 54, gapX = 44, gapY = 12, draw }) {
  const inside = new Set(nodes), depth = new Map(), row = new Map(), taken = {};
  const deep = n => { if (!depth.has(n)) { depth.set(n, 0); depth.set(n, Math.max(0, ...needs(n).filter(p => inside.has(p)).map(p => deep(p) + 1))); } return depth.get(n); };
  nodes.forEach(deep);
  // Whoever needs a second one as well comes last, next to the row that one gets: fewer lines cross.
  const parents = n => needs(n).filter(p => inside.has(p)).length;
  const kids = n => nodes.filter(k => needs(k).includes(n) && depth.get(k) === depth.get(n) + 1).sort((a, b) => parents(a) - parents(b));
  let next = 0;
  const free = (d, r) => !(taken[d] ??= new Set()).has(r);
  const place = (n, r) => {
    if (row.has(n)) return row.get(n);
    while (!free(depth.get(n), r)) r++;
    row.set(n, r); taken[depth.get(n)].add(r); next = Math.max(next, r + 1);
    // Each branch gets its own rows, so no two parents' lines share a trunk. Returns the last row used.
    let last = r, at = r; for (const k of kids(n)) if (!row.has(k)) { last = Math.max(last, place(k, at)); at = last + 1; }
    return last;
  };
  for (const n of [...nodes].filter(n => !depth.get(n)).sort((a, b) => (kids(b).length > 0) - (kids(a).length > 0))) place(n, next);
  const x = n => depth.get(n) * (w + gapX), y = n => row.get(n) * (h + gapY);
  const wide = Math.max(...nodes.map(x)) + w, high = next * (h + gapY) - gapY;
  const lines = nodes.flatMap(n => needs(n).filter(p => inside.has(p)).map(p => { const a = x(p) + w, b = y(p) + h / 2, c = x(n), d = y(n) + h / 2, m = c - gapX / 2; return `<path data-from="${p}" data-to="${n}" d="M${a} ${b}H${m}V${d}H${c}"/>`; })).join('');
  return `<div class="tree"><div style="width:${wide}px;height:${high}px"><svg width="${wide}" height="${high}" aria-hidden="true">${lines}</svg>${nodes.map(n => draw(n, `left:${x(n)}px;top:${y(n)}px;width:${w}px;height:${h}px`)).join('')}</div></div>`;
}

// ---------- skills ----------

const KindColor = s => s.Kind === 'Passive' ? '#8b8260' : s.Kind === 'Physical' ? '#d9536b' : s.Kind === 'Magic' ? '#7fb2e8' : ['Heal', 'Cure'].includes(s.Kind) ? '#8fc14f' : '#e9b872';
const maxLevel = s => s.MaxLevel ?? 10;
const at = (v, lv) => Array.isArray(v) ? v[Math.min(lv, v.length) - 1] : v;
const NumberNames = { SpCost: 'SP', ZenyCost: 'Gold', DamagePercent: 'Damage %', CooldownSeconds: 'Cooldown s', CastSeconds: 'Cast s', AfterCastDelaySeconds: 'Delay s', AreaRadius: 'Radius', BuffSeconds: 'Lasts s', MaxTargets: 'Targets', StatusChancePercent: 'Ailment %', FleePercent: 'AVD %', TargetAspdSlowPercent: 'Target ASPD -%', StatusSeconds: 'Ailment s', MatkPartPercent: '+ MATK %', FlatDamage: '+ Damage', AspdPercent: 'ASPD %', AspdPercentOther: 'ASPD %, other weapons', LineLength: 'Length', LineWidth: 'Width', ZoneDamagePercent: 'Burning ground, % of the hit', ZoneSeconds: 'Ground lasts s', HomunculusSeconds: 'Acts every s', HealMaxHpPercent: 'Heals % of Max HP', AtkPercentOthers: 'ATK %, your party', CallsGhosts: 'Ghosts called', GhostPercent: 'Ghost hit %', GhostSeconds: 'Ghosts stay s', NeedsGhosts: 'Ghosts needed', SpendsGhosts: 'Ghosts spent', SpendsGhostsAfterCombo: 'Ghosts spent after a combo', GhostEveryHits: 'A ghost every hits', GhostAtk: 'ATK per ghost', GhostIgnoreDefPercent: 'Ignores DEF % per ghost', BonusVsUndeadDemonPercent: '+ % on Undead, Demon', BonusVsWeakPercent: '+ % on the badly hurt', BonusVsBossPercent: '+ % on bosses', HitLimit: 'Hits taken', ZoneHeal: 'Heals each time' };
// What a second job gives every character of the account, at each of four levels.
const AccountBonusText = { MaxHp: n => `+${n}% Max HP`, SkillDamage: n => `+${n}% skill damage`, Power: n => `+${n} ATK and MATK`, Flee: n => `+${n} AVD`, Haste: n => `+${n} Haste`, ItemHealing: n => `+${n}% healing from items` };
const FirstNumbers = ['DamagePercent', 'MatkPartPercent', 'FlatDamage', 'Hits', 'SpCost', 'ZenyCost', 'CooldownSeconds', 'CastSeconds', 'AfterCastDelaySeconds', 'Range', 'AreaRadius', 'MaxTargets'];
function skillColumns(s) {
  const cols = Object.entries(s.Numbers || {}).sort((a, b) => (FirstNumbers.indexOf(a[0]) + 1 || 99) - (FirstNumbers.indexOf(b[0]) + 1 || 99)).map(([k, v]) => [NumberNames[k] ?? words(k).replace(/ Percent$/, ' %').replace(/ Seconds$/, ' s'), v]);
  for (const b of [...(s.Buff || []), ...(s.Passive || [])]) cols.push([stat(b.Stat), b.Levels]);
  for (const r of s.ElementResists || []) cols.push([`${r.Element} taken -%`, r.Levels]);
  return cols;
}
function skillFacts(s) {
  const names = l => l?.length ? l.map(words).join(', ') : undefined, link = k => s[k] && skillLink(s[k]);
  return kv([['Job', `<a href="${url('classes', s.Job)}">${esc(Job[s.Job]?.Name ?? s.Job)}</a>`], ['Type', words(s.Kind)], ['Hits', s.Area && s.Area !== 'Self' ? words(s.Area) : undefined], ['Element', s.Element],
    ['Needs', (s.Requires || []).map(r => skillLink(r.Skill, 'Lv ' + r.Level)).join('<br>')], ['Weapon', names(s.RequiresWeapon)], ['Works with', names(s.PassiveWeapons)], ['Best with', names(s.AspdWeapons)], ['Full damage with', names(s.FullDamageWeapons)],
    ['Inflicts', s.InflictStatus], ['Cures', s.CuresStatus], ['Weapon becomes', s.EnchantElement], ['Boosts element', s.BoostElement], ['Boosts', link('BoostsSkill')], ['Sets off', s.ProcSkill && s.ProcSkill !== s.Id ? link('ProcSkill') : undefined],
    ['After', link('ComboAfter')], ['Needs buff', link('RequiresBuff')], ['Uses up', link('ConsumesBuff')], ['While', link('PassiveNeedsBuff')], ['One at a time', s.Group && s.Group !== 'None' ? s.Group : undefined], ['Rules', s.Traits && s.Traits !== 'None' ? words(s.Traits) : undefined]]);
}
function skillTable(s) {
  const cols = skillColumns(s); if (!cols.length) return '';
  const same = cols.filter(c => !Array.isArray(c[1]) || c[1].every(v => v === c[1][0])), grows = cols.filter(c => !same.includes(c));
  return (same.length ? `<p>${same.map(c => `<span class="tag">${c[0]} ${num(at(c[1], 1))}</span>`).join('')}</p>` : '')
    + (grows.length ? `<div class="scroll"><table><thead><tr><th class="n">Lv</th>${grows.map(c => `<th class="n">${c[0]}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: maxLevel(s) }, (_, i) => `<tr><td class="n">${i + 1}</td>${grows.map(c => `<td class="n">${num(at(c[1], i + 1))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '');
}
const skillPanel = s => `<div class="head" style="gap:12px">${pic('skills/' + s.Id, 'l')}${s.Sprites ? sprite('homunculi/' + s.Id, 56) : ''}<div><a href="${url('skills', s.Id)}"><b>${esc(s.Name)}</b></a><br><small>Max level ${maxLevel(s)}</small></div></div>${skillFacts(s)}${skillTable(s)}`;
const usersOf = s => D.builds.filter(b => (b.Skills || []).some(x => x.Skill === s.Id));

function skillTree(job) {
  const list = skillsOfJob[job.Job] || []; if (!list.length) return '';
  return `<h2>${esc(job.Name)} skills</h2>` + tree(list.map(s => s.Id), id => (Skill[id].Requires || []).map(r => r.Skill), { draw: (id, at) => {
    const s = Skill[id], other = (s.Requires || []).filter(r => Skill[r.Skill].Job !== s.Job).map(r => `${Skill[r.Skill].Name} ${r.Level}`), own = (s.Requires || []).filter(r => Skill[r.Skill].Job === s.Job).map(r => `${Skill[r.Skill].Name} ${r.Level}`);
    return `<button class="node" data-skill="${id}" style="${at};--k:${KindColor(s)}"><span class="kind"></span>${pic('skills/' + id)}<span>${esc(s.Name)}<small>${[...own, ...other].length ? 'needs ' + esc([...own, ...other].join(', ')) : 'Lv ' + maxLevel(s)}</small></span></button>`; } });
}

// ---------- build planner: the whole build is in the link ----------

const Stats6 = ['Str', 'Agi', 'Vit', 'Int', 'Dex', 'Luk'], MaxStat = 99, MaxBase = 100, MaxJob = 50;
// StatPointRules: what a level gives, and what one more of a stat costs.
const statPoints = level => { let t = 48; for (let l = 2; l <= level; l++) t += Math.floor(l / 5) + 3; return t; };
const raiseCost = v => Math.floor((v - 1) / 10) + 2;
const statCost = v => { let t = 0; for (let i = 1; i < v; i++) t += raiseCost(i); return t; };
const isSecond = p => Job[p.job].Tier === 2;
// CharacterProgression: 3 points with every job change and 1 a job level; a second job has all 52 of its first job too.
const skillPoints = p => (isSecond(p) ? 52 : 0) + 3 + p.jobLevel - 1;
const lineOf = p => [p.job, ...(isSecond(p) ? [Job[p.job].FirstJob] : [])];
const planSkills = p => lineOf(p).flatMap(j => skillsOfJob[j] || []).filter(s => !/IsQuestSkill|IsInnate/.test(s.Traits || ''));
const spentStats = p => sum(Stats6, s => statCost(p.stats[s])), spentSkills = p => sum(Object.values(p.skills), v => v);
const levelIn = (p, id) => p.skills[id] || 0;
const canLearn = (p, s) => levelIn(p, s.Id) < maxLevel(s) && spentSkills(p) < skillPoints(p) && (s.Requires || []).every(r => levelIn(p, r.Skill) >= r.Level);
const neededBy = (p, id) => planSkills(p).filter(s => levelIn(p, s.Id)).flatMap(s => (s.Requires || []).filter(r => r.Skill === id).map(r => r.Level));
const canForget = (p, id) => levelIn(p, id) > Math.max(0, ...neededBy(p, id));
const planWeapons = p => D.items.filter(i => i.Part === 'Weapon' && (i.RequiredLevel ?? 1) <= p.level && Job[p.job].Weapons.some(w => w.Weapon === i.WeaponType)).sort((a, b) => (a.RequiredLevel ?? 1) - (b.RequiredLevel ?? 1));
const newPlan = job => ({ name: '', job, level: MaxBase, jobLevel: MaxJob, stats: Object.fromEntries(Stats6.map(s => [s, 1])), weapon: '', skills: {}, choices: [] });

// BuildPlan.NextStat and NextSkill: a recommended build as the game would spend it.
function spendAs(p, build) {
  const total = statPoints(p.level);
  p.stats = Object.fromEntries(Stats6.map(s => [s, 1])); p.skills = {};
  for (;;) {
    const left = total - spentStats(p);
    const next = Stats6.filter(s => build[s] > 0 && p.stats[s] < MaxStat && raiseCost(p.stats[s]) <= left).sort((a, b) => p.stats[a] / build[a] - p.stats[b] / build[b])[0];
    if (!next) break;
    p.stats[next]++;
  }
  const before = isSecond(p) ? D.builds.find(b => b.Id === build.After) ?? buildsOfJob[Job[p.job].FirstJob]?.[0] : null;
  const steps = [...(build.Skills || []), ...(before?.Skills || [])];
  for (;;) {
    const step = steps.find(x => Skill[x.Skill] && levelIn(p, x.Skill) < Math.min(x.Level, maxLevel(Skill[x.Skill])) && canLearn(p, Skill[x.Skill]));
    const id = step?.Skill ?? planSkills(p).filter(s => canLearn(p, s)).sort((a, b) => levelIn(p, a.Id) - levelIn(p, b.Id))[0]?.Id;
    if (!id) break;
    p.skills[id] = levelIn(p, id) + 1;
  }
  const w = planWeapons(p).filter(i => !(build.Weapons || []).length || build.Weapons.includes(i.WeaponType)), power = build.Int > Math.max(build.Str || 0, build.Dex || 0) ? 'Matk' : 'Atk';
  p.weapon = w.sort((a, b) => (b[power] || 0) - (a[power] || 0))[0]?.Id ?? '';
  return p;
}

// DerivedStats.Calculate, with job bonus, passives and the weapon; no other gear, cards, food or buffs.
function derive(p) {
  const j = Job[p.job], w = Item[p.weapon], b = {}, pct = { MaxHp: 9, MaxSp: 0, Flee: 0 }, i = Math.trunc; // Novice Vigor 9
  const add = (k, v) => { b[k] = (b[k] || 0) + v; };
  for (const [s, l] of Object.entries(j.BonusLevels || {})) add(s, l.filter(x => x <= p.jobLevel).length);
  for (const [k, v] of Object.entries(w?.EquipBonus || {})) if (typeof v === 'number') add(k, v);
  if (w?.Matk) add('Matk', w.Matk);
  for (const s of planSkills(p).filter(s => s.Kind === 'Passive' && levelIn(p, s.Id) && !s.PassiveNeedsBuff)) {
    const lv = levelIn(p, s.Id);
    for (const k of ['MaxHp', 'MaxSp', 'Flee']) pct[k] += at(s.Numbers?.[k + 'Percent'], lv) || 0;
    if (!s.PassiveWeapons?.length || s.PassiveWeapons.includes(w?.WeaponType)) for (const x of s.Passive || []) add(x.Stat, at(x.Levels, lv));
  }
  const v = Object.fromEntries(Stats6.map(s => [s, Math.max(1, p.stats[s] + (b[s] || 0))])), B = k => b[k] || 0, L = p.level;
  const main = w?.WeaponType === 'Bow' ? v.Dex : v.Str, minor = w?.WeaponType === 'Bow' ? v.Str : v.Dex;
  let hp = j.HpBase + i(L * j.HpIncrease / 100); for (let l = 2; l <= L; l++) hp += i(((j.HpFactor || 0) * l + 50) / 100);
  const aspd = Math.min(193, j.Weapons.find(x => x.Weapon === w?.WeaponType)?.Delay === undefined ? 200 - j.BareHandDelay + Math.sqrt(v.Agi * 9.999 + v.Dex * .19212) : 200 - j.Weapons.find(x => x.Weapon === w.WeaponType).Delay + Math.sqrt(v.Agi * 9.999 + v.Dex * .19212));
  return { bonus: b, out: {
    MaxHp: i(i(hp * (100 + v.Vit) / 100) * (100 + pct.MaxHp) / 100) + B('MaxHp'), MaxSp: i(i((10 + L * j.SpPerLevel) * (100 + v.Int) / 100) * (100 + pct.MaxSp) / 100) + B('MaxSp'),
    Atk: main + i(main / 10) ** 2 + i(minor / 5) + i(v.Luk / 5) + (w?.Atk || 0) + B('Atk'), Matk: v.Int + i(v.Int / 7) ** 2 + B('Matk'), MatkMax: v.Int + i(v.Int / 5) ** 2 + B('Matk'),
    Hit: L + v.Dex + B('Hit'), Flee: i((L + v.Agi + B('Flee')) * (100 + pct.Flee) / 100), Crit: 1 + i(v.Luk * 3 / 10) + B('Crit'), PerfectDodge: 1 + i(v.Luk / 10),
    SoftDef: i(v.Vit / 2) + i(v.Agi / 5) + i(L / 2), SoftMdef: v.Int + i(v.Vit / 5) + i(v.Dex / 5) + i(L / 4), Aspd: aspd, Haste: B('Haste') } };
}

// The link: class~level~job level~stats~weapon~skills~choices~name. Every id is three letters made from it, so a new skill or item changes no old link.
const short = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h % 46656).toString(36).padStart(3, '0'); };
const packPlan = p => [short(p.job), p.level, p.jobLevel, Stats6.map(s => p.stats[s]).join('.'), p.weapon ? short(p.weapon) : '', planSkills(p).filter(s => levelIn(p, s.Id)).map(s => short(s.Id) + levelIn(p, s.Id).toString(36)).join(''), [...p.choices].sort().map(short).join(''), p.name].join('~');
function openPlan(text) { // (null: not a build)
  const [job, level, jobLevel, stats, weapon, skills, choices, name] = text.split('~'), int = (v, lo, hi) => Math.min(hi, Math.max(lo, parseInt(v, 10) || lo));
  const j = D.jobs.find(j => j.Tier && canPlay(j.Job) && short(j.Job) === job); if (!j) return null;
  const p = Object.assign(newPlan(j.Job), { level: int(level, 1, MaxBase), jobLevel: int(jobLevel, 1, MaxJob), name: (name || '').slice(0, 40) });
  // Only what the points and the tree allow: a link is anybody's text.
  (stats || '').split('.').slice(0, 6).forEach((v, i) => { for (const to = int(v, 1, MaxStat); p.stats[Stats6[i]] < to && raiseCost(p.stats[Stats6[i]]) <= statPoints(p.level) - spentStats(p);) p.stats[Stats6[i]]++; });
  p.weapon = planWeapons(p).find(i => short(i.Id) === weapon)?.Id ?? '';
  const want = Object.fromEntries((skills || '').match(/.{4}/g)?.map(x => [x.slice(0, 3), parseInt(x[3], 36) || 0]) ?? []), list = planSkills(p);
  for (let more = true; more;) { more = false; for (const s of list) while (levelIn(p, s.Id) < (want[short(s.Id)] || 0) && canLearn(p, s)) { p.skills[s.Id] = levelIn(p, s.Id) + 1; more = true; } }
  const picked = (choices || '').match(/.{3}/g) ?? [];
  for (const c of D.choices) if (c.Job === p.job && c.Level <= p.level && picked.includes(short(c.Id)) && !p.choices.some(x => D.choices.find(y => y.Id === x).Level === c.Level)) p.choices.push(c.Id);
  p.choices.sort();
  return p;
}

let plan = null, planSkill = null;
const buildLink = b => { const p = spendAs(newPlan(b.Job), b); p.name = b.Name; return '#/planner/' + encodeURIComponent(packPlan(p)); };

function showPlanner(p) {
  plan = p; if (!planSkills(p).some(s => s.Id === planSkill)) planSkill = planSkills(p)[0].Id;
  const trim = () => { // after a level went down, or another class
    const again = openPlan(packPlan(plan)); Object.assign(plan, again);
  };
  const draw = () => {
    const p = plan, focus = document.activeElement?.dataset?.key, scroll = [...document.querySelectorAll('.tree')].map(t => t.scrollLeft), j = Job[p.job];
    const left = statPoints(p.level) - spentStats(p), free = skillPoints(p) - spentSkills(p), { bonus: b, out: o } = derive(p);
    history.replaceState(null, '', '#/planner/' + encodeURIComponent(packPlan(p))); here = location.hash;
    const btn = (key, text, on, label) => `<button class="step" data-key="${key}" aria-label="${esc(label)}" ${on ? '' : 'disabled'}>${text}</button>`;
    const node = (id, at) => { const s = Skill[id], lv = levelIn(p, id), wait = (s.Requires || []).filter(r => levelIn(p, r.Skill) < r.Level);
      return `<div class="node plan ${lv ? 'has' : ''} ${id === planSkill ? 'on' : ''}" data-skill="${id}" style="${at};--k:${KindColor(s)}"><span class="kind"></span>${pic('skills/' + id)}<span class="what">${esc(s.Name)}<small>${wait.length ? 'needs ' + esc(wait.map(r => `${Skill[r.Skill].Name} ${r.Level}`).join(', ')) : `<b>${lv}</b> / ${maxLevel(s)}`}</small></span>${btn('-' + id, '-', canForget(p, id), 'Less ' + s.Name)}${btn('+' + id, '+', canLearn(p, s), 'More ' + s.Name)}</div>`; };
    const s = Skill[planSkill], types = group(planWeapons(p), i => i.WeaponType), mine = D.choices.filter(c => c.Job === p.job);
    page.innerHTML = `<h1>Build planner</h1>
      <div class="filters"><select id="p-job" data-key="job" aria-label="Class">${firstJobs.filter(f => canPlay(f.Job)).map(f => `<optgroup label="${esc(f.Name)}">${[f, ...(secondJobs[f.Job] || []).filter(k => canPlay(k.Job))].map(k => `<option value="${k.Job}" ${k.Job === p.job ? 'selected' : ''}>${esc(k.Name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <label>Base Lv <input id="p-level" data-key="level" type="number" min="1" max="${MaxBase}" value="${p.level}"></label><label>Job Lv <input id="p-joblevel" data-key="joblevel" type="number" min="1" max="${MaxJob}" value="${p.jobLevel}"></label>
        <select id="p-load" data-key="load" aria-label="Start from a build"><option value="">Start from a build...</option>${(buildsOfJob[p.job] || []).map(b => `<option value="${b.Id}">${esc(b.Name)}</option>`).join('')}<option value="-">Empty</option></select>
        <input id="p-name" data-key="name" type="text" maxlength="40" placeholder="Name this build" aria-label="Name" value="${esc(p.name)}"><button class="big" id="p-copy" data-key="copy">Copy link</button></div>
      <div class="split planner"><div>${lineOf(p).map((job, n) => { const l = planSkills(p).filter(s => s.Job === job); return `<h2>${esc(Job[job].Name)} skills${n ? '' : ` <small class="${free ? 'gold' : ''}">${free} of ${skillPoints(p)} points left</small>`}</h2>` + tree(l.map(s => s.Id), id => (Skill[id].Requires || []).map(r => r.Skill), { w: 250, gapX: 34, draw: node }); }).join('')}
        ${mine.length ? `<h2>Skill choices</h2><div class="cols">${Object.entries(group(mine, c => c.Level)).map(([lv, l]) => box('Lv ' + lv, l.map(c => `<button class="pick ${p.choices.includes(c.Id) ? 'on' : ''}" data-key="c${c.Id}" data-choice="${c.Id}" aria-pressed="${p.choices.includes(c.Id)}" ${c.Level <= p.level ? '' : 'disabled'}><b>${esc(c.Name)}</b><small>${esc(c.Description)}</small></button>`).join(''))).join('')}</div>` : ''}</div>
      <aside class="list"><section class="panel"><div class="head">${sprite('jobs/' + p.job, 64)}<div><b>${esc(p.name || j.Name)}</b><br><small>${esc(j.Name)}, Lv ${p.level} / ${p.jobLevel}</small></div></div>
          <h3>Stats <small class="${left ? 'gold' : ''}">${left} of ${statPoints(p.level)} points left</small></h3>
          ${Stats6.map(k => `<div class="row stat"><span>${stat(k)}</span><input data-stat="${k}" data-key="s${k}" type="number" min="1" max="${MaxStat}" value="${p.stats[k]}" aria-label="${stat(k)}"><small>${b[k] ? '+' + b[k] : ''}</small><span>${btn('-' + k, '-', p.stats[k] > 1, 'Less ' + stat(k))}${btn('+' + k, '+', p.stats[k] < MaxStat && raiseCost(p.stats[k]) <= left, 'More ' + stat(k))}<small class="cost">${p.stats[k] < MaxStat ? raiseCost(p.stats[k]) : ''}</small></span></div>`).join('')}</section>
        <section class="panel"><h3>Weapon</h3><select id="p-weapon" data-key="weapon" aria-label="Weapon"><option value="">Bare hands</option>${Object.entries(types).map(([t, l]) => `<optgroup label="${words(t)}">${l.map(i => `<option value="${i.Id}" ${i.Id === p.weapon ? 'selected' : ''}>${esc(i.DisplayName)} (${[i.RequiredLevel && 'Lv ' + i.RequiredLevel, i.Atk && 'ATK ' + i.Atk, i.Matk && 'MATK ' + i.Matk].filter(Boolean).join(', ')})</option>`).join('')}</optgroup>`).join('')}</select>
          ${kv([['Max HP', num(o.MaxHp)], ['Max SP', num(o.MaxSp)], ['ATK', num(o.Atk)], ['MATK', `${num(o.Matk)} to ${num(o.MatkMax)}`], ['ACC', o.Hit], ['AVD', o.Flee], ['Crit', o.Crit + '%'], ['Lucky', o.PerfectDodge + '%'], ['Soft DEF', o.SoftDef], ['Soft MDEF', o.SoftMdef], ['ASPD', `${o.Aspd.toFixed(1)} <small>(${(50 / (200 - o.Aspd)).toFixed(2)} hits/s)</small>`], ['Haste', o.Haste || undefined]])}<p class="dim">With job bonus, passives and an unrefined weapon. No other gear, cards, food or buffs.</p></section>
        <section class="panel" id="side">${skillPanel(s)}</section></aside></div>`;
    document.querySelectorAll('.tree').forEach((t, i) => { t.scrollLeft = scroll[i] || 0; });
    document.querySelectorAll('#side tbody tr').forEach((r, i) => r.classList.toggle('on', i + 1 === levelIn(p, planSkill)));
    if (focus) document.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus();
    bind();
  };
  const raise = (k, to) => { while (plan.stats[k] > to) plan.stats[k]--; while (plan.stats[k] < to && plan.stats[k] < MaxStat && raiseCost(plan.stats[k]) <= statPoints(plan.level) - spentStats(plan)) plan.stats[k]++; };
  const bind = () => {
    const on = (id, f) => { $(id).onchange = e => { f(e.target.value, e); draw(); }; }, int = (v, hi) => Math.min(hi, Math.max(1, parseInt(v, 10) || 1));
    on('#p-job', v => { const old = plan; plan = Object.assign(newPlan(v), { level: old.level, jobLevel: old.jobLevel, stats: old.stats, name: old.name }); for (const s of planSkills(plan)) if (old.skills[s.Id]) plan.skills[s.Id] = old.skills[s.Id]; trim(); if (!planSkills(plan).some(s => s.Id === planSkill)) planSkill = planSkills(plan)[0].Id; });
    on('#p-level', v => { plan.level = int(v, MaxBase); trim(); });
    on('#p-joblevel', v => { plan.jobLevel = int(v, MaxJob); trim(); });
    on('#p-load', v => { if (v === '-') Object.assign(plan, newPlan(plan.job), { level: plan.level, jobLevel: plan.jobLevel }); else if (v) { const b = D.builds.find(b => b.Id === v); spendAs(plan, b); plan.name = b.Name; } });
    on('#p-name', v => { plan.name = v.replace(/~/g, '').slice(0, 40); });
    on('#p-weapon', v => { plan.weapon = v; });
    $('#p-copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(location.href); b.textContent = 'Copied'; } catch { prompt('Copy this link', location.href); } setTimeout(() => { b.textContent = 'Copy link'; }, 1500); };
    document.querySelectorAll('[data-stat]').forEach(i => i.onchange = () => { raise(i.dataset.stat, int(i.value, MaxStat)); draw(); });
    document.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => { const c = D.choices.find(c => c.Id === b.dataset.choice), had = plan.choices.includes(c.Id); plan.choices = plan.choices.filter(x => D.choices.find(y => y.Id === x).Level !== c.Level); if (!had) plan.choices.push(c.Id); draw(); });
    document.querySelectorAll('.node.plan').forEach(n => n.onclick = () => { planSkill = n.dataset.skill; draw(); });
    // Shift: as far as it goes.
    document.querySelectorAll('.step').forEach(b => b.onclick = e => { e.stopPropagation(); const up = b.dataset.key[0] === '+', k = b.dataset.key.slice(1);
      if (Stats6.includes(k)) raise(k, e.shiftKey ? (up ? MaxStat : 1) : plan.stats[k] + (up ? 1 : -1));
      else { planSkill = k; do plan.skills[k] = levelIn(plan, k) + (up ? 1 : -1); while (e.shiftKey && (up ? canLearn(plan, Skill[k]) : canForget(plan, k))); }
      draw(); });
  };
  draw();
}

// ---------- what the stats do: CoreRules.md, AttackResolver, DerivedStats ----------

const StatPage = [
  ['The six you raise', [
    ['STR', 'Physical damage, and room in the bag.', ['1 ATK a point, and (STR / 10)² on top: 90 STR gives 171', '1 bag slot for every 5', 'With a bow, DEX does this and STR what DEX does']],
    ['AGI', 'Attack faster, get hit less often.', ['1 AVD a point', 'ASPD', '1 Soft DEF for every 5']],
    ['VIT', 'More HP, less damage taken.', ['Max HP +1%', '1 Soft DEF for every 2, 1 Soft MDEF for every 5', 'HP items heal 2% more, and HP comes back faster by itself', 'Rarer Poison, Stun, Silence and Bleeding']],
    ['INT', 'Magic damage and SP.', ['1 MATK a point, plus (INT / 7)² to (INT / 5)²', 'Max SP +1%', '1 Soft MDEF', 'SP items give 2% more, and SP comes back faster by itself']],
    ['DEX', 'Hit more often, cast faster.', ['1 ACC a point', 'Cast time -0.67%, none at all at 150', '1 ATK for every 5, a little ASPD, 1 Soft MDEF for every 5']],
    ['LUK', 'Critical hits and lucky dodges.', ['3% CRIT for every 10', '1% Lucky for every 10', '1 ATK for every 5', "1% off an enemy's CRIT for every 5"]]]],
  ['Hitting and avoiding', [
    ['AVD', 'Avoid: how often physical attacks miss you.', ['Base Lv + AGI + gear', "Chance to be hit: 80% + the enemy's ACC - your AVD", 'Never below 5% or above 95% for normal attacks', 'Critical hits and magic ignore it']],
    ['ACC', 'Accuracy: how often your physical attacks land.', ['Base Lv + DEX + gear', "Chance to hit: 80% + your ACC - the enemy's AVD", "15 above the enemy's AVD is as good as it gets for normal attacks", 'Magic always hits']],
    ['Lucky', 'Lucky dodge: a flat chance to dodge a normal attack, a critical one too.', ['1% + 1% for every 10 LUK']],
    ['CRIT', 'Chance of a critical hit with normal attacks.', ['1% + 3% for every 10 LUK + gear', '147% damage, and it never misses', 'DEF still counts']]]],
  ['Damage', [
    ['ATK', 'Physical damage.', ['STR + (STR / 10)² + DEX / 5 + LUK / 5 + weapon + gear', 'A normal hit does 95% to 105% of it', "Your weapon's part changes with the enemy's size"]],
    ['MATK', 'Magic damage: a spell rolls between two numbers.', ['INT + (INT / 7)² to INT + (INT / 5)², plus weapon and gear']],
    ['ASPD', 'Attack speed, up to 193.', ['Seconds between attacks: (200 - ASPD) / 50', '150 is 1 attack a second, 175 is 2, 190 is 5', 'From class, weapon, AGI and a little DEX; a shield makes it about 10% slower']],
    ['Haste', 'Skills come back sooner.', ['Delay and cooldown × 100 / (100 + Haste): 50 Haste takes a third off']]]],
  ['Staying alive', [
    ['DEF', 'From armor: takes a share off physical damage.', ['Damage × (4000 + DEF) / (4000 + 10 × DEF)', '100 DEF takes 18% off, 300 takes 39%']],
    ['Soft DEF', 'Taken off every physical hit after DEF.', ['VIT / 2 + AGI / 5 + Base Lv / 2']],
    ['MDEF', 'DEF against magic.', ['Monsters: 1% less magic damage a point', 'You: INT + VIT / 5 + DEX / 5 + Base Lv / 4 off every hit (Soft MDEF)']],
    ['Max HP', '', ['From class and Base Lv, +1% a VIT, then gear']],
    ['Max SP', '', ['From class and Base Lv, +1% an INT, then gear']]]]];

// ---------- pages ----------

// How to get a mount.
const wayTo = m => {
  const quest = m.Quest && D.side_quests.find(q => q.Id === m.Quest);
  return quest ? `Side quest "${esc(quest.Title)}" from Lv ${quest.MinLevel}: ${npcLink(quest.TargetId)}`
    : m.Seller ? `${npcLink(m.Seller)}<br>${[...(m.Costs || []).map(c => itemLink(c.Item, count(c))), m.Zeny && num(m.Zeny) + ' g'].filter(Boolean).join('<br>')}`
    : m.Monster ? `${monsterLink(m.Monster)}<br>${itemLink(m.Saddle)} <small>${num(m.CatchPercent)}% a try, more the weaker it is</small><br>${itemLink(m.Item)}`
    : m.StrongBoss ? `Beat the strong ${monsterLink(m.StrongBoss)} ${m.Goal} times`
    : { Dishes: `Eat ${m.Goal} different dishes`, TowerFloor: `Clear floor ${m.Goal} of the <a href="#/tower">tower</a>`, Cards: `Deposit ${m.Goal} different <a href="#/cards">cards</a> in the Album` }[m.Count];
};

const pages = {
  '': { show() {
    const cards = [['classes', 'Classes', D.jobs.filter(j => canPlay(j.Job)).length, sprite('jobs/Wizard', 48)], ['skills', 'Skills', skillsNow.length, pic('skills/Bash')], ['planner', 'Build planner', 'share a build by link', pic('skills/OverThrust')], ['monsters', 'Monsters', D.monsters.length, sprite('monsters/orc', 48)], ['items', 'Items', D.items.length, pic('items/red_potion')], ['maps', 'Maps', World.length, pic('maps/southgate')], ['tower', 'Tower', D.tower.length + ' floors', sprite('npcs/tower_keeper', 48)], ['quests', 'Quests', D.quests.length, sprite('npcs/guide', 48)], ['cards', 'Cards', D.cards.length, pic('card')], ['crafting', 'Crafting', D.crafting.length + D.cooking.length, pic('items/iron_ore')], ['pets', 'Pets', D.pets.length, sprite('pets/bee', 48)], ...D.mounts ? [['mounts', 'Mounts', D.mounts.length, pic('mounts/horse')]] : [], ['rules', 'EXP & refining', '', pic('items/oridecon')]];
    page.innerHTML = `<h1>Everything in Romel</h1><div class="cards">${cards.map(c => `<a class="card" href="#/${c[0]}">${c[3]}<span><b>${c[1]}</b><small>${c[2]}</small></span></a>`).join('')}</div>
      <h2>World</h2>${worldTree()}`;
  } },

  classes: { name: 'Classes', show() {
    const one = j => j.ComingSoon ? `<div class="card soon">${sprite('jobs/' + j.Job, 56)}<span><b>${esc(j.Name)}</b> <span class="tag">coming soon</span></span></div>` : `<a class="card" href="${url('classes', j.Job)}">${sprite('jobs/' + j.Job, 56)}<span><b>${esc(j.Name)}</b>${j.Tier ? `<small>${(buildsOfJob[j.Job] || []).map(b => esc(b.Name)).join(', ')}</small>` : ''}</span></a>`;
    page.innerHTML = `<h1>Classes</h1><div class="cards">${one(Job.Novice)}</div><div class="cols" style="margin-top:20px">${firstJobs.map(j => `<section class="panel"><div class="list">${one(j)}${(secondJobs[j.Job] || []).filter(k => canPlay(k.Job)).map(k => `<div style="margin-left:26px">${one(k)}</div>`).join('')}</div></section>`).join('')}</div>`;
  }, one(id) {
    const j = Job[id]; if (!j || !canPlay(id)) return missing();
    const line = [j, Job[j.FirstJob], id === 'Novice' ? null : Job.Novice].filter(Boolean), next = (secondJobs[id] || []).filter(k => canPlay(k.Job));
    page.innerHTML = `<div class="head">${sprite('jobs/' + id, 96)}${j.Follower ? sprite('followers/' + id, 72) : ''}<div><h1>${esc(j.Name)}</h1>${j.FirstJob ? `from <a href="${url('classes', j.FirstJob)}">${esc(Job[j.FirstJob].Name)}</a>` : ''}${next.length ? `becomes ${next.map(k => `<a href="${url('classes', k.Job)}">${esc(k.Name)}</a>`).join(' or ')}` : ''}<p>${esc(j.Description).replace(/\n/g, '<br>')}</p>${j.Ghosts ? `<p>Up to ${j.Ghosts} ghost${j.Ghosts > 1 ? 's' : ''} hit along.</p>` : ''}${j.AccountBonus ? `<p>All characters of the account: ${AccountBonusText[j.AccountBonus](j.AccountBonusStep)} at Base Lv 40, 60, 80 and 100 each.</p>` : ''}</div></div>
      <div class="split"><div>${line.map(skillTree).join('')}</div><aside class="panel side" id="side"></aside></div>
      <h2>Builds</h2><div class="cols">${(buildsOfJob[id] || []).map(b => box(esc(b.Name), `<p>${esc(b.Description)}</p>${tags(['Str', 'Agi', 'Vit', 'Int', 'Dex', 'Luk'].filter(s => b[s]).map(s => stat(s) + ' ' + b[s]))}${tags([...(b.Weapons || []).map(words), ...(b.Ranged ? ['Fights from range'] : [])])}<ol>${(b.Skills || []).map(s => `<li>${skillLink(s.Skill, s.Level)}</li>`).join('')}</ol>${j.Tier ? `<p><a href="${buildLink(b)}">Open in the planner</a></p>` : ''}`)).join('')}</div>
      ${isDeckOn && j.OrbsAreCards ? deckBoxes() : ''}
      ${(D.choices || []).some(c => c.Job === id) ? `<h2>Skill choices</h2><p class="dim">One of three at each level. The Job Master takes them back for gold.</p><div class="cols">${Object.entries(group(D.choices.filter(c => c.Job === id), c => c.Level)).map(([lv, l]) => box('Lv ' + lv, l.map(c => `<p><b>${esc(c.Name)}</b><br><small>${esc(c.Description)}</small></p>`).join(''))).join('')}</div>` : ''}
      <h2>Numbers</h2><div class="cols">${box('Attack delay (lower is faster)', rows((j.Weapons || []).map(w => [words(w.Weapon), num(w.Delay)])))}${box('Stat bonus at job level', rows(Object.entries(j.BonusLevels || {}).map(([s, l]) => [stat(s), l.join(', ')])))}</div>`;
    const pickSkill = s => { $('#side').innerHTML = skillPanel(Skill[s]); document.querySelectorAll('.node').forEach(n => n.classList.toggle('on', n.dataset.skill === s)); document.querySelectorAll('.tree path').forEach(p => p.classList.toggle('hot', p.dataset.from === s || p.dataset.to === s)); };
    document.querySelectorAll('[data-skill]').forEach(b => b.onclick = () => pickSkill(b.dataset.skill));
    const first = $('[data-skill]'); if (first) pickSkill(first.dataset.skill);
  } },

  skills: { name: 'Skills', show: () => listing('skills', { title: 'Skills', data: skillsNow, search: s => s.Name + ' ' + s.Job, sort: null,
    selects: [{ name: 'Class', of: s => s.Job, order: D.jobs.map(j => j.Job) }, { name: 'Type', of: s => s.Kind }, { name: 'Hits', of: s => s.Area }, { name: 'Element', of: s => s.Element }],
    columns: [{ name: 'Skill', value: s => s.Name, show: s => skillLink(s.Id) }, { name: 'Class', value: s => Job[s.Job]?.Name ?? s.Job }, { name: 'Type', value: s => words(s.Kind) }, { name: 'Hits', value: s => s.Area === 'Self' ? '' : words(s.Area) }, { name: 'Max', n: 1, value: maxLevel },
      ...[['Damage %', 'DamagePercent'], ['SP', 'SpCost'], ['Cooldown', 'CooldownSeconds'], ['Cast', 'CastSeconds'], ['Radius', 'AreaRadius'], ['Targets', 'MaxTargets']].map(([name, k]) => ({ name, n: 1, hint: 'At the highest level', value: s => at(s.Numbers?.[k], maxLevel(s)) ?? 0, show: s => { const v = at(s.Numbers?.[k], maxLevel(s)); return v ? num(v) : ''; } }))] }),
  one(id) {
    const s = Skill[id]; if (!s || !canPlay(s.Job)) return missing();
    const leads = skillsNow.filter(x => (x.Requires || []).some(r => r.Skill === id));
    page.innerHTML = `<div class="cols"><section class="panel">${skillPanel(s)}</section><div class="list">${box('Leads to', rows(leads.map(x => [skillLink(x.Id), 'at Lv ' + x.Requires.find(r => r.Skill === id).Level])))}${box('In builds', rows(usersOf(s).map(b => [`<a href="${url('classes', b.Job)}">${esc(Job[b.Job].Name)}: ${esc(b.Name)}</a>`, 'Lv ' + Math.max(...b.Skills.filter(x => x.Skill === id).map(x => x.Level))])))}${box('Gear that boosts it', rows(D.items.filter(i => (i.EquipBonus?.SkillDamage || []).some(x => x.Skill === id)).map(i => [itemLink(i.Id), signed(i.EquipBonus.SkillDamage.find(x => x.Skill === id).Percent) + '%'])))}</div></div>`;
  } },

  planner: { name: 'Planner', show() { const b = buildsOfJob.Blacksmith[0]; showPlanner(plan ?? Object.assign(spendAs(newPlan(b.Job), b), { name: b.Name })); }, one(id) { const p = openPlan(id); if (p) showPlanner(p); else missing(); } },

  stats: { name: 'Stats', show() { page.innerHTML = '<h1>Stats</h1>' + StatPage.map(([title, list]) => `<h2>${title}</h2><div class="cols">${list.map(([name, what, facts]) => `<section class="panel" id="stat-${short(name)}"><h3>${name}</h3>${what ? `<p>${what}</p>` : ''}<ul>${facts.map(f => `<li>${f}</li>`).join('')}</ul></section>`).join('')}</div>`).join(''); },
    one(id) { this.show(); const p = $('#stat-' + short(id)); p?.classList.add('found'); setTimeout(() => p?.scrollIntoView({ block: 'center' })); } },

  monsters: { name: 'Monsters', show: () => listing('monsters', { title: 'Monsters', data: D.monsters, sort: 'Lv', search: m => m.DisplayName + ' ' + (spawnsOfMonster[m.Id] || []).map(s => MapOf[s.Map].Name).join(' '),
    selects: [{ name: 'Map', of: m => (spawnsOfMonster[m.Id] || []).map(s => s.Map), label: v => MapOf[v].Name, order: D.maps.map(m => m.Id) }, { name: 'Element', of: m => m.Element ?? 'Neutral' }, { name: 'Race', of: m => m.Race ?? 'Formless' }, { name: 'Size', of: m => m.Size ?? 'Medium', order: ['Small', 'Medium', 'Large'] }], checks: [{ name: 'Bosses', of: m => m.IsBoss }, { name: 'Attacks first', of: m => m.Aggressive }],
    columns: [{ name: 'Monster', value: m => m.DisplayName, show: m => monsterLink(m.Id) + (m.IsBoss ? ' <span class="tag boss">Boss</span>' : '') + leaningTag(m) }, { name: 'Lv', n: 1, value: m => m.Level }, { name: 'HP', n: 1, value: m => m.MaxHp }, { name: 'ATK', n: 1, value: m => m.Atk }, { name: 'DEF', n: 1, value: m => m.HardDef ?? 0 }, { name: 'MDEF', n: 1, value: m => m.Mdef ?? 0 }, { name: 'ACC', n: 1, value: m => m.Hit }, { name: 'FLEE', n: 1, value: m => m.Flee }, { name: 'EXP', n: 1, value: m => m.BaseExp }, { name: 'Job EXP', n: 1, value: m => m.JobExp },
      { name: 'EXP / HP', n: 1, hint: 'Base EXP per point of HP', value: m => m.BaseExp / m.MaxHp }, { name: 'Max EXP / h', n: 1, hint: 'Base EXP an hour if every one dies the moment it respawns', value: m => cap(m.Id, 'BaseExp'), show: m => num(Math.round(cap(m.Id, 'BaseExp'))) },
      { name: 'Element', value: m => `${m.Element ?? 'Neutral'} ${m.ElementLevel ?? 1}` }, { name: 'Race', value: m => words(m.Race ?? 'Formless') }, { name: 'Size', value: m => m.Size ?? 'Medium' }, { name: 'Where', value: m => (spawnsOfMonster[m.Id] || []).map(s => MapOf[s.Map].Name).join(', ') }] }),
  one(id) {
    const m = Monster[id]; if (!m) return missing();
    const spots = spawnsOfMonster[id] || [], pet = petOfMonster[id];
    page.innerHTML = `<div class="head">${sprite('monsters/' + id, 110)}<div><h1>${esc(m.DisplayName)}</h1>${m.IsBoss ? '<span class="tag boss">Boss</span>' : ''}${leaningTag(m)}${tags(['Lv ' + m.Level, `${m.Element ?? 'Neutral'} ${m.ElementLevel ?? 1}`, words(m.Race ?? 'Formless'), m.Size ?? 'Medium', m.Aggressive ? 'Attacks first' : 'Peaceful'])}</div></div>
      <div class="cols">${box('Stats', kv([['HP', num(m.MaxHp)], ['ATK', num(m.Atk)], ['DEF', `${num(m.HardDef)} + ${num(m.SoftDef)}`], ['MDEF', num(m.Mdef)], ['ACC', num(m.Hit)], ['AVD', num(m.Flee)], ['Attacks every', num(m.AttackIntervalSeconds ?? 1.5) + ' s'], ['Attack range', num(m.AttackRange ?? 1.1)], ['Sees you at', m.Aggressive ? num(m.AggroRange ?? 3) : undefined], ['Speed', num(m.MoveSpeed ?? 2)], ['On hit', m.HasOnHitStatus ? `${num(m.OnHitChancePercent)}% ${m.OnHitStatus}` : undefined]]))}
      ${box('EXP', kv([['Base', num(m.BaseExp)], ['Job', num(m.JobExp)], ['Per HP', num(m.BaseExp / m.MaxHp)], ['Max an hour', spots.length ? `${num(Math.round(cap(id, 'BaseExp')))} <small>base</small>, ${num(Math.round(cap(id, 'JobExp')))} <small>job</small>` : undefined]]) + '<p class="dim">Max an hour: every one killed the moment it respawns.</p>')}
      ${box('Drops', rows([...(m.Drops || []).map(d => [itemLink(d.Item), rate(d.RateBasisPoints)]), ...(m.Card ? [[itemLink(m.Card), rate(m.CardRateBasisPoints ?? 1)], ...(Item[m.Card + '_shard'] ? [[itemLink(m.Card + '_shard'), rate(Math.min(10000, (m.CardRateBasisPoints ?? 1) * 100))]] : [])] : [])]))}
      ${box('Where', rows(spots.map(s => [mapLink(s.Map), `${s.Count ?? 1} at once, back in ${num(s.RespawnSeconds)} s`])))}${box('Quests', rows((wantedBy[id] || []).map(q => [questLink(q), 'x ' + (q.RequiredCount ?? 1)])))}${pet ? box('Pet', `<a href="#/pets">${esc(pet.Name)}</a>, caught with ${itemLink(pet.TamingItem)} (${num(pet.CatchPercent)}%)`) : ''}</div>`;
  } },

  items: { name: 'Items', show: () => listing('items', { title: 'Items', data: D.items, search: i => i.DisplayName + ' ' + itemLines(i).join(' '), sort: null,
    selects: [{ name: 'Kind', of: i => i.Kind }, { name: 'Slot', of: i => i.Part }, { name: 'Weapon', of: i => i.WeaponType && i.WeaponType !== 'None' ? i.WeaponType : null }], checks: [{ name: 'Sold by NPCs', of: i => i.BuyPrice }, { name: 'Crafted', of: i => craftOf[i.Id] }, { name: 'Dropped', of: i => droppedBy[i.Id] }],
    columns: [{ name: 'Item', value: i => i.DisplayName, show: i => itemLink(i.Id) }, { name: 'Kind', value: itemKind }, { name: 'Req. Lv', n: 1, value: i => i.RequiredLevel ?? 1, show: i => i.Kind === 'Equipment' ? num(i.RequiredLevel ?? 1) : '' }, { name: 'ATK', n: 1, value: i => i.Atk ?? 0, show: i => i.Atk ? num(i.Atk) : '' }, { name: 'MATK', n: 1, value: i => i.Matk ?? 0, show: i => i.Matk ? num(i.Matk) : '' }, { name: 'DEF', n: 1, value: i => i.Def ?? 0, show: i => i.Def ? num(i.Def) : '' }, { name: 'Effect', wrap: 1, value: i => itemLines(i).filter(t => !/^(ATK|MATK|DEF) \d/.test(t)).join(', ') }, { name: 'Buy', n: 1, value: i => i.BuyPrice ?? 0, show: i => i.BuyPrice ? num(i.BuyPrice) : '' }, { name: 'Sell', n: 1, value: i => i.SellPrice ?? 0, show: i => i.SellPrice ? num(i.SellPrice) : '' }] }),
  one(id) {
    const i = Item[id] ?? shard(id); if (!i) return missing();
    const c = craftOf[id], dish = dishOf[id], pet = D.pets.find(p => p.TamingItem === id || p.Egg === id), mount = (D.mounts || []).find(m => m.Saddle === id || m.Item === id), mats = l => (l || []).map(x => itemLink(x.Item, count(x))).join('<br>');
    page.innerHTML = `<div class="head">${itemPic(id, 'l')}<div><h1>${esc(i.DisplayName)}</h1>${tags([itemKind(i), i.Kind === 'Equipment' && `Lv ${i.RequiredLevel ?? 1}`])}</div></div>
      <div class="cols">${box('Effect', itemLines(i).map(t => `<div>${t}</div>`).join(''))}${box('Price', i.BuyPrice || i.SellPrice ? kv([['Buy', i.BuyPrice && num(i.BuyPrice) + ' g'], ['Sell', i.SellPrice && num(i.SellPrice) + ' g']]) : '')}${box('Sold by', i.BuyPrice ? rows(soldBy(i).map(n => [npcLink(n)])) : '')}
      ${box('Dropped by', rows((droppedBy[id] || []).sort((a, b) => b.rate - a.rate).map(d => [monsterLink(d.m.Id), rate(d.rate)])))}${box('Crafted', c && `${mats(c.Materials)}<p>${num(c.Zeny)} g, by ${npcLink(c.CrafterNpcId)}</p>`)}${box('Cooked', dish && `${mats(dish.Ingredients)}<p>${words(dish.Method ?? 'Grill')}, ${stars(dish)}, Cooking level ${cookLevel(dish)}</p><p>First taste, for good: ${bonus(dish.FirstTaste).join(', ')}</p>`)}
      ${(i.Upgrades || []).map((u, n) => box('Upgrade ' + ['I', 'II', 'III'][n], `<p>${itemLines({ Atk: u.Atk, Matk: u.Matk, Def: u.Def, EquipBonus: u.Bonus }).join(', ')}</p>${mats(u.Materials)}<p>${num(u.Zeny)} g</p>`)).join('')}${box('End upgrade', i.UpgradesInto && `<p>becomes ${itemLink(i.UpgradesInto)}</p>${mats(i.EndMaterials)}<p>${num(i.EndZeny)} g</p>`)}${box('Upgraded from', rows((upgradeFrom[id] || []).map(x => [itemLink(x.Id)])))}
      ${box('Used for', rows((usedIn[id] || []).map(u => [`<a href="${u.link}">${esc(u.what)}</a>`, 'x ' + u.n])))}${box('Quest reward', rows((rewardOf[id] || []).map(q => [questLink(q)])))}${box('Wanted by', rows((wantedBy[id] || []).map(q => [questLink(q), 'x ' + (q.RequiredCount ?? 1)])))}${box('Given to new', rows(D.jobs.filter(j => j.StarterWeapon === id || (j.StarterGear || []).includes(id)).map(j => [`<a href="${url('classes', j.Job)}">${esc(j.Name)}</a>`])))}${box('Growth chest', rows(D.chests.filter(h => (h.Items || []).some(x => x.Item === id) || (h.Weapons || []).includes(id)).map(h => ['At Base Lv ' + h.Level])))}${box('Pet', pet && `<a href="#/pets">${esc(pet.Name)}</a>`)}${box('Mount', mount && `<a href="#/mounts">${esc(mount.Name)}</a>`)}</div>`;
  } },

  maps: { name: 'Maps', show() { page.innerHTML = `<h1>World</h1>${worldTree()}<h2>All maps</h2><div class="cards">${World.map(m => `<a class="card" href="${url('maps', m.Id)}"><img class="icon l" src="img/maps/${m.Id}.png" alt="" style="object-fit:cover"><span><b>${esc(m.Name)}</b><small>${levels(m.Id)}</small></span></a>`).join('')}</div>`; },
  one(id) {
    const m = MapOf[id]; if (!m) return missing(); if (m.Tower) return pages.tower.show();
    const x = v => (v / m.Width * 100).toFixed(2) + '%', y = v => ((1 - v / m.Height) * 100).toFixed(2) + '%', spots = spawnsOfMap[id] || [], npcs = npcsOfMap[id] || [];
    page.innerHTML = `<h1>${esc(m.Name)}</h1><p>${tags([m.Town && 'Town', spots.length && levels(id)])} Leads to ${(m.Warps || []).map(w => mapLink(w.To)).join(', ')}</p>
      <div class="map"><img src="img/maps/${id}.png" alt="${esc(m.Name)}">${spots.map(s => `<a class="spot ${Monster[s.Monster].IsBoss ? 'boss' : ''}" href="${url('monsters', s.Monster)}" data-tip="monster:${s.Monster}" style="left:${x(s.X)};top:${y(s.Y)};width:${s.Radius * 2 / m.Width * 100}%;aspect-ratio:1;min-width:38px">${sprite('monsters/' + s.Monster, 44)}</a>`).join('')}${npcs.map(n => `<span class="pin" title="${esc(n.Name)}" style="left:${x(n.X)};top:${y(n.Y)}">${sprite('npcs/' + n.Id, 26)}</span>`).join('')}${(m.Warps || []).map(w => `<a class="warp" href="${url('maps', w.To)}" style="left:clamp(50px,${x(w.X)},calc(100% - 50px));top:${y(w.Y)}">${esc(MapOf[w.To].Name)}</a>`).join('')}</div>
      ${spots.length ? `<h2>Monsters</h2><div class="scroll"><table><thead><tr><th>Monster</th><th class="n">Lv</th><th class="n">HP</th><th class="n">At once</th><th class="n">Respawn</th><th class="n">EXP</th><th class="n" title="Every one killed the moment it respawns">Max kills / h</th><th class="n">Max EXP / h</th></tr></thead><tbody>${[...spots].sort((a, b) => Monster[a.Monster].Level - Monster[b.Monster].Level).map(s => { const k = Monster[s.Monster]; return `<tr><td>${monsterLink(s.Monster)}${leaningTag(k)}</td>${[k.Level, k.MaxHp, s.Count ?? 1].map(v => `<td class="n">${num(v)}</td>`).join('')}<td class="n">${num(s.RespawnSeconds)} s</td><td class="n">${num(k.BaseExp)}</td><td class="n">${num(Math.round(perHour(s)))}</td><td class="n">${num(Math.round(perHour(s) * k.BaseExp))}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
      ${npcs.length ? `<h2>People</h2><div class="cols">${npcs.map(n => box(`${sprite('npcs/' + n.Id, 40)} ${esc(n.Name)}`, `${tags((n.Roles || '').replace('Kafra', 'Waykeeper').split(', ').map(words))}<p class="dim">${esc(n.Greeting)}</p>${soldAt[n.Id] ? `<details><summary>Sells ${soldAt[n.Id].length} things</summary>${rows(soldAt[n.Id].map(i => [itemLink(i.Id), num(i.BuyPrice) + ' g']))}</details>` : ''}`)).join('')}</div>` : ''}`;
  } },

  tower: { name: 'Tower', show() {
    const boss = f => f.Boss, last = D.tower.length, name = id => esc(D.blessings.find(b => b.Id === id).Name);
    const list = l => rows(l.map(b => [`<b>${esc(b.Name)}</b><br><small>${esc(b.Description)}</small>`, (b.Stacks ?? 1) > 1 ? 'up to ' + b.Stacks : '']));
    const own = b => !b.Class && !b.Needs, lines = [...new Set(D.blessings.map(b => b.Class).filter(Boolean))];
    const chest = f => (Monster[f.Monsters[0]].Card ? [itemLink(Monster[f.Monsters[0]].Card + '_shard', 5)] : []).concat((f.Chest || []).map(c => itemLink(c.Item, count(c)))).join('<br>');
    page.innerHTML = `<div class="head">${sprite('npcs/tower_keeper', 96)}<div><h1>The Tower</h1><p>${tags(['Solo', 'From Lv 20', last + ' floors', 'Free, no limits', 'No timer'])}</p><p>${npcLink('tower_keeper')} lets you in.</p></div></div>
      <div class="cols">${box('How it goes', '<p>Clear a floor and the stairs open. The monsters are always the same, but how many come and how strong they are is different every climb.</p><p>After every second floor choose 1 of 3 blessings. They last until the climb ends. The monsters get stronger with every choice: +14% HP and EXP, +25% damage.</p><p>Every monster attacks once you are within 6 tiles and it sees you.</p><p>Auto-battle fights and takes the stairs. The next floor waits until you chose a blessing.</p>')}
      ${box('Kinds of floor', rows([['Pack', '8 monsters'], ['Swarm', '16 with half the HP'], ['Champions', '2 with four times the HP'], ['Ambush', '3 waves of 4'], ['Treasure', '8 with double loot'], ['Boss', 'every 5th floor']]) + '<p class="dim">Never the same kind twice in a row.</p>')}
      ${box('Starting and stopping', '<p>Start at floor 1, or up to 10 floors below your best, always right after a boss. Only floors you cleared can be skipped. You get the blessings of the floors you skip.</p><p>Leave at any time through the green portal where you came in: you go on from the last boss. Dying ends the climb, but costs no EXP and you keep what you found.</p>')}
      ${box('Boss chests', '<p>The first time: 15 shards of the boss\'s card and ore. Then one chest a week with 5 shards; two weeks are kept. A boss also opens the chests of those below it.</p>')}</div>
      <h2>Blessings</h2><p class="dim">One free reroll per boss beaten, then 500 g, twice as much each time.</p>
      <div class="cols">${box('For everyone', list(D.blessings.filter(own)))}<div class="list">${box('Pairs', rows(D.blessings.filter(b => b.Needs).map(b => [`<b>${esc(b.Name)}</b><br><small>${esc(b.Description)}</small>`, `with ${b.Needs.map(name).join(' and ')}`])))}${lines.map(c => box(`${esc(Job[c].Name)} and what it becomes`, list(D.blessings.filter(b => b.Class === c)))).join('')}</div></div>
      <h2>Floors</h2>${rooms.map((m, i) => { const end = (rooms[i + 1]?.FromFloor ?? last + 1) - 1; return `<div class="split tower"><div class="scroll"><table><thead><tr><th class="n">Floor</th><th>Monsters</th><th class="n">Lv</th><th>Weekly chest</th></tr></thead><tbody>${D.tower.filter(f => f.Floor >= m.FromFloor && f.Floor <= end).map(f => `<tr><td class="n">${f.Floor}</td><td>${f.Monsters.map(x => `${monsterLink(x)}${boss(f) ? ` ${(f.Count ?? 1) > 1 ? 'x ' + f.Count : ''} <span class="tag boss">Boss</span>` : ''}`).join('<br>')}</td><td class="n">${f.Monsters.map(x => Monster[x].Level).join('<br>')}</td><td>${boss(f) ? chest(f) : ''}</td></tr>`).join('')}</tbody></table></div><aside><img src="img/maps/${m.Id}.png" alt="Floors ${m.FromFloor} to ${end}"><p class="dim">Floors ${m.FromFloor} to ${end}</p></aside></div>`; }).join('')}`;
  } },

  quests: { name: 'Quests', show: () => listing('quests', { title: 'Quests', intro: D.side_quests ? `<h2>Side quests, once you have been to Romelstead</h2><ul>${D.side_quests.map(q => `<li><b>${esc(q.Title)}</b>${q.MinLevel ? ` (Lv ${q.MinLevel})` : ''}: ${esc(q.Description)}</li>`).join('')}</ul><h2>Main quests</h2>` : '', data: D.quests.map((q, i) => Object.assign(q, { No: i + 1 })), sort: '#', search: q => q.Title + ' ' + (q.Description ?? ''), selects: [{ name: 'Type', of: q => q.Type }],
    columns: [{ name: '#', n: 1, value: q => q.No }, { name: 'Quest', value: q => q.Title, show: questLink }, { name: 'Goal', value: q => goalText(q), show: goal }, { name: 'EXP', n: 1, value: q => q.BaseExp ?? 0 }, { name: 'Job EXP', n: 1, value: q => q.JobExp ?? 0 }, { name: 'Gold', n: 1, value: q => q.Zeny ?? 0 }, { name: 'Items', value: q => (q.Items || []).length, show: q => (q.Items || []).map(i => itemLink(i.Item, count(i))).join(', ') }] }),
  one(id) {
    const n = D.quests.findIndex(q => q.Id === id), q = D.quests[n]; if (!q) return missing();
    page.innerHTML = `<h1>${n + 1}. ${esc(q.Title)}</h1><p>${esc(q.Description ?? '')}</p><div class="cols">${box('Goal', goal(q) + (q.TurnInNpcId ? `<p>Report to ${npcLink(q.TurnInNpcId)}</p>` : ''))}${box('Reward', kv([['Base EXP', q.BaseExp && num(q.BaseExp)], ['Job EXP', q.JobExp && num(q.JobExp)], ['Gold', q.Zeny && num(q.Zeny)]]) + (q.Items || []).map(i => itemLink(i.Item, count(i))).join('<br>'))}</div><p>${n ? '← ' + questLink(D.quests[n - 1]) : ''} &nbsp; ${D.quests[n + 1] ? questLink(D.quests[n + 1]) + ' →' : ''}</p>`;
  } },

  cards: { name: 'Cards', show: () => listing('cards', { title: 'Cards', intro: `<p>Wear one in a slot, or deposit it in the Album for its bonus. Album bonus at ${D.album.map(a => `<b>${a.Cards}</b> cards: ${bonus(a.Bonus).join(', ')}`).join('; ')}.</p>`, data: D.cards, sort: null, search: c => c.DisplayName + ' ' + bonus(c.EquipBonus).join(' '), selects: [{ name: 'Slot', of: c => c.Part }],
    columns: [{ name: 'Card', value: c => c.DisplayName, show: c => itemLink(c.Id) }, { name: 'Slot', value: c => words(c.Part ?? '') }, { name: 'Worn', wrap: 1, value: c => bonus(c.EquipBonus).join(', ') }, { name: 'Deposited', wrap: 1, value: c => bonus(c.DepositBonus).join(', ') }, { name: 'From', value: c => Monster[c.MonsterId]?.DisplayName, show: c => monsterLink(c.MonsterId) }, { name: 'Lv', n: 1, value: c => Monster[c.MonsterId]?.Level ?? 0 }, { name: 'Rate', n: 1, value: c => Monster[c.MonsterId]?.CardRateBasisPoints ?? 1, show: c => rate(Monster[c.MonsterId]?.CardRateBasisPoints ?? 1) }] }),
  one(id) { const c = Card[id]; if (!c) return missing(); page.innerHTML = `<div class="head">${pic('card', 'l')}<h1>${esc(c.DisplayName)}</h1></div><div class="cols">${box('Worn: ' + words(c.Part ?? ''), bonus(c.EquipBonus).map(t => `<div>${t}</div>`).join(''))}${box('Deposited in the Album', bonus(c.DepositBonus).map(t => `<div>${t}</div>`).join(''))}${box('Dropped by', rows([[monsterLink(c.MonsterId), rate(Monster[c.MonsterId].CardRateBasisPoints ?? 1)]]))}${isDeckOn ? (m => box("In a Fatedealer's deck", `<p>Hits ${cardHits[m.Size ?? 'Medium'][1]} for ${num(cardDamage(m))}% MATK, ${num(cardDamage(m, 50))}% once it is in the Album.</p><p>${words(raceOf(m))}: ${(e => effectText[e.Effect](e))(D.card_effects.find(e => e.Race === raceOf(m)))}.</p>`))(Monster[c.MonsterId]) : ''}</div>`; } },

  crafting: { name: 'Crafting', show() {
    const made = l => `<div class="scroll"><table><tbody>${l.map(r => `<tr><td>${itemLink(r.Item ?? r.Dish)}</td><td class="wrap">${esc(itemLines(Item[r.Item ?? r.Dish]).join(', '))}</td><td class="wrap">${(r.Materials ?? r.Ingredients).map(x => itemLink(x.Item, count(x))).join('<br>')}</td><td class="n">${r.Zeny ? num(r.Zeny) + ' g' : ''}</td></tr>`).join('')}</tbody></table></div>`;
    const dishes = l => `<div class="scroll"><table><thead><tr><th>Dish</th><th>Stars</th><th>Cooking Lv</th><th>Effect</th><th>Ingredients</th><th>First taste</th></tr></thead><tbody>${[...l].sort((a, b) => a.Stars - b.Stars).map(r => `<tr><td>${itemLink(r.Dish)}</td><td>${stars(r)}</td><td class="n">${cookLevel(r)}</td><td class="wrap">${esc(itemLines(Item[r.Dish]).join(', '))}</td><td class="wrap">${r.Ingredients.map(x => itemLink(x.Item, count(x))).join('<br>')}</td><td class="wrap">${bonus(r.FirstTaste).join(', ')}</td></tr>`).join('')}</tbody></table></div>`;
    page.innerHTML = `<h1>Crafting</h1>${Object.entries(group(D.crafting, r => r.CrafterNpcId)).map(([n, l]) => `<h2>${esc(Npc[n]?.Name ?? n)}</h2>${made(l)}`).join('')}<h2>Hats</h2><p>Every hat you ever had leaves its bonus for good. Different hats: ${D.hat_milestones.map(t => `<b>${t.Hats}</b>: ${bonus(t.Bonus).join(', ')}`).join('; ')}.</p><div class="scroll"><table><tbody>${D.hats.map(h => `<tr><td>${itemLink(h.Item)}</td><td class="wrap">${bonus(h.Bonus).join(', ')}</td></tr>`).join('')}</tbody></table></div><h2>Dishes</h2><p>The first taste of a dish leaves its bonus for good. Different dishes eaten: ${D.tasting.map(t => `<b>${t.Dishes}</b>: ${bonus(t.Bonus).join(', ')}`).join('; ')}.</p>${Object.entries(group(D.cooking, r => r.Method ?? 'Grill')).map(([m, l]) => `<h3>${words(m)}</h3>${dishes(l)}`).join('')}`;
  } },

  pets: { name: 'Pets', show() { page.innerHTML = `<h1>Pets</h1><div class="cols">${D.pets.map(p => box('', `<div class="head" style="margin:0">${sprite('pets/' + p.Id, 80)}<div><b>${esc(p.Name)}</b><div>${monsterLink(p.Monster)}</div><div>${itemLink(p.TamingItem)} <small>${num(p.CatchPercent)}% a try</small></div><div>${itemLink(p.Egg)}</div><div>${[...bonus(p.Bonus), p.LootPricePercent && `Loot sells for +${p.LootPricePercent}%`, p.MaxHpPercent && `Max HP +${p.MaxHpPercent}%`, p.MaxSpPercent && `Max SP +${p.MaxSpPercent}%`].filter(Boolean).join(', ')}</div></div></div>`)).join('')}</div>`; } },

  ...D.mounts && { mounts: { name: 'Mounts', show() {
    page.innerHTML = `<h1>Mounts</h1><p>All of them walk 50% faster. You get on by yourself on a longer walk and off again to fight; R is on or off by hand. With ${D.mount_milestones.map(m => `<b>${m.Mounts}</b>`).join(', ')} different mounts every one is another ${D.mount_milestones[0].Speed}% faster.</p>
      <div class="cols">${D.mounts.map(m => box('', `<div class="head" style="margin:0">${pic('mounts/' + m.Id, 'l')}<div><b>${esc(m.Name)}</b><div>${wayTo(m)}</div><div>${bonus(m.Bonus).join(', ')}, for good</div></div></div>`)).join('')}</div>`; } } },

  rules: { name: 'EXP & refining', show() {
    page.innerHTML = `<h1>EXP &amp; refining</h1><h2>Refining</h2><p>A weapon's refine adds a share of its own ATK and MATK, stages included: ${(D.refine.find(r => r.PowerPercent)?.PowerPercent || []).map((p, i) => `+${i + 1}: <b>${p}%</b>`).join(', ')}. Every refine on anything else worn adds DEF +${D.refine.find(r => r.DefPerRefine)?.DefPerRefine}.</p><div class="scroll"><table><thead><tr><th>Gear</th><th>Material</th><th class="n">Fee</th>${Array.from({ length: 10 }, (_, i) => `<th class="n">+${i + 1}</th>`).join('')}</tr></thead><tbody>${D.refine.map(r => `<tr><td>${words(r.Id)}</td><td>${r.Material ? itemLink(r.Material) : ''}</td><td class="n">${num(r.Fee)}</td>${r.Rates.map(x => `<td class="n">${x}%</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <h2>EXP to the next level</h2><div class="cols">${D.exp.map(e => box(words(e.Id), `<div style="max-height:420px;overflow:auto"><table><tbody>${e.Exp.map((x, i) => `<tr><td class="n">${i + 1}</td><td class="n">${num(x)}</td></tr>`).join('')}</tbody></table></div>`)).join('')}</div>`; } },

  ...D.releases && { news: { name: "What's new", show() {
    page.innerHTML = `<h1>What's new</h1>${D.releases.map(r => `<h2>Version ${esc(r.Version)} <small>${esc(r.Date)}</small></h2><ul>${r.Changes.split('\n').map(c => `<li>${esc(c)}</li>`).join('')}</ul>`).join('')}`; } } },
};

const shard = id => id.endsWith('_shard') && Card[id.slice(0, -6)] ? { Id: id, DisplayName: Card[id.slice(0, -6)].DisplayName + ' Shard', Kind: 'CardShard' } : null;
for (const c of D.cards) Item[c.Id + '_shard'] ??= shard(c.Id + '_shard');
const missing = () => { page.innerHTML = '<h1>Not found</h1><p>It may have been renamed or removed. Try the search.</p>'; };
function levels(id) { const l = (spawnsOfMap[id] || []).map(s => Monster[s.Monster].Level); return l.length ? `Lv ${Math.min(...l)} to ${Math.max(...l)}` : 'No monsters'; }
function goalText(q) { const n = q.RequiredCount ?? 1; return ({ Kill: `Defeat ${n} `, KillOnAuto: `With Auto on, defeat ${n} `, Collect: `Collect ${n} `, TalkTo: 'Talk to ', UseItem: 'Use ', Cook: `Cook ${n} `, ReachBaseLevel: 'Base level ' + n, ReachJobLevel: 'Job level ' + n })[q.Type] ?? words(q.Type); }
function goal(q) { return goalText(q) + (q.Type === 'Kill' || q.Type === 'KillOnAuto' ? monsterLink(q.TargetId) : q.Type === 'Collect' || q.Type === 'UseItem' || q.Type === 'Cook' ? itemLink(q.TargetId) : q.Type === 'TalkTo' ? npcLink(q.TargetId) : ''); }
function worldTree() {
  const from = { southgate: [] }, queue = ['southgate'];
  for (const id of queue) for (const w of MapOf[id].Warps || []) if (!from[w.To]) { from[w.To] = [id]; queue.push(w.To); }
  return tree(queue, id => from[id], { w: 166, h: 58, gapX: 22, draw: (id, at) => `<a class="node" href="${url('maps', id)}" style="${at}"><img class="thumb" src="img/maps/${id}.png" alt=""><span>${esc(MapOf[id].Name)}<small>${[MapOf[id].Town && 'Town', spawnsOfMap[id] && levels(id)].filter(Boolean).join(', ')}</small></span></a>` });
}

// ---------- search ----------

const everything = [...D.jobs.filter(j => canPlay(j.Job)).map(j => ['Class', j.Name, url('classes', j.Job), () => sprite('jobs/' + j.Job, 28)]), ...D.monsters.map(m => ['Monster', m.DisplayName, url('monsters', m.Id), () => sprite('monsters/' + m.Id, 28)]), ...skillsNow.map(s => [`Skill, ${s.Job}`, s.Name, url('skills', s.Id), () => pic('skills/' + s.Id, 's')]),
  ['Tool', 'Build planner', '#/planner', () => ''], ...StatPage.flatMap(([, list]) => list.map(([name, what]) => ['Stat', name + (what.startsWith('A') && what.includes(':') ? ` (${what.split(':')[0]})` : ''), url('stats', name), () => ''])), ['Tower', 'The Tower', '#/tower', () => sprite('npcs/tower_keeper', 28)], ...D.blessings.map(b => ['Blessing', b.Name, '#/tower', () => '']), ...World.map(m => ['Map', m.Name, url('maps', m.Id), () => pic('maps/' + m.Id, 's')]), ...D.npcs.map(n => ['Person, ' + MapOf[n.Map].Name, n.Name, url('maps', n.Map), () => sprite('npcs/' + n.Id, 28)]), ...D.items.map(i => [words(i.Part ?? i.Kind), i.DisplayName, itemUrl(i.Id), () => itemPic(i.Id, 's')]), ...D.cards.map(c => ['Card', c.DisplayName, url('cards', c.Id), () => pic('card', 's')]), ...D.quests.map(q => ['Quest', q.Title, url('quests', q.Id), () => ''])];
const find = $('#search'), results = $('#results');
let chosen = 0;
const mark = () => [...results.children].forEach((a, i) => { a.classList.toggle('on', i === chosen); if (i === chosen) a.scrollIntoView({ block: 'nearest' }); });
const closeSearch = () => { results.hidden = true; };
find.oninput = find.onfocus = () => {
  const t = find.value.trim().toLowerCase(), score = n => n === t ? 0 : n.startsWith(t) ? 1 : n.includes(' ' + t) ? 2 : 3;
  const hits = t ? everything.filter(x => x[1].toLowerCase().includes(t)).sort((a, b) => score(a[1].toLowerCase()) - score(b[1].toLowerCase())).slice(0, 30) : [];
  results.innerHTML = hits.map(x => `<a href="${x[2]}">${x[3]()}<span>${esc(x[1])}</span><small>${esc(words(x[0]))}</small></a>`).join('') || (t ? '<a>Nothing found</a>' : '');
  results.hidden = !t; chosen = 0; mark();
};
find.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); chosen = Math.max(0, Math.min(results.children.length - 1, chosen + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
  else if (e.key === 'Enter' && results.children[chosen]?.hasAttribute('href')) { location.hash = results.children[chosen].getAttribute('href'); closeSearch(); find.blur(); }
  else if (e.key === 'Escape') { closeSearch(); find.blur(); }
};
document.addEventListener('click', e => { if (!e.target.closest('.search') || e.target.closest('#results a')) closeSearch(); });
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); find.focus(); find.select(); } });

// ---------- tooltips ----------

const tip = $('#tip');
const tips = {
  item: id => { const i = Item[id], c = Card[id]; return c ? `<b>${esc(c.DisplayName)}</b><br><small>${words(c.Part ?? '')}</small><br>${bonus(c.EquipBonus).join('<br>')}` : i && `<b>${esc(i.DisplayName)}</b><br><small>${itemKind(i)}</small><br>${itemLines(i).join('<br>')}`; },
  monster: id => { const m = Monster[id]; return m && `<b>${esc(m.DisplayName)}</b> Lv ${m.Level}<br>HP ${num(m.MaxHp)}, ATK ${num(m.Atk)}, EXP ${num(m.BaseExp)}<br><small>${m.Element ?? 'Neutral'} ${m.ElementLevel ?? 1}, ${words(m.Race ?? 'Formless')}, ${m.Size ?? 'Medium'}</small>`; },
  skill: id => { const s = Skill[id], lv = maxLevel(s); return `<b>${esc(s.Name)}</b> <small>${esc(Job[s.Job]?.Name ?? s.Job)}, at Lv ${lv}</small><br>${skillColumns(s).map(c => `${c[0]} ${num(at(c[1], lv))}`).join('<br>')}`; },
};
document.addEventListener('mouseover', e => { const a = e.target.closest?.('[data-tip]'); if (!a) { tip.hidden = true; return; } const [k, id] = a.dataset.tip.split(':'), html = tips[k](id); tip.hidden = !html; if (html) tip.innerHTML = html; });
document.addEventListener('mousemove', e => { if (tip.hidden) return; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(4, Math.min(e.clientX + 16, innerWidth - r.width - 8)) + 'px'; tip.style.top = (e.clientY + 18 + r.height > innerHeight ? Math.max(4, e.clientY - r.height - 10) : e.clientY + 18) + 'px'; });

// ---------- which page ----------

$('#nav').innerHTML = Object.entries(pages).filter(p => p[1].name).map(([k, p]) => `<a href="#/${k}">${esc(p.name)}</a>`).join('');
const scrolls = {};
let here = null;
function route() {
  if (here !== null) scrolls[here] = scrollY;
  const back = here !== location.hash; here = location.hash; tip.hidden = true;
  const [, name = '', id] = location.hash.split('/'), p = pages[name];
  if (!p) missing(); else if (id && p.one) p.one(decodeURIComponent(id)); else p.show();
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#/' + name));
  document.title = (page.querySelector('h1')?.textContent ?? 'Skill') + ' - Romel Wiki';
  scrollTo(0, back && !id ? scrolls[here] ?? 0 : 0);
}
addEventListener('hashchange', route);
route();
