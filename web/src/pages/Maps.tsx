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
  return zones.map((z, i) => ({ i, d: (x-z.x)**2+(y-z.y)**2+3*Math.sin(x*1.7+y*.8+i) }))
    .sort((a,b) => a.d-b.d)[0].i;
});

export default function Maps() {
  const [selected, setSelected] = useState(0);
  const [filled, setFilled] = useState<number[]>([]);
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
      <div className="grid3">{zones.map((z,i) => <button key={z.name} className="chip" aria-pressed={i===selected} onClick={() => setSelected(i)} style={{border:'2px solid '+(i===selected ? z.color : 'transparent'),padding:'8px 3px'}}><span style={{color:z.color}}>● </span>{z.name}</button>)}</div>
      <div className="card"><div className="card-row"><strong>{zone.name}</strong><span className="sub">{done} / {total}</span></div>
        <div style={{height:7,background:'var(--grey-soft)',borderRadius:8,overflow:'hidden'}}><div style={{width:100*done/total+'%',height:'100%',background:zone.color,transition:'width .25s'}} /></div>
        <button className="chip accent on" disabled={done===total} onClick={() => setFilled(prev => {const n=cells.findIndex((i,n) => i===selected && !prev.includes(n));return n<0 ? prev : [...prev,n];})}>+ Отметить действие</button>
        <span className="sub">Тестовый прогресс · не сохраняется после обновления</span>
      </div>
    </main>
  );
}
