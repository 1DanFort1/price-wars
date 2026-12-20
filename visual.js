const paths={
 logo:'<path d="M3 20h18M5 16v-4h3v4M10.5 16V8h3v8M16 16V4h3v12"/>',
 play:'<path d="m8 5 12 7-12 7z"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-15a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-3-4.6"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
 clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6m4 3 2 2"/>',
 check:'<path d="m4 12 5 5 11-11"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5V4H4v12h1"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 medal:'<circle cx="12" cy="16" r="5"/><path d="m8 12-4-9h5l4 8m3 1 4-9h-5l-3 6"/>'
}
export const icon=name=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
export const cup=`<svg class="cup" viewBox="0 0 200 170" role="img" aria-label="Кубок победителя"><defs><linearGradient id="gold"><stop stop-color="#aa580a"/><stop offset=".46" stop-color="#ffce69"/><stop offset="1" stop-color="#e49428"/></linearGradient></defs>
<path d="M46 41H26c0 34 12 53 39 55m89-55h20c0 34-12 53-39 55" stroke="#cf842d" stroke-width="8" fill="none"/>
<path d="M51 25h98v18c0 31-15 58-43 65v23h16l10 12v11H68v-11l10-12h16v-23C66 101 51 74 51 43Z" fill="url(#gold)" stroke="#ffcf73" stroke-width="2"/>
<path d="m100 48 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#844209" opacity=".8"/><path d="M73 144h54" stroke="#fff0b0" stroke-width="2"/></svg>`
export function scenarioPhoto(g){
 const index=String(g.deck[g.round-1]+1).padStart(2,'0')
 return `<img class="scenario-photo" src="scene-${index}.webp" width="720" height="480" alt="" decoding="async">`
}

