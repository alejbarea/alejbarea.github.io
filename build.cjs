#!/usr/bin/env node
/* Build step — bakes the data/*.json content into index.html so the deployed
   site ships real HTML (good for search engines and no-JS), while the source
   index.html stays a clean template you never edit by hand.

   It reuses the SAME renderer the browser uses (js/render.js), so the baked
   markup and the client-rendered markup can never drift apart.

   Usage:  node build.cjs            → writes the full site into ./dist
   The GitHub Actions workflow runs this on push and deploys ./dist to Pages. */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const R = require('./js/render.js');

function readJSON(name) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', name + '.json'), 'utf8'));
}

/* Replace an exact substring exactly once. Throws if the marker is missing,
   so a template change that we forgot to account for fails the build loudly
   instead of silently shipping an empty section. */
function replaceOnce(html, search, replacement) {
  const i = html.indexOf(search);
  if (i === -1) throw new Error('build: marker not found in index.html:\n  ' + search);
  if (html.indexOf(search, i + search.length) !== -1) {
    throw new Error('build: marker is not unique in index.html:\n  ' + search);
  }
  return html.slice(0, i) + replacement + html.slice(i + search.length);
}

// Fill an empty container element (<tag ...></tag>) with rendered HTML.
function fillContainer(html, emptyTag, inner) {
  const open = emptyTag.slice(0, emptyTag.lastIndexOf('</'));
  const close = emptyTag.slice(emptyTag.lastIndexOf('</'));
  return replaceOnce(html, emptyTag, open + inner + close);
}

/* Plain recursive copy. fs.cpSync crashes the Node 24 process on Windows
   when the path contains non-ASCII characters (e.g. "Informática"). */
function copyRecursive(src, dst) {
  if (fs.statSync(src).isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) copyRecursive(path.join(src, name), path.join(dst, name));
  } else {
    fs.copyFileSync(src, dst);
  }
}

function build() {
  const profile = readJSON('profile');
  const publications = readJSON('publications');
  const data = {
    education: readJSON('education'),
    experience: readJSON('experience'),
    teaching: readJSON('teaching'),
    schools: readJSON('schools'),
    awards: readJSON('awards'),
    projects: readJSON('projects'),
    certifications: readJSON('certifications'),
    hobbies: readJSON('hobbies')
  };
  const esc = R.esc;
  const tx = (s) => R.esc(R.typeset(s));

  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // Mark the page as pre-rendered so main.js does not re-render it.
  html = replaceOnce(html, '<html lang="en">', '<html lang="en" data-prerendered>');

  // <title> and hero identity text.
  html = html.replace(/<title>[\s\S]*?<\/title>/,
    '<title>' + esc(profile.name) + ', Mathematician</title>');
  html = fillContainer(html, '<figcaption class="hero-caption" data-profile="eyebrow"></figcaption>', tx(profile.eyebrow));
  html = fillContainer(html, '<h1 data-profile="name"></h1>', tx(profile.name));
  html = fillContainer(html, '<p class="lead hero-role" data-profile="role"></p>', tx(profile.role));
  html = fillContainer(html, '<p class="statement" data-profile="statement"></p>', tx(profile.statement));
  html = fillContainer(html, '<p class="hero-bio" id="hero-bio"></p>', R.bioHTML(profile));
  html = fillContainer(html, '<ul class="hero-tags" id="hero-tags" aria-label="Research interests"></ul>', R.interests(profile.interests));

  // Hero call-to-action targets.
  html = replaceOnce(html, 'id="cta-cv" href="#"', 'id="cta-cv" href="' + esc(profile.cv) + '"');
  html = replaceOnce(html, 'id="cta-github" href="#"', 'id="cta-github" href="' + esc(profile.github) + '"');
  html = replaceOnce(html, 'id="cta-email" href="#"', 'id="cta-email" href="' + esc('mailto:' + profile.email) + '"');

  // Section lists.
  html = fillContainer(html, '<div class="journey" data-journey></div>',
    R.journey(readJSON('journey'), readJSON('journey-map')));
  html = fillContainer(html, '<div class="record-rows" data-entries="education"></div>', R.entries(data.education));
  html = fillContainer(html, '<div class="record-rows" data-entries="experience"></div>', R.entries(data.experience));
  html = fillContainer(html, '<div class="record-rows teach-list" data-teaching></div>', R.teaching(data.teaching));
  html = fillContainer(html, '<div data-articles></div>', R.articles(publications.articles));
  html = fillContainer(html, '<div data-talks></div>', R.talks(publications.talks));
  html = fillContainer(html, '<div data-schools></div>', R.schools(data.schools));
  html = fillContainer(html, '<div data-awards></div>', R.awards(data.awards));
  html = fillContainer(html, '<div class="card-grid" data-cards="projects"></div>', R.cards(data.projects));
  html = fillContainer(html, '<div class="cert-list" data-certs></div>', R.certs(data.certifications));
  html = fillContainer(html, '<div class="card-grid card-grid-2" data-cards="hobbies"></div>', R.cards(data.hobbies));

  // Contact list + colophon name.
  html = fillContainer(html, '<ul class="contact-list" id="contact-list"></ul>', R.contact(profile));
  html = replaceOnce(html,
    '<span data-profile="name">Alejandro Barea Moreno</span>',
    '<span data-profile="name">' + tx(profile.name) + '</span>');

  // Assemble ./dist: copy the whole site, then overwrite index.html.
  const skip = new Set(['dist', '.git', '.github', '.hallmark', 'node_modules', 'tools', 'build.cjs', 'README.md', 'package.json', 'package-lock.json']);
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST);
  for (const entry of fs.readdirSync(ROOT)) {
    if (skip.has(entry)) continue;
    copyRecursive(path.join(ROOT, entry), path.join(DIST, entry));
  }
  fs.writeFileSync(path.join(DIST, 'index.html'), html);

  console.log('Built ./dist — index.html pre-rendered (' + html.length + ' bytes).');
}

build();
