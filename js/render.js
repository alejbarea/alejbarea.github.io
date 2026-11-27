/* ═══════════════════════════════════════════════════════════════════
   Shared section renderer — turns the data/*.json content into HTML.

   Used in two places, so the markup lives here once:
   • the browser (js/main.js) injects it at runtime when the page has not
     been pre-rendered (local dev, or as a fallback);
   • the build (build.cjs) bakes it straight into index.html on push, so
     the deployed page ships the real content for search engines / no-JS.

   Every function returns an HTML string. All text and attribute values
   are escaped, so anything in the JSON (accents, &, <, quotes) is safe.
   ═══════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SiteRender = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // Attribute values: same escaping is sufficient for quoted attributes.
  var a = esc;

  // External-link icon from the inline SVG sprite.
  function extIcon(size) {
    return '<svg width="' + (size || 13) + '" height="' + (size || 13) + '"><use href="#icon-external"></use></svg>';
  }
  function extLink(cls, href, label, size) {
    return '<a class="' + cls + '" href="' + a(href) + '" target="_blank" rel="noopener noreferrer">' +
      esc(label) + ' ' + extIcon(size) + '</a>';
  }

  // Logo image, or a monogram badge when an entry has no logo.
  function logoOrBadge(src, name) {
    if (src) return '<img src="' + a(src) + '" alt="' + a((name || '') + ' logo') + '" loading="lazy">';
    var s = String(name || '?');
    // Prefer an acronym the name already carries: "… (UNIR)" or "FUNDAE — …".
    var acr = s.match(/\(([A-Z]{2,6})\)/) || s.match(/^([A-Z]{2,6})\b/);
    var mono = acr ? acr[1] : s.replace(/\(.*?\)/g, '').split(/[\s\-]+/)
      .filter(function (w) { return /^[A-ZÀ-Ý]/.test(w); })
      .slice(0, 3).map(function (w) { return w.charAt(0); }).join('');
    if (!mono) mono = s.slice(0, 3);
    return '<span class="logo-badge" aria-hidden="true">' + esc(mono) + '</span>';
  }

  // Education / experience — same shape.
  function entry(e) {
    var pts = e.points || [];
    var body = pts.length > 1
      ? '<ul>' + pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
      : '<p>' + esc(pts[0] || '') + '</p>';
    return '<article class="entry">' +
      '<div class="entry-logo">' + logoOrBadge(e.logo, e.org) + '</div>' +
      '<div class="entry-body"><div class="entry-head"><h3>' + esc(e.org) + '</h3>' +
      (e.date ? '<span class="entry-date">' + esc(e.date) + '</span>' : '') +
      '</div>' + body + '</div></article>';
  }
  function entries(list) { return (list || []).map(entry).join(''); }

  function teachRow(t) {
    var course = t.url
      ? '<a href="' + a(t.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t.course) + '</a>'
      : esc(t.course);
    var meta = (t.role || '') + (t.role && t.institution ? ' · ' : '') + (t.institution || '');
    return '<article class="teach-row">' +
      '<div class="teach-logo">' + logoOrBadge(t.logo, t.institution) + '</div>' +
      '<div><h3 class="teach-course">' + course + '</h3><p class="teach-meta">' + esc(meta) + '</p></div>' +
      (t.term ? '<span class="teach-term">' + esc(t.term) + '</span>' : '') +
      '</article>';
  }
  function teaching(list) { return (list || []).map(teachRow).join(''); }

  function articleItem(p) {
    var authors = p.authors || [];
    var meIdx = -1;
    for (var i = 0; i < authors.length; i++) { if (authors[i].me) { meIdx = i; break; } }
    var names = authors.map(function (x) { return x.t; });

    var cite = '';
    if (meIdx < 0) {
      if (names.length) cite += esc(names.join(', ') + '. ');
    } else {
      if (meIdx > 0) cite += esc(names.slice(0, meIdx).join(', ') + ', ');
      cite += '<strong>' + esc(names[meIdx]) + '</strong>';
      cite += esc((meIdx < names.length - 1 ? ', ' + names.slice(meIdx + 1).join(', ') + '.' : '.') + ' ');
    }
    cite += '<span class="pub-title">' + esc(p.title) + '</span>';
    if (p.venue || p.year) {
      var vt = (p.venue || '') + (p.venue && p.year ? ' ' : '') + (p.year ? '(' + p.year + ')' : '');
      cite += ' <span class="pub-venue">' + esc(vt) + '</span>';
    }
    var links = (p.links || []).map(function (l) { return extLink('pill', l.url, l.label, 12); }).join('');
    return '<article class="publication"><p class="pub-citation">' + cite + '</p>' +
      '<div class="pub-links">' + links + '</div></article>';
  }
  function articles(list) { return (list || []).map(articleItem).join(''); }

  // Talks and posters (distinguished by "kind"); empty note when none.
  function talkItem(t) {
    var meta = [t.kind, t.event, t.place].filter(Boolean).join(' · ');
    return '<article class="talk"><div><p class="talk-title">' + esc(t.title) + '</p>' +
      (meta ? '<p class="talk-meta">' + esc(meta) + '</p>' : '') + '</div>' +
      (t.date ? '<span class="talk-date">' + esc(t.date) + '</span>' : '') + '</article>';
  }
  function talks(list) {
    if (list && list.length) return list.map(talkItem).join('');
    return '<p class="empty-note">No talks or posters listed yet — check back soon.</p>';
  }

  // Schools/courses and awards reuse the talk row: title, meta line, date.
  function datedList(list, emptyNote) {
    if (list && list.length) return list.map(talkItem).join('');
    return '<p class="empty-note">' + esc(emptyNote) + '</p>';
  }
  function schools(list) { return datedList(list, 'Nothing listed yet.'); }
  function awards(list) { return datedList(list, 'Nothing listed yet.'); }

  // Projects and hobbies share the card; projects also carry tags.
  function card(c) {
    var body = '<h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p>';
    if (c.tags && c.tags.length) {
      body += '<ul class="card-tags">' + c.tags.map(function (tg) { return '<li>' + esc(tg) + '</li>'; }).join('') + '</ul>';
    }
    if (c.url) body += extLink('card-link', c.url, c.linkLabel || 'See more', 13);
    return '<article class="card"><img src="' + a(c.img) + '" alt="' + a(c.alt || '') + '" loading="lazy">' +
      '<div class="card-body">' + body + '</div></article>';
  }
  function cards(list) { return (list || []).map(card).join(''); }

  function cert(c) {
    var pic = c.img ? '<img src="' + a(c.img) + '" alt="' + a(c.alt || '') + '" loading="lazy">'
                    : '<div class="cert-badge">' + logoOrBadge('', c.issuer || c.title) + '</div>';
    return '<article class="cert">' + pic +
      '<h3>' + esc(c.title) + '</h3><p class="cert-date">' + esc(c.date) + '</p></article>';
  }
  function certs(list) { return (list || []).map(cert).join(''); }

  function interests(list) {
    return (list || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  }

  // Bio paragraph with the research-group name turned into a link.
  function bioHTML(p) {
    var bio = p.bio || '';
    var at = p.groupLabel ? bio.indexOf(p.groupLabel) : -1;
    if (at >= 0 && p.groupUrl) {
      return esc(bio.slice(0, at)) +
        '<a href="' + a(p.groupUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(p.groupLabel) + '</a>' +
        esc(bio.slice(at + p.groupLabel.length));
    }
    return esc(bio);
  }

  function contactItem(iconName, text, href, external) {
    var icon = '<svg width="18" height="18"><use href="#icon-' + iconName + '"></use></svg>';
    var tail = href
      ? '<a href="' + a(href) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(text) + '</a>'
      : esc(text);
    return '<li>' + icon + tail + '</li>';
  }
  function contact(p) {
    var items = [];
    if (p.phone) items.push(contactItem('phone', p.phone, p.phoneHref || null));
    if (p.email) items.push(contactItem('mail', p.email, 'mailto:' + p.email));
    if (p.location) items.push(contactItem('pin', p.location, null));
    if (p.githubHandle || p.github) items.push(contactItem('github', p.githubHandle || p.github, p.github || null, true));
    if (p.scholar) items.push(contactItem('external', 'Google Scholar', p.scholar, true));
    if (p.linkedin) items.push(contactItem('external', 'LinkedIn', p.linkedin, true));
    return items.join('');
  }

  return {
    esc: esc,
    entries: entries,
    teaching: teaching,
    articles: articles,
    talks: talks,
    schools: schools,
    awards: awards,
    cards: cards,
    certs: certs,
    interests: interests,
    bioHTML: bioHTML,
    contact: contact
  };
});
