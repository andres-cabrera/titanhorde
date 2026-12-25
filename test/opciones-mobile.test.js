const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const read = name => fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8')
const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '')
const html = read('play/index.html')

test('la pausa de BOSSFIGHT conserva pantalla completa y el selector de FPS en horizontal', () => {
    const options = html.slice(html.indexOf('<div id="options"'), html.indexOf('id="options-leave"'))
    assert.match(options, /class="screen-extras"[\s\S]*?data-fullscreen[\s\S]*?data-fps-toggle/)
    assert.match(options, /id="options-resume"/)
    // La API del navegador puede ocultar solo el botón que no esté disponible.
    assert.match(css, /\.screen-extras \[data-fullscreen\]\[hidden\]\s*\{[^}]*display:\s*none/)
    for (const [, selectors, rules] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (/display:\s*none/.test(rules)) {
            assert.doesNotMatch(selectors, /\.berserker-site\s+(?:#options\s+)?\.(?:screen-extras|fps-switch)\b/)
        }
    }
})

test('las métricas de la pausa permiten desplazamiento táctil y mantienen accesible Seguir', () => {
    assert.match(css, /#options \.gear-pick-box[^{]*\{[^}]*overflow-y:\s*auto[^}]*touch-action:\s*pan-y/)
    assert.match(css, /#options \.options-actions\s*\{[^}]*position:\s*sticky[^}]*bottom:\s*0/)
})
