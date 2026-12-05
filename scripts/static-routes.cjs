const fs = require('fs');
const path = require('path');

// GitHub Pages serves these paths directly, including refreshes and shared links.
const routes = {
  work: ['Work', 'Engineering experience and selected projects by David Wong.'],
  'work/energy-intelligence': ['U.S. Energy Market Intelligence', 'A natural gas intelligence and risk-monitoring application built in Palantir Foundry and AIP.'],
  'work/milo': ['MILO: Voice-Controlled Robotic Arm', 'An assistive robotic arm designed for people with limited upper-limb strength.'],
  'work/halo': ['HALŌ', 'A large-volume on-body medicine delivery concept.'],
  research: ['Research', 'Medical AI and human-AI interaction research by David Wong.'],
  writing: ['Writing', 'Notes on engineering and medical AI by David Wong.'],
  'writing/evaluating-medical-ai-with-clinicians': ['What GazeVal measures', 'Two tasks, sixteen radiologists, and the clinical realism of synthetic chest X-rays.'],
  'writing/building-for-the-person-at-the-end': ['From market data to an operational application', 'The data, object model, and interface behind a natural gas intelligence project.'],
  about: ['About', 'Meet David Wong, engineer and medical AI researcher in Chicago.'],
  gazeval: ['GazeVal', 'GazeVal evaluates clinical realism in AI-generated chest X-rays with radiologist eye tracking.'],
};
// Render readable HTML at build time so direct links work before JavaScript loads.
const ts = require('typescript');
for (const ext of ['.ts', '.tsx']) {
  require.extensions[ext] = (module, filename) => {
    const source = fs.readFileSync(filename, 'utf8');
    const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, esModuleInterop: true } });
    module._compile(output.outputText, filename);
  };
}
require.extensions['.css'] = () => {};
const React = require('react');
const { renderToString } = require('react-dom/server');
const { StaticRouter } = require('react-router-dom');
const App = require('../src/App.tsx').default;
const { redirects } = require('../src/content/redirects.ts');
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
const render = location => renderToString(React.createElement(StaticRouter, { location }, React.createElement(App)));
const root = path.resolve(__dirname, '..', 'docs');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [route, [title, description]] of Object.entries(routes)) {
  const directory = path.join(root, route);
  fs.mkdirSync(directory, { recursive: true });
  const routeHtml = html
    .replace('<div id="root"></div>', `<div id="root">${render('/' + route + '/')}</div>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)} | David Wong</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escape(description)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${escape(title)} | David Wong" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${escape(description)}" />`)
    .replace('href="https://dc-wong.github.io/"', `href="https://dc-wong.github.io/${route}/"`);
  fs.writeFileSync(path.join(directory, 'index.html'), routeHtml);
}

for (const [oldPath, destination] of Object.entries(redirects)) {
  const directory=path.join(root, oldPath.slice(1));
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><title>Moved | David Wong</title><meta http-equiv="refresh" content="0;url=${destination}"><link rel="canonical" href="https://dc-wong.github.io${destination}"><a href="${destination}">Continue to David Wong’s site</a></html>`);
}
fs.writeFileSync(path.join(root, '404.html'), html.replace('<div id="root"></div>', `<div id="root">${render('/404/')}</div>`));
fs.writeFileSync(path.join(root, 'index.html'), html.replace('<div id="root"></div>', `<div id="root">${render('/')}</div>`));
console.log(`Rendered ${Object.keys(routes).length + 1} static routes.`);

const site = 'https://dc-wong.github.io';
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...Object.keys(routes)].map(route=>`<url><loc>${site}/${route ? route+'/' : ''}</loc></url>`).join('')}</urlset>`);
