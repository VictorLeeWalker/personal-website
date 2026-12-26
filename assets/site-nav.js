(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#nav');
  if (nav && !nav.querySelector('.mobile-connect')) {
    const connect = document.createElement('a');
    connect.className = 'mobile-connect';
    connect.href = '../home/#connect';
    connect.textContent = 'Connect';
    nav.appendChild(connect);
  }

  const footer = document.querySelector('#connect .footer-links');
  if (footer && !footer.querySelector('.social-icons')) {
    footer.innerHTML = `<div class="social-icons" aria-label="Social media">
<a href="https://www.instagram.com/victorleewalker/" aria-label="Instagram" title="Instagram" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.6" cy="6.5" r="1.15" fill="currentColor"/></svg></a>
<a href="https://www.tiktok.com/@victorleewalker" aria-label="TikTok" title="TikTok" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 3h3a5 5 0 0 0 4 4v3a8 8 0 0 1-4-1.1V15a6 6 0 1 1-6-6h1v3.1a3 3 0 1 0 2 2.9z"/></svg></a>
<a href="https://www.youtube.com/@victorleewalker" aria-label="YouTube" title="YouTube" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 8.5v7l6-3.5z" fill="#34292f"/></svg></a>
</div><a class="contact-link text-link" href="../contact/">Contact &amp; bookings</a>`;
  }

  const style = document.createElement('style');
  style.textContent = `
.social-icons{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.social-icons a{display:inline-grid;place-items:center;width:48px;height:48px;border:1px solid var(--line);border-radius:50%;color:var(--rust);transition:background .2s,color .2s}
.social-icons a:hover{background:var(--rust);color:#34292f}
.social-icons svg{width:23px;height:23px}
.contact-link{margin-top:10px;align-self:flex-start}
.masthead nav .mobile-connect{display:none}
@media(max-width:1100px){.masthead nav.open .mobile-connect{display:block}}`;
  document.head.appendChild(style);

  if (toggle && nav) {
    const setMenu = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('.sr-only').textContent = open ? 'Close menu' : 'Open menu';
      nav.classList.toggle('open', open);
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', e => {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  const archive = 'Photo courtesy of the Victor Lee Walker Archive';
  const credits = {
    'victor-about.jpeg': 'Photo by Ken Anderson',
    'victor-closeup.jpeg': 'Photo by Ken Anderson',
    'victor-detroit.jpeg': 'Photo by Ken Anderson',
    'victor-journal-original.jpeg': 'Photo by Ken Anderson',
    'victor-journal.jpeg': archive,
    'victor-original.jpg': archive,
    'victor-speaking.jpeg': archive,
    'victor-writing.jpeg': 'Photo by Roy Feldman',
    'victor-poet-mask.jpeg': archive,
    'victor-paris.jpeg': archive,
    'victor-microphone-red.jpeg': 'Photo by Brother’s in Motion',
    'victor-pool.jpeg': 'Photo by Andrew Potter',
    'victor-microphone-blue.jpeg': archive
  };

  const addPhoto = (selector, file, alt, width, height) => {
    const anchor = document.querySelector(selector);
    if (!anchor || document.querySelector('img[src$="' + file + '"]')) return;
    const section = document.createElement('div');
    section.className = 'shell archive-photo-section';
    const figure = document.createElement('figure');
    figure.className = 'archive-photo';
    const img = document.createElement('img');
    img.alt = alt;
    img.width = width;
    img.height = height;
    img.loading = 'lazy';
    img.addEventListener('error', () => section.hidden = true, {once:true});
    img.src = '../assets/' + file;
    figure.appendChild(img);
    section.appendChild(figure);
    anchor.after(section);
  };

  const replaceLeadPhoto = (file, alt, width, height) => {
    const figure = document.querySelector('.inner-lead figure');
    const img = figure && figure.querySelector('img');
    if (!img) return;
    figure.classList.add('archive-lead');
    img.src = '../assets/' + file;
    img.alt = alt;
    img.width = width;
    img.height = height;
  };

  const currentPage = document.querySelector('#nav a[aria-current="page"]');
  if (currentPage) {
    const page = currentPage.getAttribute('href');
    if (page === '../about/') {
      addPhoto('.bio-intro', 'victor-paris.jpeg', 'Victor Lee Walker in front of the Eiffel Tower in Paris', 1742, 2048);
      addPhoto('#life', 'victor-pool.jpeg', 'Victor Lee Walker playing pool', 401, 604);
    } else if (page === '../writing/') {
      replaceLeadPhoto('victor-poet-mask.jpeg', 'Victor Lee Walker wearing a black mask with the word POET', 768, 960);
    } else if (page === '../interviews-media/') {
      replaceLeadPhoto('victor-microphone-red.jpeg', 'Victor Lee Walker performing at a standing microphone in a red long-sleeve shirt', 608, 960);
      addPhoto('.video-grid', 'victor-microphone-blue.jpeg', 'Victor Lee Walker wearing a black head wrap and sunglasses, holding a microphone', 422, 472);
    }
  }

  document.querySelectorAll('#main img').forEach(img => {
    const file = (img.getAttribute('src') || '').split('/').pop();
    if (!credits[file]) return;
    let figure = img.closest('figure');
    if (!figure) {
      figure = document.createElement('figure');
      figure.className = 'portrait-figure';
      img.before(figure);
      figure.appendChild(img);
    }
    if (figure.querySelector('.photo-credit')) return;
    figure.classList.add('captioned-photo');
    const caption = document.createElement('figcaption');
    caption.className = 'photo-credit';
    caption.textContent = credits[file];
    figure.appendChild(caption);
  });
  const previousBioCredit = document.querySelector('.bio-credit');
  if (previousBioCredit) previousBioCredit.hidden = true;

  const photoStyles = document.createElement('style');
  photoStyles.textContent = `
.photo-credit{font-size:clamp(.75rem,1.2vw,.88rem);line-height:1.4;padding:8px 12px;color:#f5eae3;background:#34292f;text-align:center;overflow-wrap:anywhere;letter-spacing:.02em}
figure.captioned-photo:not(.archive-photo):not(.portrait-figure){display:grid;grid-template-rows:minmax(0,1fr) auto;align-items:stretch}
figure.captioned-photo:not(.archive-photo):not(.portrait-figure)>img{min-height:0}
.hero-visual figure.captioned-photo{grid-template-columns:48% 52%;justify-content:stretch}
.hero-visual figure.captioned-photo>img{grid-column:2;width:100%;height:100%}
.hero-visual figure.captioned-photo>.photo-credit{grid-column:2}
.archive-photo-section{margin-block:clamp(20px,4vw,54px)}
.archive-photo{margin:0 auto;max-width:540px;width:fit-content;max-width:min(540px,100%)}
.archive-photo img{display:block;max-width:100%;width:auto;height:auto;max-height:660px;object-fit:contain;margin:0 auto}
.archive-photo .photo-credit{background:#34292f}
.portrait-figure{width:100%;margin:0}
.inner-with-image figure.archive-lead{aspect-ratio:auto;width:100%;max-width:440px;justify-self:end;background:transparent;grid-template-rows:auto auto}
.inner-with-image figure.archive-lead>img{width:100%;height:auto;max-height:610px;object-fit:contain;display:block}
@media(max-width:760px){.inner-with-image figure.archive-lead{justify-self:center}}

@media(max-width:760px){
 .hero-visual figure.captioned-photo{grid-template-columns:1fr}
 .hero-visual figure.captioned-photo>img,.hero-visual figure.captioned-photo>.photo-credit{grid-column:1}
}
`;
  document.head.appendChild(photoStyles);
})();
