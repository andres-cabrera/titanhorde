'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const Terrain = require('../public/terrain.js')
const Combat = require('../public/combat.js')

const game = fs.readFileSync(path.join(__dirname, '../public/titan-horde.js'), 'utf8')
function section(from, to) {
    const i = game.indexOf(from)
    const j = game.indexOf(to, i)
    assert.ok(i >= 0 && j > i, from)
    return game.slice(i, j)
}
const director = new vm.Script([
    fs.readFileSync(path.join(__dirname, '../public/meadow-balance.js'), 'utf8'),
    ...['SPEED', 'SIZE', 'CAMERA_ZOOM', 'LEVEL_1', 'SPECIAL', 'MATCH_MIN', 'MATCH',
        'curveMin', 'hordeC', 'ngMods', 'FOE_LEVEL_K', 'powerScale', 'POWER']
        .map(k => section('const ' + k + ' =', '\n')),
    section('const DARK = {', 'function reflectionName('),
    section('const FOE = {', '// Comida: la única forma'),
    section('class Foe {', '// ================= JEFE DEL MAPA'),
    section('function packSpot(', '// ================= MAPA QUE DA LA VUELTA'),
    '({Foe, HORDE, DARK, ratTier, spawnPack, spawnRing, curveMin})'
].join('\n;\n'))
function fixture() {
    Terrain.setMap('MEADOW')
    let seed = 21
    const math = Object.create(Math)
    math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const state = {
        player: { x: 1.25, y: 0.9, level: 1 }, mapId: 'MEADOW', match: { at: 1234 },
        waves: { n: 0, spawned: 0 }, enemies: []
    }
    const notices = []
    const env = {
        state, Terrain, Combat, Math: math, clock: () => env.now, now: state.match.at,
        ELEMENTS: {}, PLAIN: 'PLAIN', L: (en, es) => es, duelText: es => es,
        showMapMessage: text => notices.push(text), themeOf: () => 'MEADOW', sound: {},
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)), clampX: x => x, clampY: y => y,
        spawnRange: () => [0.34, 0.46]
    }
    return {...director.runInNewContext(env), env, state, notices}
}

const kinds = ['rat', 'bat', 'slime', 'mimic']
const slot = foe => (foe.elite ? 8 : foe.big ? 4 : 0) + kinds.indexOf(foe.kind)

test('Praderas · los 15 minutos de manadas y anillos respetan los 12 estrenos y los tres reflejos', () => {
    const { state, env, notices, HORDE, DARK, spawnPack, spawnRing, curveMin } = fixture()
    const first = Array(12).fill(Infinity)
    const counts = Array.from({ length: 15 }, () => Array(12).fill(0))
    let specialAt = Infinity
    let ringAt = 0
    // Dejamos lugar libre tras cada grupo para medir la composición del generador.
    for (let ms = 800; ms < 900000; ms += HORDE.everyMs(curveMin(ms))) {
        env.now = state.match.at + ms
        spawnPack(env.now)
        if (curveMin(ms) >= HORDE.ringFrom && ms >= ringAt) {
            spawnRing(env.now)
            ringAt = ms + HORDE.ringEveryMs
        }
        for (const foe of state.enemies) {
            assert.ok(foe.flies || Terrain.canStand(foe.x, foe.y, foe.size))
            assert.ok(!(foe.big && foe.elite))
            if (foe.special) {
                specialAt = Math.min(specialAt, ms)
                assert.equal(slot(foe), 0)
                continue
            }
            const i = slot(foe)
            first[i] = Math.min(first[i], ms)
            counts[Math.floor(ms / 60000)][i]++
        }
        state.enemies.length = 0
    }
    assert.deepEqual(Array.from(DARK.waves, wave => wave.atMs), [180000, 540000, 900000])
    assert.ok(specialAt >= 20000 && specialAt < 22000)
    assert.deepEqual(first.map(ms => Math.floor(ms / 60000)), [0,1,2,4,5,6,7,8,10,11,12,13])
    assert.ok(first.every(ms => ms % 60000 < 2000))
    assert.equal(notices.filter(s => s.includes(' · ')).length, 11)
    assert.deepEqual(notices.filter(s => s === 'Horda completa'), ['Horda completa'])
    assert.ok(counts[14].every(n => n > 0))
    for (const [minute, row] of counts.entries()) {
        const sum = row.reduce((a, b) => a + b)
        const elites = row.slice(8).reduce((a, b) => a + b)
        const big = row.slice(4, 8).reduce((a, b) => a + b)
        assert.ok(elites / sum < 0.06 && big / sum < 0.14, 'minuto ' + minute)
    }
})

