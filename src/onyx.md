<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Grand Northern Hollow</title>
<meta name="robots" content="noindex, nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<link rel="stylesheet" href="/css/hollow.css">
</head>
<body>
<div class="onyx-gate" id="onyxGate">
  <div>
    <div class="coin"><i class="fa-solid fa-circle-half-stroke"></i></div>
    <h1>Onyx</h1>
    <p>L'accesso è consentito solo a chi possiede un gettone di riconoscimento.</p>
    <form class="onyx-form" id="onyxForm" autocomplete="off">
      <input type="text" id="onyxCode" placeholder="Codice" maxlength="20">
      <button class="btn-outline" type="submit"><i class="fa-solid fa-key"></i></button>
    </form>
    <div class="onyx-msg" id="onyxMsg"></div>
  </div>
</div>
<div class="onyx-reveal" id="onyxReveal">
  <section class="page-hero" style="height:56vh;">
    <div class="page-hero-img" style="background-image:url('/img/onyx-hero.jpg')"></div>
    <div class="page-hero-veil"></div>
    <div class="page-hero-inner">
      <div class="eyebrow">Zona franca</div>
      <h1>Onyx Lounge</h1>
    </div>
  </section>
  <section class="section">
    <div class="wrap-narrow">
      <p class="lead">Nelle fondamenta più profonde della tenuta, dove nessun segnale penetra e il pallore non ha bisogno di spiegazioni, il patto è semplice: nessuna aggressione entro queste mura. Predatori e pari siedono agli stessi tavoli. Rompere la tregua costa l'esilio.</p>
    </div>
  </section>
  <section class="section alt">
    <div class="wrap">
      <div class="feature-row">
        <div class="feature-media"><img src="/img/onyx-feature.jpg" alt="Onyx Lounge"></div>
        <div class="feature-text">
          <div class="eyebrow">-10 metri</div>
          <h3>Il Bancone</h3>
          <p>Un'isola circolare in marmo nero Portoro, sotto un cielo notturno privo di stelle. Non si ordina a voce alta: un listino rilegato in pelle nera distingue tra ematofagi, energifaghi e carnivori. Chiedete al maître, saprà cosa significa davvero "tartare di cervo rosso".</p>
          <a class="btn-outline" href="#onyx-menu">Il listino <i class="fa-solid fa-arrow-right"></i></a>
        </div>
      </div>
    </div>
  </section>
  <div class="photo-wall wrap" style="margin: 20px auto 70px;">
    <figure><img src="/img/gallery-onyx-2.jpg"></figure>
    <figure><img src="/img/gallery-onyx-3.jpg"></figure>
    <figure><img src="/img/gallery-onyx-4.jpg"></figure>
  </div>
  <section class="section tight" id="onyx-menu">
    <div class="wrap">
      <div class="section-head">
        <div class="eyebrow">Il listino</div>
        <h2>Ematofagi, energifaghi, carnivori</h2>
        <p>Ogni voce del listino nasconde più di quanto dichiari. Chi conosce l'Onyx sa leggere tra le righe; agli altri resta comunque un ottimo bicchiere.</p>
      </div>
      <div class="menu-wrap">
        <div class="menu-grid">
          <div>
            <div class="menu-cat">
              <div class="menu-cat-title">Per ematofagi</div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Tartare di cervo rosso</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Sangue di cervo appena abbattuto, non filtrato, servito fresco in coppa refrigerata.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Consommé scuro</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Sangue umano, aromatizzato con chiodi di garofano, cannella e scorza d'arancia, servito caldo in tazza di porcellana nera.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Riserva privata</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Sangue umano di donatori abituali dell'hotel, imbottigliato e numerato, con gruppo sanguigno, provenienza e annata indicati in etichetta.</p>
              </div>
            </div>
            <div class="menu-cat">
              <div class="menu-cat-title">Per energifaghi</div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Tavolo silenzioso</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Un'ora di compagnia in un separé privato, con un ospite consenziente di cui si assorbe gradualmente l'energia vitale per contatto.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">L'Angolo Cieco</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Un'ampolla di cristallo contenente energia vitale, estratta da un donatore consenziente e conservata per un massimo di tre giorni.</p>
              </div>
            </div>
          </div>
          <div>
            <div class="menu-cat">
              <div class="menu-cat-title">Per carnivori</div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Tartare di Wagyu locale</span><span class="menu-item-price">$32</span></div>
                <p class="menu-item-desc">Carne di manzo Wagyu locale, cruda, battuta al coltello con tuorlo d'uovo e capperi.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Ostriche del giorno</span><span class="menu-item-price">Prezzo di mercato</span></div>
                <p class="menu-item-desc">Ostriche crude della costa atlantica, servite ancora vive, su letto di ghiaccio nero con mignonette al rafano.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Il Taglio Riservato</span><span class="menu-item-price">Su richiesta</span></div>
                <p class="menu-item-desc">Carne umana, servita cruda in tartare con capperi, scalogno e tuorlo d'uovo affumicato.</p>
              </div>
            </div>
            <div class="menu-cat">
              <div class="menu-cat-title">Il bancone</div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Absinthe della casa</span><span class="menu-item-price">$24</span></div>
                <p class="menu-item-desc">Absinthe distillato in proprio, servito con il rituale della zolletta di zucchero e acqua ghiacciata.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Nero d'Onyx</span><span class="menu-item-price">$22</span></div>
                <p class="menu-item-desc">Gin, vermouth nero, un velo di assenzio e una scorza d'arancia bruciata al momento.</p>
              </div>
              <div class="menu-item">
                <div class="menu-item-row"><span class="menu-item-name">Eclissi</span><span class="menu-item-price">$26</span></div>
                <p class="menu-item-desc">Mezcal affumicato, liquore ai frutti di bosco e un velo di assenzio, servito con ghiaccio nero e polvere di carbone vegetale.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <section class="section alt">
    <div class="wrap-narrow" style="text-align:center;">
      <div class="eyebrow">Le Antiche Fondamenta</div>
      <h3 style="margin-bottom:.6em;">Le Aste dei Caveau</h3>
      <p class="body-text">Le aste si tengono nella Rotonda, a cadenza irregolare, solo su invito. Le offerte si fanno esclusivamente con gettoni coniati per l'occasione, mai in denaro corrente. Chi vince un lotto ha ventiquattr'ore per ritirarlo: passato quel termine, il lotto torna in catalogo. Per essere considerati, presentatevi al bancone dell'Onyx con il vostro gettone e chiedete della Rotonda.</p>
      <div class="lot-list" id="lotList">
        <div class="lot-item">
          <div class="lot-num">I</div>
          <div class="lot-body">
            <h4>Provenienza non dichiarata</h4>
            <p>Un cofanetto in ferro battuto, sigillato dal 1911. Nessuna chiave conosciuta lo apre.</p>
          </div>
          <div class="lot-bid">Su invito</div>
        </div>
        <div class="lot-item">
          <div class="lot-num">II</div>
          <div class="lot-body">
            <h4>Ritratto senza volto</h4>
            <p>Olio su tela, scuola appalachiana. Il soggetto cambia, dicono, a seconda di chi lo osserva.</p>
          </div>
          <div class="lot-bid">Offerta minima<br>12 gettoni</div>
        </div>
        <div class="lot-item">
          <div class="lot-num">III</div>
          <div class="lot-body">
            <h4>Il registro di Cornelius Horne</h4>
            <p>Diario personale del fondatore. Le ultime quaranta pagine risultano mancanti.</p>
          </div>
          <div class="lot-bid">Offerta minima<br>20 gettoni</div>
        </div>
        <div class="lot-item">
          <div class="lot-num">IV</div>
          <div class="lot-body">
            <h4>Boccale in argento anticato</h4>
            <p>Inciso con un nome che, alla Rotonda, nessuno è più disposto a pronunciare ad alta voce.</p>
          </div>
          <div class="lot-bid">Su invito</div>
        </div>
      </div>
      <div class="photo-wall" style="margin: 50px auto 0; max-width: 900px;">
        <figure><img src="/img/gallery-caveau-2.jpg"></figure>
        <figure><img src="/img/gallery-caveau-3.jpg"></figure>
        <figure><img src="/img/gallery-caveau-4.jpg"></figure>
      </div>
    </div>
  </section>
</div>

<footer class="site-footer" style="padding-top:0;">
  <div class="sky-widget" id="skyWidget">
    <span><i class="fa-solid fa-sun"></i> Alba <b id="sunriseTime">...</b></span>
    <span><i class="fa-solid fa-cloud-moon"></i> Tramonto <b id="sunsetTime">...</b></span>
    <span><i class="fa-regular fa-moon"></i> <b id="moonPhase">...</b></span>
  </div>
  <div class="footer-bottom">
    <div class="wrap footer-bottom-inner">
      <span>&copy; 2026 Grand Northern Hollow Hotel.</span>
      <a href="/" style="color:var(--ivory-dim);">Torna al sito pubblico</a>
    </div>
  </div>
</footer>

<script src="/js/hollow.js" defer></script>
</body>
</html>
