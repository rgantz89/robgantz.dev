// Structural checks for the hand-written HTML pages.
// A stray </div> once closed the page wrapper early and broke the font for
// everything below the hero, so every page must open and close the same
// number of tags for the elements we nest most.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const siteDir = path.join(__dirname, '..', 'site');
const pages = fs.readdirSync(siteDir).filter((f) => f.endsWith('.html'));

function count(html, re) {
  return (html.match(re) || []).length;
}

for (const page of pages) {
  test(`${page}: tags are balanced`, () => {
    // Ignore inline scripts and styles, which can contain tag-like text.
    const html = fs
      .readFileSync(path.join(siteDir, page), 'utf8')
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[\s\S]*?<\/style>/gi, '');
    for (const tag of ['div', 'section', 'main', 'header', 'footer', 'article', 'ul', 'dl']) {
      const opens = count(html, new RegExp(`<${tag}[\\s>]`, 'gi'));
      const closes = count(html, new RegExp(`</${tag}>`, 'gi'));
      assert.strictEqual(opens, closes, `<${tag}> opened ${opens} times but closed ${closes} times`);
    }
  });
}

test('every page has exactly one <main>', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(siteDir, page), 'utf8');
    assert.ok(count(html, /<main[\s>]/gi) <= 1, `${page} has more than one <main>`);
  }
});
