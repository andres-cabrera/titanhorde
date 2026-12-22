'use strict'
// Entorno local para la app web de Android. No envía eventos ni datos a producción.
const { chromium } = require('playwright')
const express = require('express')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const output = path.resolve(process.env.OUT || 'android-results')
fs.mkdirSync(output, { recursive: true })

const apps = process.env.BASE ? { base: path.resolve(process.env.BASE), next: root } : { next: root }
const errors = []
async function open(browser, url, [width, height], art, dpr=2, touch=true) {
    const page = await browser.newPage({ viewport: { width, height }, screen: {width,height},
        hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, locale: 'es-UY',
        serviceWorkers: 'block', userAgent: touch ? 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36' : undefined })
    page.on('pageerror', err => errors.push(String(err.stack)))
    page.on('console', m => { if (process.env.VERBOSE && m.type() === 'error') console.error(m.text().slice(0,240)) })
    await page.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
    await page.goto(url+'/?'+(touch?'app=android&':'')+'lang=es&demo='+art)
    await page.locator('[data-boot-connect]').click()
    await page.waitForFunction(() => window.TitanBoot?.shown && state.player && state.rafId, undefined, { timeout: 20000 })
    await page.evaluate(async art => {
        cancelAnimationFrame(state.rafId)
        await document.fonts.ready
        if (art === 'meadows') { startGame('single'); cancelAnimationFrame(state.rafId) }
        state.mapIntro = null
        state.lastFrame = performance.now()
        draw()
    }, art)
    return page
}
async function run(callback) {
    const servers = [], urls = {}
    let browser
    try {
        for (const [key, dir] of Object.entries(apps)) {
            const app = express()
            app.use(express.static(path.join(dir,'public')))
            const server = await new Promise(resolve => { const srv=app.listen(0,'127.0.0.1',()=>resolve(srv)) })
            urls[key]='http://127.0.0.1:'+server.address().port
            servers.push(server)
        }
        browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
            args: ['--disable-dev-shm-usage','--mute-audio'] })
        console.log('Chromium', browser.version())
        await callback(browser,urls)
        assert.deepEqual(errors,[])
    } finally {
        if(errors.length) console.error(errors.slice(0,3))
        if(browser) await browser.close()
        for(const s of servers) s.close()
    }
}
module.exports={open,run,output}
