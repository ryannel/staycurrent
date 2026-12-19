// The shared vocabulary is taken from the approved caching animations.
// Choreography is illustrative; a dot is a request/record, never a benchmark.
export { clamp, phase, ease, paper, ball, moving, pulse, result } from '../application-caching/bounce/scene.mjs';
import { clamp, moving, ball } from '../application-caching/bounce/scene.mjs';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const text = (x,y,value,size=22,colour='--color-text',anchor='middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="var(${colour})" style="font:400 ${size}px var(--font-sans);paint-order:stroke;stroke:var(--color-surface);stroke-width:4px;stroke-linejoin:round">${esc(value)}</text>`;
export const line = (d,colour='--color-text-secondary',extra='') => `<path d="${d}" fill="none" stroke="var(${colour})" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const midpoint = (a,b,bend=0) => [(a[0]+b[0])/2,(a[1]+b[1])/2+bend];
export const path = (a,b,bend=0,colour='--color-text-secondary',extra='') => line(`M${a}Q${midpoint(a,b,bend)} ${b}`,colour,extra);
export const travel = (t,start,end,a,b,colour='--coral',label='',bend=0) => moving(t,start,end,a,midpoint(a,b,bend),b,colour,false,label);
export const svg = (body,small,height=420) => `<svg class="motion-${small?'portrait':'landscape'}" viewBox="0 0 ${small?440:760} ${height}" aria-hidden="true">${body}</svg>`;
export const note = (x,y,lines,small=false) => lines.map((s,i)=>text(x,y+i*28,s,small?21:23)).join('');
export const divider = (y,small) => line(`M24 ${y}H${small?416:736}`,'--color-rule-strong');
export function app(x,y,label='App') {
  return `<rect x="${x-27}" y="${y-22}" width="54" height="44" rx="7" fill="var(--color-surface)" stroke="var(--color-text-secondary)" stroke-width="1.6"/>`+line(`M${x-27} ${y-9}H${x+27}`)+`<circle cx="${x-17}" cy="${y-15}" r="2" fill="var(--color-text-secondary)"/><circle cx="${x-9}" cy="${y-15}" r="2" fill="var(--color-text-secondary)"/>`+text(x,y+54,label,21);
}
export function server(x,y,label='Server',colour='--color-text-secondary') {
  let s=`<circle cx="${x}" cy="${y}" r="30" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.7"/>`;
  for(let i=0;i<2;i++)s+=`<rect x="${x-15}" y="${y-14+i*17}" width="30" height="12" rx="3" fill="none" stroke="var(${colour})"/><circle cx="${x+9}" cy="${y-8+i*17}" r="1.5" fill="var(${colour})"/>`;
  return s+text(x,y+58,label,21);
}
export function database(x,y,label='Database',value='',colour='--color-text-secondary') {
  return `<path d="M${x-33} ${y-23}V${y+23}C${x-33} ${y+40} ${x+33} ${y+40} ${x+33} ${y+23}V${y-23}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.6"/><ellipse cx="${x}" cy="${y-23}" rx="33" ry="11" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.6"/>`+text(x,y+12,value,22)+text(x,y+65,label,21);
}
export function ring(x,y,label='',value='',colour='--teal',radius=37) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`+text(x,y+8,value,22)+text(x,y+radius+30,label,21);
}
export function token(x,y,label='',colour='--blue',r=13) {
  return ball(x,y,colour,false,0,1)+ (label?text(x,y-r-13,label,19):'');
}
export function makeScene(title,duration,draw,alt,caption='',extra={}) {
  return {title,duration,alt,caption,replayResetsVariant:false,visibilityThreshold:.35,render:(t,v)=>draw(clamp(t),false,v)+draw(clamp(t),true,v),...extra};
}

// Parts for figures about models (first used by the AI models collection).
// A chip carries a value the reader should read, such as a token or a probability.
export const chipWidth = (value,size=19) => Math.max(30, String(value).length*size*.56+20);
export function chip(x,y,value,colour='--color-text-secondary',{filled=false,size=19,opacity=1}={}) {
  const w=chipWidth(value,size),h=size+14;
  return `<g opacity="${opacity}"><rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${h/2}" fill="${filled?`var(${colour})`:'var(--color-surface)'}" fill-opacity="${filled?.18:1}" stroke="var(${colour})" stroke-width="1.6"/>`+`<text x="${x}" y="${y+size*.36}" text-anchor="middle" fill="var(--color-text)" style="font:${filled?600:400} ${size}px var(--font-sans)">${esc(value)}</text></g>`;
}
// A model: a learned function, drawn as a box of weights.
export function model(x,y,label='Model',sub='',w=150,h=86,colour='--color-text-secondary') {
  let s=`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="12" fill="var(--color-surface)" stroke="var(${colour})" stroke-width="1.8"/>`;
  for(let r=0;r<3;r++)for(let c=0;c<6;c++)s+=`<circle cx="${x-w/2+25+c*(w-50)/5}" cy="${y-h/2+22+r*(h-44)/2}" r="3" fill="var(${colour})" opacity="${.35+.2*((r*7+c*3)%4)/3}"/>`;
  return s+text(x,y+h/2+30,label,21)+(sub?text(x,y+h/2+56,sub,18,'--color-text-secondary'):'');
}
// A horizontal probability bar: the label on the left, the share drawn and printed.
export function bar(x,y,width,share,label,value,colour='--color-text-secondary',grow=1) {
  const w=Math.max(2,width*share*grow);
  return text(x-12,y+7,label,19,'--color-text','end')+`<rect x="${x}" y="${y-9}" width="${width}" height="18" rx="3" fill="var(--color-surface-alt)"/>`+`<rect x="${x}" y="${y-9}" width="${w}" height="18" rx="3" fill="var(${colour})"/>`+(grow>.98?text(x+w+10,y+7,value,18,'--color-text','start'):'');
}
// An open arrowhead at a point, pointing along a direction (dx, dy).
export function arrowHead([x,y],[dx,dy],colour='--color-rule-strong',size=8) {
  const l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,px=-uy,py=ux;
  const a=[x-ux*size+px*size*.7,y-uy*size+py*size*.7],b=[x-ux*size-px*size*.7,y-uy*size-py*size*.7];
  return `<path d="M${a[0]} ${a[1]}L${x} ${y}L${b[0]} ${b[1]}" fill="none" stroke="var(${colour})" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}
