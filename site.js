const toggle = document.querySelector('.nav-toggle');
const menu = document.querySelector('.nav-links');
if (toggle && menu) {
  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.textContent = isOpen ? '×' : '☰';
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '☰';
  }));
}

// Mark the current page in the primary navigation.
const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
document.querySelectorAll('.nav-links a[href]').forEach(link => {
  const href = link.getAttribute('href');
  if (!href || href.startsWith('http') || href.startsWith('mailto:')) return;
  if (href.toLowerCase() === currentPage) {
    link.classList.add('active');
    link.setAttribute('aria-current', 'page');
  }
});

const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
const mode = $('#mode');
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  mode.setAttribute('aria-pressed', dark);
  mode.textContent = dark ? '☀' : '◐';
}
try { theme(localStorage.theme === 'dark'); } catch {}
mode.onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  theme(dark);
  try { localStorage.theme = dark ? 'dark' : 'light'; } catch {}
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    toggle.click();
    toggle.focus();
  }
});
function scrollState() { $('#up').hidden = window.scrollY < 480; }
window.addEventListener('scroll',scrollState,{passive:true});
scrollState();

function citation(row) {
  const value = selector => row.querySelector(selector).textContent.trim().replaceAll('*','');
  return [value('.authors'), '('+row.dataset.year+').', value('h3').replace(/[.。]?$/,'.'),
          value('.venue'), row.dataset.doi].filter(Boolean).join(' ');
}
document.addEventListener('click', async event => {
  const btn = event.target.closest('.copybib,.cite,.share,#bio');
  if (!btn) return;
  const row = btn.closest('article');
  let value;
  if (btn.id === 'bio') value = all('.prose-card p').map(p=>p.textContent).join('\n\n');
  else if (btn.matches('.copybib')) value = btn.parentNode.querySelector('pre').textContent;
  else if (btn.matches('.share')) value = location.href.split(/[?#]/)[0]+'#'+row.id;
  else value = citation(row);
  try {
    await navigator.clipboard.writeText(value);
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Copied!';
    setTimeout(()=>{btn.textContent=label;btn.disabled=false;},1400);
  } catch { window.prompt('Copy the text below',value); }
});

if ($('#papers')) {
  const rows = all('#papers article');
  const fields = all('#filters input,#filters select');
  const params = new URLSearchParams(location.search);
  for (const field of fields) field.value = params.get(field.id)||'';
  const search = new Map(rows.map(r=>[r,[r.id,r.dataset.year,...Array.from(r.querySelectorAll('h3,.authors,.venue,.pub-badge'),el=>el.textContent)].join(' ').toLowerCase()]));
  function filter(sync=true) {
    const words = $('#q').value.trim().toLowerCase().split(/\s+/);
    const reversed = $('#sort').value === 'old';
    for (const mark of all('#papers mark')) {
      const parent=mark.parentNode;
      mark.replaceWith(mark.textContent);
      parent.normalize();
    }
    let shown=0;
    for (const r of rows) {
      r.hidden = !words.every(w=>search.get(r).includes(w)) ||
        ['year','type','topic','resource'].some(k=>{
          const v = $('#'+k).value;
          return v && !r.dataset[k].split(' ').includes(v);
        });
      if (r.hidden) continue;
      shown++;
      if (words[0]) {
        for (const el of r.querySelectorAll('h3,.authors,.venue,.pub-badge')) {
          const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
          const nodes=[];
          while(walker.nextNode()) nodes.push(walker.currentNode);
          for (const node of nodes) {
            let rest=node;
            while (rest.length) {
              const text=rest.data.toLowerCase();
              const hit=words.map(w=>[text.indexOf(w),w.length]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0])[0];
              if (!hit) break;
              const part=rest.splitText(hit[0]);
              rest=part.splitText(hit[1]);
              const mark=document.createElement('mark');
              part.replaceWith(mark);
              mark.append(part);
            }
          }
        }
      }
    }
    if ($('#papers').classList.contains('old') !== reversed) {
      $('#papers').classList.toggle('old',reversed);
      const sorted = rows.slice().sort((a,b)=>(reversed?1:-1)*(a.dataset.year-b.dataset.year));
      $('#papers').append(...sorted);
    }
    $('#count').textContent = shown ? shown+' of '+rows.length+' records' : 'No matches. Try another term or reset the filters.';
    $('#export').disabled = !shown;
    if (sync) {
      const url = new URL(location.href);
      url.hash = '';
      for (const field of fields) {
        if (field.value) url.searchParams.set(field.id,field.value);
        else url.searchParams.delete(field.id);
      }
      try {history.replaceState(null,'',url);} catch {}
    }
  }
  $('#filters').oninput=()=>filter();
  $('#reset').onclick=()=>{fields.forEach(f=>f.value='');filter();};
  $('#view').onclick=()=>$('#view').setAttribute('aria-pressed',$('#papers').classList.toggle('dense'));
  for (const b of all('#trend button')) b.onclick=()=>{
    $('#year').value=b.dataset.year;
    $('#trend').open=false;
    filter();
    $('#filters').scrollIntoView();
  };
  $('#export').onclick=()=>{
    const records=all('#papers article:not([hidden])').map(r=>[r.id,r.dataset.year,r.dataset.type,citation(r)]);
    const csv=[['ID','Year','Type','Citation'],...records].map(line=>line.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\r\n');
    const a=document.createElement('a');
    a.download='publications.csv';
    a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  function revealLinkedRecord() {
    const record = document.getElementById(location.hash.slice(1));
    if (!record || !record.matches('#papers article')) return;
    if (record.hidden) {
      fields.forEach(field=>field.value='');
      filter(false);
      const url = new URL(location.href);
      url.search = '';
      try { history.replaceState(null,'',url); } catch {}
    }
    record.scrollIntoView();
  }
  filter(false);
  window.addEventListener('hashchange',revealLinkedRecord);
  revealLinkedRecord();
}
if ($('#group')) {
  const courses = !!$('.course-card');
  const cards = all(courses?'.course-card':'.service-grid article');
  function matchCards() {
    const year=$('#period').value, group=$('#group').value;
    let total=0;
    cards.forEach((card,i)=>{
      const key=courses ? (card.querySelector('.course-top').textContent.includes('NYCU')?'0':'1') : String(i);
      const entries=Array.from(card.querySelectorAll('details li'));
      entries.forEach(li=>li.hidden=!!year&&!li.textContent.includes(year));
      card.hidden=!!group&&key!==group || !!year&&!entries.some(li=>!li.hidden);
      card.querySelector('details').open=!!year||!courses;
      if (!card.hidden) total++;
    });
    if(courses) all('main .section').forEach(s=>s.hidden=!s.querySelector('article:not([hidden])'));
    $('#matches').textContent=total+' matches';
  }
  $('#period').onchange=$('#group').onchange=matchCards;
  matchCards();
}