test('Praderas · si faltan plazas, el primer hueco presenta cada variante pendiente en orden', () => {
    const { state, env, HORDE, spawnPack, curveMin } = fixture()
    spawnPack(env.now += 800)
    state.match.darkWarnAt = env.now
    const ms = 14 * 60000
    env.now = state.match.at + ms
    const limit = HORDE.maxAlive(curveMin(ms))
    state.enemies = Array(limit).fill({ foe: true })
    spawnPack(env.now)
    assert.equal(state.waves.debuts, 1)
    for (let i = 1; i < 12; i++) {
        state.enemies.pop()
        spawnPack(env.now)
        assert.equal(state.enemies.length, limit)
        assert.equal(slot(state.enemies.at(-1)), i)
    }
    state.enemies.pop()
    spawnPack(env.now)
    assert.equal(state.enemies.at(-1).special, true)
})

test('Praderas · vida, daño y experiencia crecen por especie y rango al mismo nivel', () => {
    const { Foe, state } = fixture()
    const roster = [null, 'big', 'elite'].map(rank => kinds.map((kind, i) => {
        const foe = new Foe(i, 1, 'PLAIN', state.player, { kind, rank })
        assert.equal(foe.flies, kind === 'bat')
        assert.equal(foe.hops, kind === 'slime')
        assert.equal(foe.big, rank === 'big')
        assert.equal(foe.elite, rank === 'elite')
        return foe
    }))
    const stronger = (foe, prev) => {
        for (const prop of ['maxHp', 'dmg', 'xp']) assert.ok(foe[prop] > prev[prop])
    }
    for (const [rank, row] of roster.entries()) for (const [kind, foe] of row.entries()) {
        if (kind) stronger(foe, row[kind - 1])
        if (rank) stronger(foe, roster[rank - 1][kind])
    }
})

test('Fuera de Praderas se conservan los perfiles y la selección anteriores', () => {
    const { Foe, ratTier, state } = fixture()
    state.mapId = 'SHADOW'
    const build = tier => new Foe(1, 1, 'PLAIN', state.player, tier)
    assert.equal(ratTier(9, 0), 'big')
    assert.equal(ratTier(25, 0), 'elite')
    assert.equal(ratTier(6, 1), 'bat')
    assert.equal(ratTier(11, 2), 'slime')
    assert.equal(ratTier(47, 3), 'mimic')
    assert.equal(build('bat').maxHp, build(null).maxHp / 2)
    assert.equal(build('bat').dmg, 0.6)
    assert.equal(build('mimic').maxHp, build(null).maxHp * 4)
    assert.equal(build('mimic').dmg, 2)
})

test('Praderas · la élite multiplica la base de cada especie antes de redondear y la grande sigue sumando uno', () => {
    const { Foe, state } = fixture()
    for (const [kind, hp, dmg] of [
        ['rat', 1, 1], ['bat', 1.2, 1.15], ['slime', 1.6, 1.4], ['mimic', 1.9, 1.75]
    ]) {
        const build = rank => new Foe(1, 1, 'PLAIN', state.player, { kind, rank })
        const common = build(null), big = build('big'), elite = build('elite')
        assert.equal(common.maxHp, Math.round(42 * hp))
        assert.equal(common.dmg, dmg)
        assert.equal(big.maxHp, Math.round(42 * (hp + 1)))
        assert.equal(big.dmg, dmg + 1)
        assert.equal(elite.maxHp, Math.round(42 * (hp * 4)))
        assert.equal(elite.dmg, dmg * 3)
        assert.equal(elite.xp, common.xp + 7)
    }
})
