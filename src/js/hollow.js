document.addEventListener('DOMContentLoaded', () => {
  // Header: passa da trasparente a pieno allo scroll
  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Menu mobile
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.main-nav ul');
  if (toggle && nav) {
    toggle.addEventListener('click', () => nav.classList.toggle('open'));
  }

  // Hero slider (fade automatico)
  const slides = document.querySelectorAll('.hero-slide');
  if (slides.length > 1) {
    let i = 0;
    setInterval(() => {
      slides[i].classList.remove('active');
      i = (i + 1) % slides.length;
      slides[i].classList.add('active');
    }, 6000);
  }

  // Menù stagionale dell'Ember: mostra solo la stagione in corso
  const menuSeasons = document.getElementById('menuSeasons');
  if (menuSeasons) {
    const month = new Date().getMonth(); // 0 = gennaio ... 11 = dicembre
    let season = 'inverno';
    if (month >= 2 && month <= 4) season = 'primavera';
    else if (month >= 5 && month <= 7) season = 'estate';
    else if (month >= 8 && month <= 10) season = 'autunno';

    menuSeasons.querySelectorAll('.menu-season').forEach((el) => {
      el.classList.toggle('active', el.dataset.season === season);
    });
    menuSeasons.classList.add('js-filtered');

    const labels = {
      primavera: 'In tavola ora: il menù di primavera',
      estate: 'In tavola ora: il menù d\'estate',
      autunno: 'In tavola ora: il menù d\'autunno',
      inverno: 'In tavola ora: il menù d\'inverno'
    };
    const seasonLabel = document.getElementById('seasonLabel');
    if (seasonLabel) seasonLabel.textContent = labels[season];
  }

  // Widget cielo: alba, tramonto e fase lunare reali (Salvation, WV)
  const skyWidget = document.getElementById('skyWidget');
  if (skyWidget) {
    const LAT = 39.110720;
    const LNG = -79.499545;
    const rad = Math.PI / 180;

    // Equazione del sorgere/tramontare del sole (formula astronomica standard)
    const sunUtcHours = (date, isRising) => {
      const start = Date.UTC(date.getUTCFullYear(), 0, 0);
      const dayOfYear = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86400000);
      const lngHour = LNG / 15;
      const t = dayOfYear + ((isRising ? 6 : 18) - lngHour) / 24;
      const M = 0.9856 * t - 3.289;
      let L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634;
      L = ((L % 360) + 360) % 360;
      let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
      RA = ((RA % 360) + 360) % 360;
      const Lquadrant = Math.floor(L / 90) * 90;
      const RAquadrant = Math.floor(RA / 90) * 90;
      RA = (RA + (Lquadrant - RAquadrant)) / 15;
      const sinDec = 0.39782 * Math.sin(L * rad);
      const cosDec = Math.cos(Math.asin(sinDec));
      const cosH = (Math.cos(90.833 * rad) - (sinDec * Math.sin(LAT * rad))) / (cosDec * Math.cos(LAT * rad));
      if (cosH > 1 || cosH < -1) return null; // sole sempre sopra o sotto l'orizzonte
      let H = isRising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad;
      H /= 15;
      const T = H + RA - 0.06571 * t - 6.622;
      return ((T - lngHour) % 24 + 24) % 24;
    };

    const formatUtcHours = (date, utcHours) => {
      if (utcHours === null) return 'n/d';
      const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      d.setUTCMinutes(Math.round(utcHours * 60));
      return d.toLocaleTimeString('it-IT', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
    };

    const today = new Date();
    const sunriseEl = document.getElementById('sunriseTime');
    const sunsetEl = document.getElementById('sunsetTime');
    if (sunriseEl) sunriseEl.textContent = formatUtcHours(today, sunUtcHours(today, true));
    if (sunsetEl) sunsetEl.textContent = formatUtcHours(today, sunUtcHours(today, false));

    // Fase lunare, calcolata dal ciclo sinodico rispetto a una luna nuova nota
    const synodic = 29.53058867;
    const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
    const diffDays = (today.getTime() - knownNewMoon) / 86400000;
    let phase = (diffDays % synodic) / synodic;
    if (phase < 0) phase += 1;
    const phaseSteps = [
      [0.02, 'Luna nuova'], [0.24, 'Luna crescente'], [0.26, 'Primo quarto'],
      [0.49, 'Gibbosa crescente'], [0.51, 'Luna piena'], [0.74, 'Gibbosa calante'],
      [0.76, 'Ultimo quarto'], [0.98, 'Luna calante'], [1.01, 'Luna nuova']
    ];
    let phaseName = 'Luna piena';
    for (const [limit, name] of phaseSteps) {
      if (phase <= limit) { phaseName = name; break; }
    }
    const moonEl = document.getElementById('moonPhase');
    if (moonEl) moonEl.textContent = phaseName;
  }

  // Catalogo aste dei Caveau: ruota automaticamente tra un pool più ampio di lotti
  const lotList = document.getElementById('lotList');
  if (lotList) {
    const lots = [
      { num: 'I', title: 'Provenienza non dichiarata', desc: 'Un cofanetto in ferro battuto, sigillato dal 1911. Nessuna chiave conosciuta lo apre.', bid: 'Su invito' },
      { num: 'II', title: 'Ritratto senza volto', desc: 'Olio su tela, scuola appalachiana. Il soggetto cambia, dicono, a seconda di chi lo osserva.', bid: 'Offerta minima<br>12 gettoni' },
      { num: 'III', title: 'Il registro di Cornelius Horne', desc: 'Diario personale del fondatore. Le ultime quaranta pagine risultano mancanti.', bid: 'Offerta minima<br>20 gettoni' },
      { num: 'IV', title: 'Boccale in argento anticato', desc: 'Inciso con un nome che, alla Rotonda, nessuno è più disposto a pronunciare ad alta voce.', bid: 'Su invito' },
      { num: 'V', title: 'Chiave senza serratura', desc: 'Ottone anticato. Non apre nulla che si conosca, oggi, nella tenuta.', bid: 'Su invito' },
      { num: 'VI', title: 'Bacheca entomologica', desc: 'Dodici esemplari incastonati. Nessuno corrisponde a una specie catalogata.', bid: 'Offerta minima<br>15 gettoni' },
      { num: 'VII', title: 'Specchio da toeletta', desc: 'Cornice in argento annerito. Chi vi si guarda a lungo giura di vedere un\'altra stanza.', bid: 'Su invito' },
      { num: 'VIII', title: 'Corrispondenza privata Horne', desc: 'Un pacco di lettere, il sigillo originale ancora intatto.', bid: 'Offerta minima<br>18 gettoni' },
      { num: 'IX', title: 'Violino senza corde', desc: 'Appartenuto, si dice, al primo direttore della Gallery. Suona ancora, di notte.', bid: 'Su invito' },
      { num: 'X', title: 'Mappa della tenuta, 1893', desc: 'Prima edizione. Segna un\'ala dell\'edificio che oggi non esiste più.', bid: 'Offerta minima<br>25 gettoni' },
      { num: 'XI', title: 'Anello con sigillo ignoto', desc: 'Lo stemma non compare in nessun archivio araldico consultato finora.', bid: 'Su invito' },
      { num: 'XII', title: 'Baule da viaggio, iniziali C.H.', desc: 'Serratura a combinazione. La combinazione è andata perduta col proprietario.', bid: 'Offerta minima<br>30 gettoni' }
    ];

    const renderLots = (items) => {
      lotList.innerHTML = items.map((lot) => `
        <div class="lot-item">
          <div class="lot-num">${lot.num}</div>
          <div class="lot-body">
            <h4>${lot.title}</h4>
            <p>${lot.desc}</p>
          </div>
          <div class="lot-bid">${lot.bid}</div>
        </div>
      `).join('');
    };

    // Il catalogo cambia una volta al mese, in base alla data reale (non a un timer)
    const now = new Date();
    const monthIndex = now.getFullYear() * 12 + now.getMonth();
    const groupCount = Math.ceil(lots.length / 4);
    const offset = (monthIndex % groupCount) * 4;
    renderLots(lots.slice(offset, offset + 4));
  }

  // Portale Onyx: gettone di riconoscimento
  const onyxForm = document.getElementById('onyxForm');
  if (onyxForm) {
    const input = document.getElementById('onyxCode');
    const msg = document.getElementById('onyxMsg');
    const gate = document.getElementById('onyxGate');
    const reveal = document.getElementById('onyxReveal');
    const ONYX_KEY = 'onyxUnlockedUntil';
    const DAY_MS = 24 * 60 * 60 * 1000;

    const unlock = () => {
      gate.style.display = 'none';
      reveal.classList.add('show');
    };

    // Se il gettone è stato riconosciuto nelle ultime 24 ore, salta il cancello
    const unlockedUntil = parseInt(localStorage.getItem(ONYX_KEY) || '0', 10);
    if (unlockedUntil > Date.now()) {
      unlock();
    }

    onyxForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = (input.value || '').trim().toUpperCase();
      if (code === 'ECLISSI') {
        msg.textContent = 'Gettone riconosciuto.';
        msg.classList.add('ok');
        localStorage.setItem(ONYX_KEY, String(Date.now() + DAY_MS));
        setTimeout(() => {
          unlock();
          window.scrollTo(0, 0);
        }, 700);
      } else {
        msg.classList.remove('ok');
        msg.textContent = 'Gettone non riconosciuto.';
        onyxForm.style.animation = 'none';
        requestAnimationFrame(() => { onyxForm.style.animation = 'shake .4s ease'; });
      }
    });
  }
});
