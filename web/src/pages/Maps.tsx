import { useState } from 'react';

const zones = [
  { name: 'Питание', color: '#E5A34B', x: 4, y: 4 },
  { name: 'Спорт', color: '#55A96D', x: 15, y: 4 },
  { name: 'ИИ и код', color: '#6589D8', x: 5, y: 12 },
  { name: 'Здоровье', color: '#D97991', x: 15, y: 13 },
  { name: 'Чтение', color: '#9B78C8', x: 4, y: 22 },
  { name: 'Бизнес', color: '#40A9A5', x: 15, y: 22 },
];
const cells = Array.from({ length: 520 }, (_, n) => {
  const x = n % 20, y = Math.floor(n / 20);
  // Smooth coordinate warping creates organic, stable territory borders.
  const wx = x + 2.5 * Math.sin(y * .57) + .85 * Math.sin(y * 1.13 + x * .35);
  const wy = y + 2.0 * Math.sin(x * .65 + y * .22) + .7 * Math.cos(x * 1.2);
  return zones.map((z, i) => ({ i, d: (wx-z.x)**2+(wy-z.y)**2 }))
    .sort((a,b) => a.d-b.d)[0].i;
});

// Stable radial growth with a small deterministic variation.
const growthOrder = zones.map((z, i) => {
  const members = cells.flatMap((owner, n) => owner === i ? [n] : []);
  const cx = members.reduce((s,n) => s+n%20,0)/members.length;
  const cy = members.reduce((s,n) => s+Math.floor(n/20),0)/members.length;
  const score = (n: number) => Math.hypot(n%20-cx,Math.floor(n/20)-cy) + .95*Math.sin(n*12.9898+i*78.233);
  return members.sort((a,b) => score(a)-score(b));
});
const demoCounts = [1,3,7,12,15,40];

export default function Maps() {
  const [selected, setSelected] = useState(0);
  const filled = growthOrder.flatMap((order,i) => order.slice(0,demoCounts[i]));
  const [dark, setDark] = useState(false);
  const zone = zones[selected];
  const total = cells.filter(i => i === selected).length;
  const done = filled.filter(n => cells[n] === selected).length;
  return (
    <main className="screen">
      <div className="head-row"><div className="head"><h1 className="h1">Карта</h1><span className="sub">Карта жизни · {filled.length} из 520 клеток</span></div>
        <button className="chip outline" onClick={() => setDark(v => !v)} aria-label="Переключить тему">{dark ? '☀' : '☾'}</button></div>
      <div className="card" style={{background: dark ? '#171D29' : 'var(--surface)', padding: 10}}>
        <svg viewBox="0 0 200 260" width="100%" role="group" aria-label="Интерактивная карта жизни">
          {cells.map((i,n) => <rect key={n} x={(n%20)*10+.6} y={Math.floor(n/20)*10+.6} width="8.8" height="8.8" rx="1.2" fill={zones[i].color} opacity={filled.includes(n) ? 1 : i===selected ? .48 : .22} style={{cursor:'pointer',transition:'opacity .25s'}} onClick={() => setSelected(i)} />)}
          {zones.map((z,i) => <text key={z.name} x={z.x*10+5} y={z.y*10+5} textAnchor="middle" dominantBaseline="middle" fontSize="7" fontWeight="800" fill={dark ? '#fff' : '#18212c'} stroke={dark ? '#171D29' : '#fff'} strokeWidth="2" paintOrder="stroke" style={{pointerEvents:'none'}}>{z.name}</text>)}
        </svg>
      </div>
      <div className="card"><div className="card-row"><strong>{zone.name}</strong><span className="sub">{done} / {total}</span></div>
        <div style={{height:7,background:'var(--grey-soft)',borderRadius:8,overflow:'hidden'}}><div style={{width:100*done/total+'%',height:'100%',background:zone.color,transition:'width .25s'}} /></div>
        <span className="sub">Демонстрационный прогресс · календарь пока не подключён</span>
      </div>
    </main>
  );
}
