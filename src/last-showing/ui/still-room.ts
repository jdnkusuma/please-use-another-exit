// A photographic foyer and DOM work surfaces for browsers without working WebGL.
// All actions go through the same room controller and use the same nightly evidence.
import { drawerShowtime, isOnLoan, showtimes } from '../config/daily';
import { drawerReelAvailable, ticketLight, ticketLocation, type ControllerState } from '../core/room-controller';
import { blurAmount, focusError } from '../core/projector-math';
import type { DrawerId, SymbolId } from '../types';

const glyph: Record<SymbolId,string> = {moon:'☾', star:'★', bell:'🔔︎'};
function symbol(id: SymbolId): string { return glyph[id]; }

export function createStillRoom(root: HTMLElement) {
  const stage = document.createElement('section');
  stage.id = 'showing-still';
  root.prepend(stage);
  let key = '';
  const queue: string[] = [];
  stage.addEventListener('click', event => {
    const id = (event.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.action;
    if (id) queue.push(id);
  });

  function button(id:string, name:string, text:string, cls='') {
    const b=document.createElement('button');
    b.type='button'; b.dataset.action=id; b.setAttribute('aria-label',name);
    b.textContent=text; b.className=cls; return b;
  }
  function render(s:ControllerState) {
    const cfg=s.nightConfig, light=ticketLight(s), loc=ticketLocation(s);
    const escaped=s.latchReleased && s.door.angle>=1.45;
    const signature=[s.station,loc,s.carry.carried?.kind,s.ticketLightSeen,s.openDrawer,s.reelSeated,s.switchOn,s.motor.phase,s.latchReleased,escaped].join('|');
    if(signature !== key) {
      key=signature;
      const focused=(document.activeElement as HTMLElement)?.dataset.action;
      const surface=document.createElement('div');
      surface.className='still-surface';
      stage.dataset.station=s.station;
      stage.dataset.escaped=String(escaped);
      if(s.station==='door') {
        const shelf=cfg.rowLegend[0]+'-'+cfg.columnLegend[0];
        const cabinet=button('drawer-'+shelf,'Film archive','FILM ARCHIVE','still-cabinet');
        surface.append(button('pushBar','Street door','',s.latchReleased?'still-exit unlocked':'still-exit'),
          cabinet,button('projectorBody','Projector','','still-projector'),button('lightCounter','Light table','','still-counter'));
        if(loc==='floor') surface.append(button('ticket','Pick up ticket','ADMIT ONE','still-ticket'));
      } else if(s.station==='counter') {
        const table=button('lightCounter','Archive light table','', 'still-glass');
        const title=document.createElement('small'); title.textContent='ORPHEUM  ·  FILM ARCHIVE';
        const readout=document.createElement('strong');
        if(light) readout.textContent=cfg.lastShow===undefined ? [light.row,light.column].sort().map(symbol).join('   ') : symbol(light.row)+'   LAST SHOW';
        table.append(title,readout);
        surface.append(table);
        if(loc==='counter') surface.append(button('ticket','Lift punched ticket','ADMIT ONE','still-paper'));
      } else if(s.station==='cabinet') {
        if(cfg.lastShow!==undefined) {
          const header=document.createElement('div'); header.className='still-program';
          header.textContent='LAST SHOW   '+showtimes[cfg.lastShow]; surface.append(header);
        }
        const grid=document.createElement('div');grid.className='still-drawers';
        const rows=[...cfg.rowLegend.slice(1),cfg.rowLegend[0]];
        for(const row of rows) for(const column of [...cfg.columnLegend].reverse()) {
          const id:DrawerId=`${row}-${column}`;
          const loan=isOnLoan(cfg,id),time=cfg.lastShow===undefined?'':drawerShowtime(cfg,id);
          const drawer=button('drawer-'+id,[row,column,time,loan?'on loan':''].join(' '),'','still-drawer');
          const label=document.createElement('b');label.textContent=symbol(row)+' '+symbol(column);
          const stamp=document.createElement('small');stamp.textContent=[time,loan?'ON LOAN':''].filter(Boolean).join(' · ');
          drawer.append(label,stamp);
          drawer.setAttribute('aria-expanded',String(s.openDrawer===id));
          if(s.openDrawer===id && drawerReelAvailable(s)) grid.append(button('reel','Take film reel','◉','still-reel'));
          else grid.append(drawer);
        }
        surface.append(grid);
      } else {
        const screen=document.createElement('div');screen.className='still-screen';
        screen.innerHTML='<i class="registration"></i><i class="projection"></i>';
        const controls=document.createElement('div');controls.className='still-machine';
        const dial=(name:string,left:string,right:string) => {
          const group=document.createElement('div');
          const label=document.createElement('small');label.textContent=name;
          group.append(label,button(left,name+' left','‹'),button(right,name+' right','›'));return group;
        };
        controls.append(button('spindle','Projector spindle',s.reelSeated?'◉':'⊙','still-spindle'),
          button('projectorSwitch','Motor switch',s.switchOn?'I':'O','still-switch'),dial('TRACK','trackLeft','trackRight'),dial('FOCUS','collarLeft','collarRight'));
        surface.append(screen,controls);
      }
      stage.replaceChildren(surface);
      if(focused) stage.querySelector<HTMLButtonElement>(`[data-action="${focused}"]`)?.focus({preventScroll:true});
    }
    if(s.station==='projector') {
      const pct=(value:number)=>15+70*(value-cfg.track.min)/(cfg.track.max-cfg.track.min)+'%';
      stage.style.setProperty('--target-x',pct(cfg.track.alignedAt));
      stage.style.setProperty('--beam-x',pct(s.carriagePos));
      stage.style.setProperty('--blur',blurAmount(focusError(s.collarAngleDeg,cfg.focus.sharpAngleDeg))*8+'px');
      stage.style.setProperty('--beam',String(s.motor.speed));
    }
  }
  return {render,flush(tap:(id:string)=>void){for(const id of queue.splice(0)) tap(id);}};
}
