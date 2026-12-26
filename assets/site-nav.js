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
})();
