'use strict'
// Lobby de BOSSFIGHT. Los nombres de los modos siguen viniendo del diccionario del juego.
;(() => {
    if (new URLSearchParams(location.search).has('bestiario')) return
    const lobby = document.getElementById('select-mode')
    const boss = document.getElementById('lobby-bossfight')
    const back = document.getElementById('lobby-back')
    const modal = document.getElementById('maintenance-modal')
    const title = document.getElementById('maintenance-title')
    const close = document.getElementById('maintenance-close')
    const play = lobby.querySelector('[data-mode="berserker"]')
    const cards = lobby.querySelectorAll('[aria-controls="maintenance-modal"]')

    const copy = {
        es: {
            heading: 'Berserker · Oleadas',
            status: 'En mantenimiento',
            title: mode => mode + ' en mantenimiento',
            message: 'Este modo está en mantenimiento mientras probamos BOSSFIGHT. Podés desafiar al Berserker desde el lobby.',
            close: 'Entendido', back: 'Volver al lobby', xp: 'Experiencia de Master',
            subtitle: 'Paladín Full Build · Tres fases · ', difficulty: 'Muy difícil',
            play: 'Jugar duelo', watch: 'Ver duelo', manual: 'Control manual', auto: 'Demo automática',
            controls: 'Controles del duelo', drag: 'Arrastrá', space: 'Espacio',
            dodgeButton: 'Botón de esquiva', skillButton: 'Botón de habilidad de clase',
            move: 'Movete. La espada ataca sola.',
            dodge: 'Atravesá al Titán con el rayo. Al aterrizar volvés a recibir daño. Recarga de 2 s.',
            skill: 'Liberá una ráfaga de luz. Tu clon pelea 4,5 s y se sacrifica en una explosión que daña al titán si está cerca.',
        },
        en: {
            heading: 'Berserker · Waves',
            status: 'Under maintenance',
            title: mode => mode + ' is under maintenance',
            message: 'This mode is temporarily unavailable while we test BOSSFIGHT. In the meantime, you can challenge the Berserker.',
            close: 'Got it', back: 'Back to lobby', xp: 'Master XP',
            subtitle: 'Fully geared Paladin · Three phases · ', difficulty: 'Very hard',
            play: 'Play duel', watch: 'Watch duel', manual: 'Manual controls', auto: 'Automatic demo',
            controls: 'Duel controls', drag: 'Drag', space: 'Space',
            dodgeButton: 'Dodge button', skillButton: 'Class skill button',
            move: 'Move. Your sword attacks automatically.',
            dodge: 'Dash through the Titan. Protection ends on landing. Cooldown is 2 s.',
            skill: 'Release a burst of light. Your clone fights for 4.5 s, then sacrifices itself in an explosion that damages the titan if it’s nearby.',
        },
        pt: {
            heading: 'Berserker · Ondas',
            status: 'Em manutenção',
            title: mode => mode + ' em manutenção',
            message: 'Este modo está temporariamente em manutenção durante o teste de BOSSFIGHT. Enquanto isso, você pode desafiar o Berserker.',
            close: 'Entendi', back: 'Voltar ao lobby', xp: 'XP de Mestre',
            subtitle: 'Paladino com build completa · Três fases · ', difficulty: 'Muito difícil',
            play: 'Jogar duelo', watch: 'Ver duelo', manual: 'Controle manual', auto: 'Demonstração automática',
            controls: 'Controles do duelo', drag: 'Arraste', space: 'Espaço',
            dodgeButton: 'Botão de esquiva', skillButton: 'Botão de habilidade de classe',
            move: 'Mova-se. A espada ataca sozinha.',
            dodge: 'Atravesse o Titã com o salto relâmpago. A proteção acaba ao pousar. Recarga de 2 s.',
            skill: 'Libere uma rajada de luz. Seu clone luta por 4,5 s e se sacrifica em uma explosão que causa dano ao titã se ele estiver por perto.',
        },
        fr: {
            heading: 'Berserker · Vagues',
            status: 'En maintenance',
            title: mode => mode + ' en maintenance',
            message: 'Ce mode est temporairement en maintenance pendant le test de BOSSFIGHT. En attendant, tu peux défier le Berserker.',
            close: 'Compris', back: 'Retour au salon', xp: 'Expérience de maîtrise',
            subtitle: 'Paladin tout équipé · Trois phases · ', difficulty: 'Très difficile',
            play: 'Jouer le duel', watch: 'Voir le duel', manual: 'Contrôle manuel', auto: 'Démo automatique',
            controls: 'Commandes du duel', drag: 'Glisse', space: 'Espace',
            dodgeButton: 'Bouton d’esquive', skillButton: 'Bouton de compétence de classe',
            move: 'Déplace-toi. Ton épée attaque toute seule.',
            dodge: 'Traverse le titan avec un bond éclair. La protection cesse à l’atterrissage. Recharge en 2 s.',
            skill: 'Libère une rafale de lumière. Ton clone combat pendant 4,5 s puis se sacrifie dans une explosion qui blesse le titan s’il est à proximité.',
        },
        ja: {
            heading: 'バーサーカー・襲来',
            status: 'メンテナンス中',
            title: mode => mode + 'はメンテナンス中です',
            message: 'BOSSFIGHTのテスト中、このモードはメンテナンスのため一時的にごプレイいただけません。バーサーカーとの対戦はお楽しみいただけます。',
            close: '了解', back: 'ロビーに戻る', xp: 'マスター経験値',
            subtitle: 'フル装備のパラディン・全3フェーズ・', difficulty: 'とても強い',
            play: '対戦に挑む', watch: '対戦を見る', manual: '手動操作', auto: '自動デモ',
            controls: '対戦の操作方法', drag: 'ドラッグ', space: 'スペース',
            dodgeButton: '回避ボタン', skillButton: 'クラススキルボタン',
            move: '移動する。剣は自動で攻撃する。',
            dodge: '稲妻のように跳んでタイタンを通りぬける。着地すると無敵が切れる。再使用まで2秒。',
            skill: '光を放つ。分身は4.5秒間戦った後に自爆し、近くにいるタイタンにダメージを与える。',
        },
    }

    // Cambiamos solo el texto directo. Los íconos, las teclas y el énfasis en la dificultad se conservan.
    function setLabel(element, text) {
        const label = Array.from(element.childNodes).find(node => node.nodeType === 3 && node.textContent.trim())
        if (label) label.textContent = text
    }
    let current = copy.es
    let selectedCard = null
    function updateTitle() {
        title.textContent = current.title(selectedCard.querySelector('.mode-name').textContent.trim())
    }
    function translate(lang) {
        current = copy[lang] || copy.es
        for (const card of cards) setLabel(card.querySelector('.mode-desc'), current.status)
        if (selectedCard) updateTitle()
        document.getElementById('maintenance-message').textContent = current.message
        close.textContent = current.close
        back.textContent = current.back
        document.getElementById('lobby-master-xp').setAttribute('aria-label', current.xp)

        const config = lobby.querySelector('.bers-config')
        config.querySelector('h2').textContent = current.heading
        const subtitle = config.querySelector('p')
        setLabel(subtitle, current.subtitle)
        subtitle.querySelector('strong').textContent = current.difficulty
        const watch = config.querySelector('[data-mode="berserker-auto"]')
        setLabel(play, current.play)
        setLabel(watch, current.watch)
        play.title = current.manual
        watch.title = current.auto

        const controls = config.querySelector('.bers-controls')
        controls.setAttribute('aria-label', current.controls)
        controls.querySelector('span.bers-touch').textContent = current.drag
        controls.querySelector('dt:last-of-type kbd').textContent = current.space
        const [dodgeButton, skillButton] = controls.querySelectorAll('svg.bers-touch')
        dodgeButton.setAttribute('aria-label', current.dodgeButton)
        skillButton.setAttribute('aria-label', current.skillButton)
        const [move, dodge, skill] = controls.querySelectorAll('dd')
        move.textContent = current.move
        dodge.textContent = current.dodge
        skill.textContent = current.skill
    }
    if (typeof I18n !== 'undefined') {
        translate(I18n.lang)
        I18n.onChange?.(translate)
    }

    function showDuel(active) {
        if (active) globalThis.Sound?.music?.prepareDuel?.()
        document.body.classList.toggle('duel-open', active)
        if (!active && typeof heroKnight !== 'undefined') heroKnight.repaint()
        lobby.scrollTop = 0
        ;(active ? play : boss).focus({ preventScroll: true })
    }
    boss.addEventListener('click', () => showDuel(true))
    back.addEventListener('click', () => showDuel(false))
    for (const card of cards) {
        card.addEventListener('click', () => {
            if (modal.open) return
            selectedCard = card
            updateTitle()
            modal.showModal()
        })
    }
    close.addEventListener('click', () => modal.close())
    modal.addEventListener('click', e => {
        if (e.target !== modal) return
        const b = modal.getBoundingClientRect()
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close()
    })
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || !lobby.classList.contains('is-active')) return
        if (modal.open) {
            e.preventDefault()
            e.stopImmediatePropagation()
            modal.close()
        } else if (document.body.classList.contains('duel-open')) {
            e.preventDefault()
            e.stopImmediatePropagation()
            showDuel(false)
        }
    }, true)
})()
