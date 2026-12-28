// Catálogo fijo: categorías, marcas, modelos, provincias e ilustraciones.
window.CATS={
  camion:{n:'Camiones',s:'Camión',t:'Carrocería',bodies:['Caja cerrada','Tauliner','Volquete','Frigorífico','Cisterna','Grúa','Hormigonera','Plataforma','Portavehículos','Chasis cabina']},
  tractora:{n:'Cabezas tractoras',s:'Tractora',t:'Tracción',bodies:['4x2','6x2','6x4']},
  remolque:{n:'Remolques y semirremolques',s:'Semirremolque',t:'Tipo de estructura',bodies:['Tauliner','Volquete / bañera','Silo','Cisterna','Chasis portacontenedores','Frigorífico','Plataforma','Góndola / portamáquinas','Piso móvil','Caja cerrada','Portavehículos','Hormigonera','Jaula ganadera']},
  furgoneta:{n:'Furgonetas',s:'Furgoneta',t:'Carrocería',bodies:['Furgón','Combi / mixta','Isotermo / frigorífico','Caja abierta','Chasis cabina']},
  camper:{n:'Autocaravanas y campers',s:'Autocaravana / camper',t:'Tipo',bodies:['Furgoneta camper','Camperizada (homologada)','Perfilada','Capuchina','Integral']}
};
const HEAVY={'Volvo':['FH','FH16','FM','FMX','FL','FE'],'Scania':['R','S','G','P','L'],'Mercedes-Benz':['Actros','Arocs','Atego','Antos','eActros'],'MAN':['TGX','TGS','TGM','TGL'],'DAF':['XF','XG','XG+','CF','LF'],'Iveco':['S-Way','X-Way','T-Way','Eurocargo'],'Renault Trucks':['T','T High','C','K','D']};
window.BRANDS={
  camion:HEAVY,
  tractora:{'Volvo':HEAVY.Volvo.slice(0,4),'Scania':['R','S','G'],'Mercedes-Benz':['Actros','Arocs'],'MAN':['TGX','TGS'],'DAF':['XF','XG','XG+','CF'],'Iveco':['S-Way','X-Way'],'Renault Trucks':['T','T High','C']},
  remolque:{'Schmitz Cargobull':['S.CS','S.KO Cool','S.KI','S.CF'],'Krone':['Profi Liner','Cool Liner','Box Liner','Dry Liner'],'Lecitrailer':['Lona','Frigorífico','Portacontenedores','Plataforma'],'Leciñena':['Lona','Frigorífico','Portabobinas'],'Kögel':['Cargo','Port','Cool'],'Feldbinder':['EUT','KIP'],'Spitzer':['Silo SF'],'Montenegro':['Basculante','Portacontenedores','Lona'],'Guillén':['Bañera acero','Bañera aluminio'],'Tisvol':['Bañera'],'Indox':['Cisterna alimentaria','Cisterna química'],'Kässbohrer':['K.SLA','K.SCS'],'Fliegl':['Piso móvil','Basculante'],'Doll':['Góndola'],'Lohr':['Portavehículos'],'Schwarzmüller':['Basculante','Plataforma'],'Baryval':['Semirremolque hormigonera','Cisterna'],'CIFA':['Semirremolque hormigonera'],'Zoomlion':['Semirremolque hormigonera'],'Stas':['Basculante','Piso móvil'],'Pezzaioli':['Jaula ganadera vacuno','Jaula ganadera porcino','Jaula ganadera ovino','Jaula ganadera mixta'],'Menci':['Basculante','Cisterna','Piso móvil'],'OMEPS':['Góndola','Portamáquinas','Plataforma']},
  furgoneta:{'Mercedes-Benz':['Sprinter','Vito','Citan'],'Ford':['Transit','Transit Custom','Transit Connect'],'Renault':['Master','Trafic','Kangoo'],'Iveco':['Daily'],'Fiat':['Ducato','Doblò'],'Citroën':['Jumper','Jumpy','Berlingo'],'Peugeot':['Boxer','Expert','Partner'],'Volkswagen':['Crafter','Transporter','Caddy'],'Opel':['Movano','Vivaro']},
  camper:{'Volkswagen':['California','Grand California','Crafter','Transporter','Caddy'],'Mercedes-Benz':['Marco Polo','Sprinter','Vito'],'Fiat':['Ducato'],'Citroën':['Jumper','Jumpy'],'Peugeot':['Boxer','Expert'],'Ford':['Transit','Transit Custom','Nugget'],'Renault':['Master','Trafic'],'Iveco':['Daily'],'Hymer':['B-Klasse','Exsis','Free'],'Adria':['Coral','Matrix','Twin','Sonic'],'Bürstner':['Lyseo','Elegance','Campeo'],'Benimar':['Tessoro','Mileo','Primero'],'Rapido':['Serie M','Serie C','Van'],'Pilote':['Galaxy','Pacific','Foxy Van'],'Dethleffs':['Trend','Pulse','Globebus'],'Knaus':['Van TI','Sky TI','BoxStar'],'Challenger':['Graphite','Vany'],'Weinsberg':['CaraBus','CaraCompact'],'Carthago':['C-Tourer','Chic']}
};
window.PROV=['A Coruña','Álava','Albacete','Alicante','Almería','Asturias','Ávila','Badajoz','Barcelona','Bizkaia','Burgos','Cáceres','Cádiz','Cantabria','Castellón','Ceuta','Ciudad Real','Córdoba','Cuenca','Gipuzkoa','Girona','Granada','Guadalajara','Huelva','Huesca','Illes Balears','Jaén','La Rioja','Las Palmas','León','Lleida','Lugo','Madrid','Málaga','Melilla','Murcia','Navarra','Ourense','Palencia','Pontevedra','Salamanca','Santa Cruz de Tenerife','Segovia','Sevilla','Soria','Tarragona','Teruel','Toledo','Valencia','Valladolid','Zamora','Zaragoza'];
const COL=['#f4f4f2','#1450d2','#0e1b33','#6c7a86','#e8b21a','#c8321b','#2b2d30'];
/* ---------- Ilustraciones ---------- */
function body(b,x0,x1,col){
  const t=34,bt=96,w=x1-x0;let s='';
  if(/Tauliner/.test(b)){s+=`<rect x="${x0}" y="${t}" width="${w}" height="${bt-t}" rx="3" fill="#ecebe7"/><rect x="${x0}" y="${t}" width="${w}" height="7" fill="${col}"/>`;for(let x=x0+28;x<x1-8;x+=28)s+=`<line x1="${x}" y1="${t+10}" x2="${x}" y2="${bt-2}" stroke="#c9ccce" stroke-width="2"/>`}
  else if(/Frigor|Isot/.test(b)){s+=`<rect x="${x0}" y="${t}" width="${w}" height="${bt-t}" rx="4" fill="#fbfbfb" stroke="#d5d8db"/><rect x="${x1-26}" y="${t+8}" width="18" height="30" rx="3" fill="#2b2d30"/><rect x="${x0+10}" y="${bt-18}" width="${w-46}" height="6" fill="${col}"/>`}
  else if(/Caja cerrada|Furgón/.test(b)){s+=`<rect x="${x0}" y="${t}" width="${w}" height="${bt-t}" rx="3" fill="#f4f4f4" stroke="#d5d8db"/><rect x="${x0}" y="${bt-12}" width="${w}" height="12" fill="${col}"/>`}
  else if(/Piso/.test(b)){s+=`<rect x="${x0}" y="${t-6}" width="${w}" height="${bt-t+6}" rx="6" fill="${col}"/><rect x="${x0}" y="${t-6}" width="${w}" height="8" rx="4" fill="#2b2d30"/>`}
  else if(/Volquete/.test(b)){s+=`<polygon points="${x0},${t+10} ${x1},${t+10} ${x1-10},${bt} ${x0+16},${bt}" fill="${col}" stroke="rgba(0,0,0,.25)"/><line x1="${x0+6}" y1="${t+24}" x2="${x1-4}" y2="${t+24}" stroke="rgba(0,0,0,.2)" stroke-width="3"/>`}
  else if(/Silo/.test(b)){s+=`<rect x="${x0}" y="${t+2}" width="${w}" height="46" rx="23" fill="#d7dbdf" stroke="#b9bfc4"/>`;for(let i=0;i<3;i++){const cx=x0+w*(i+.5)/3;s+=`<polygon points="${cx-20},${t+44} ${cx+20},${t+44} ${cx},${bt+2}" fill="#b9bfc4"/>`}}
  else if(/Cisterna/.test(b)){s+=`<rect x="${x0}" y="${t+6}" width="${w}" height="${bt-t-6}" rx="28" fill="#cfd4d8" stroke="#aeb5bb"/><rect x="${x0+20}" y="${t+1}" width="${w-40}" height="6" fill="#9aa0a6"/>`}
  else if(/Chasis porta/.test(b)){s+=`<rect x="${x0}" y="${bt-10}" width="${w}" height="8" fill="#2b2d30"/>`;for(let x=x0+6;x<x1;x+=w/3)s+=`<rect x="${x}" y="${bt-16}" width="6" height="6" fill="${col}"/>`}
  else if(/Plataforma/.test(b)){s+=`<rect x="${x0}" y="${bt-12}" width="${w}" height="10" fill="${col}"/>`;for(let x=x0+10;x<x1;x+=36)s+=`<rect x="${x}" y="${bt-34}" width="4" height="22" fill="#6c7a86"/>`}
  else if(/Góndola/.test(b)){s+=`<polygon points="${x1},${bt-22} ${x1-40},${bt-22} ${x1-56},${bt+4} ${x0+30},${bt+4} ${x0+20},${bt-14} ${x0},${bt-14} ${x0},${bt-6} ${x1},${bt-6}" fill="${col}"/>`}
  else if(/Portaveh/.test(b)){s+=`<rect x="${x0}" y="${bt-8}" width="${w}" height="6" fill="#2b2d30"/><line x1="${x0}" y1="${t+20}" x2="${x1}" y2="${t+8}" stroke="#2b2d30" stroke-width="5"/><rect x="${x0+20}" y="${t+2}" width="44" height="16" rx="7" fill="${col}"/><rect x="${x0+20}" y="${bt-24}" width="46" height="16" rx="7" fill="#1f4e8c"/><rect x="${x0+80}" y="${bt-24}" width="46" height="16" rx="7" fill="#e8b21a"/>`}
  else if(/Grúa/.test(b)){s+=`<rect x="${x0}" y="${bt-14}" width="${w}" height="12" fill="${col}"/><rect x="${x1-14}" y="${t}" width="12" height="${bt-t-14}" fill="#e8b21a"/><line x1="${x1-8}" y1="${t+4}" x2="${x0+20}" y2="${t+16}" stroke="#e8b21a" stroke-width="9" stroke-linecap="round"/>`}
  else if(/Hormig/.test(b)){s+=`<ellipse cx="${x0+w/2}" cy="${t+30}" rx="${w/2-6}" ry="30" fill="${col}" transform="rotate(-10 ${x0+w/2} ${t+30})"/><line x1="${x0+14}" y1="${t+40}" x2="${x1-14}" y2="${t+20}" stroke="rgba(255,255,255,.6)" stroke-width="4"/>`}
  else if(/Caja abierta/.test(b)){s+=`<rect x="${x0}" y="${bt-26}" width="${w}" height="24" fill="#aeb5bb" stroke="#8a9198"/>`}
  return s;
}
window.art=function(a){
  const W=(x,r=14)=>`<circle cx="${x}" cy="112" r="${r}" fill="#1b1c1e"/><circle cx="${x}" cy="112" r="${r*.42}" fill="#9aa0a6"/>`;
  const cab=(x,col)=>`<path d="M${x} 104 V52 Q${x} 34 ${x+16} 32 L${x+44} 30 Q${x+56} 30 ${x+60} 44 L${x+64} 70 V104 Z" fill="${col}" stroke="rgba(0,0,0,.18)"/><path d="M${x+30} 40 L${x+48} 39 Q${x+54} 39 ${x+56} 46 L${x+59} 66 H${x+30} Z" fill="#8fb4c9"/><rect x="${x+60}" y="86" width="5" height="9" fill="#ffc21a"/>`;
  let s=`<svg viewBox="0 0 320 140" aria-hidden="true"><rect x="0" y="122" width="320" height="18" fill="var(--road)"/>`;
  if(a.c==='furgoneta'){
    if(/Caja abierta|Chasis/.test(a.b)){s+=`<rect x="30" y="98" width="250" height="6" fill="#2b2d30"/>`+body(a.b,30,206,a.col)+cab(212,a.col)+W(80)+W(250)}
    else{s+=`<path d="M40 106 V54 Q42 36 60 34 H226 Q242 34 250 50 L274 84 Q280 90 280 100 V106 Z" fill="${/Isot/.test(a.b)?'#fbfbfb':a.col}" stroke="rgba(0,0,0,.18)"/><path d="M232 44 Q240 44 246 54 L262 80 H232 Z" fill="#8fb4c9"/>${/Combi/.test(a.b)?'<rect x="120" y="46" width="40" height="26" rx="3" fill="#8fb4c9"/><rect x="170" y="46" width="44" height="26" rx="3" fill="#8fb4c9"/>':''}${/Isot/.test(a.b)?'<rect x="80" y="26" width="60" height="10" rx="3" fill="#2b2d30"/>':''}`+W(86)+W(242)}
  }else if(a.c==='camper'){
    if(/Furgoneta|Camperizada/.test(a.b)){s+=`<path d="M40 106 V54 Q42 36 60 34 H226 Q242 34 250 50 L274 84 Q280 90 280 100 V106 Z" fill="${a.col}" stroke="rgba(0,0,0,.18)"/><path d="M232 44 Q240 44 246 54 L262 80 H232 Z" fill="#8fb4c9"/><rect x="96" y="48" width="56" height="22" rx="6" fill="#8fb4c9"/><path d="M70 34 L86 18 H200 L212 34 Z" fill="#ecebe7" stroke="rgba(0,0,0,.15)"/><rect x="40" y="76" width="200" height="5" fill="rgba(255,255,255,.55)"/>`+W(86)+W(242)}
    else{const al=/Capuchina/.test(a.b),inte=/Integral/.test(a.b);s+=`<path d="M22 106 V36 Q22 26 32 26 H${inte?262:224} Q${inte?276:226} 26 ${inte?284:230} 40 L${inte?296:236} 84 V106 Z" fill="#f6f6f4" stroke="#c9ccce"/>${inte?'<path d="M266 34 Q278 36 284 50 L292 80 H262 Z" fill="#8fb4c9"/>':`<path d="M226 52 Q240 50 252 60 L276 86 Q282 92 282 100 V106 H226 Z" fill="${a.col}" stroke="rgba(0,0,0,.18)"/><path d="M238 58 Q248 58 254 66 L268 84 H238 Z" fill="#8fb4c9"/>`}${al?'<path d="M180 26 H248 Q262 26 262 40 V50 H226 V26 Z" fill="#f6f6f4" stroke="#c9ccce"/>':''}<rect x="22" y="80" width="${inte?274:206}" height="7" fill="${a.col}"/><rect x="58" y="44" width="46" height="24" rx="4" fill="#8fb4c9"/><rect x="128" y="40" width="24" height="40" rx="3" fill="#dcdfe3" stroke="#b9bfc4"/><rect x="168" y="44" width="40" height="22" rx="4" fill="#8fb4c9"/>`+W(70)+W(250)}
  }else if(a.c==='tractora'){
    s+=`<rect x="40" y="98" width="250" height="8" fill="#2b2d30"/><rect x="70" y="92" width="60" height="6" rx="2" fill="#6c7a86"/>`+cab(214,a.col)+W(84)+(a.b!=='4x2'?W(122):'')+W(262);
  }else if(a.c==='camion'){
    s+=`<rect x="20" y="98" width="276" height="8" fill="#2b2d30"/>`+body(a.b,22,222,a.col)+cab(228,a.col)+W(70)+W(106)+W(266);
  }else{
    s+=`<rect x="14" y="98" width="290" height="7" fill="#2b2d30"/><rect x="236" y="104" width="5" height="16" fill="#2b2d30"/><rect x="230" y="118" width="16" height="4" fill="#2b2d30"/>`+body(a.b,14,304,a.col)+W(52)+W(86)+W(120);
  }
  return s+'</svg>';
}

