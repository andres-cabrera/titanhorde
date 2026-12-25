'use strict'
// Lobby de Praderas, BOSSFIGHT y Abyss. El selector comparte las instrucciones y el botón de regreso.
;(() => {
    if (new URLSearchParams(location.search).has('bestiario')) return
    const lobby = document.getElementById('select-mode')
    const boss = document.getElementById('lobby-bossfight')
    const back = document.getElementById('lobby-back')
    const modal = document.getElementById('maintenance-modal')
    const title = document.getElementById('maintenance-title')
    const close = document.getElementById('maintenance-close')
    const play = lobby.querySelector('[data-mode="berserker"]')
    const stage = document.getElementById('lobby-stage')
    const download = document.getElementById('android-download')
    // El paquete Android omite el enlace. El iPad puede identificarse como Mac.
    if (download && !window.TITAN_ANDROID && !window.TH_APK) {
        const ua = navigator.userAgent
        const apple = /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
        // Mantenerlo oculto hasta que el servidor confirme que existe el instalador.
        if (!apple && /^https?:$/.test(location.protocol)) {
            fetch(download.href, { method:'HEAD', cache:'no-store', credentials:'same-origin' })
                .then(res => {
                    const type = res.headers.get('content-type') || ''
                    if (res.ok && !res.redirected && !/^text\//i.test(type)) download.hidden = false
                }).catch(() => {})
        }
    }
    const abyss = document.getElementById('lobby-abyss')
    const abyssConfig = document.getElementById('abyss-config')
    const abyssPlay = abyssConfig.querySelector('[data-mode="demoplay"]')
    const abyssWatch = abyssConfig.querySelector('[data-mode="demo"]')
    const config = play.closest('.bers-config')
    const controls = config.querySelector('.bers-controls')
    const cards = lobby.querySelectorAll('[aria-controls="maintenance-modal"]')

    const copy = {
        es: {
            town: 'Entrar al Pueblo', stage: 'Portal al norte · Praderas al sur', download: 'Descargar para Android',
            heading: 'Berserker · Oleadas',
            abyss: 'Jugar o ver demo', abyssPlay: 'Jugar', abyssWatch: 'Ver demo',
            goal: 'Sobreviví 15 minutos. Cada invasión trae 5 titanes.',
            upgrade: 'En Nivel Dios, tocá una carta para elegir un efecto visual. En la demo elige el paladín.',
            abyssControls: 'Controles de Abyss',
            abyssDodge: 'Esquivá con el salto de rayo. Al aterrizar volvés a recibir daño.',
            abyssSkill: 'Cuando se cargue, liberá una ráfaga de luz. Tu clon pelea a tu lado y explota entre los enemigos.',
            status: 'En mantenimiento',
            title: mode => mode + ' en mantenimiento',
            message: 'Podés jugar en Praderas, desafiar al Berserker en BOSSFIGHT o probar la demo de Abyss.',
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
            town: 'Enter the Village', stage: 'Portal north · Meadows south', download: 'Download for Android',
            heading: 'Berserker · Waves',
            abyss: 'Play or watch', abyssPlay: 'Play', abyssWatch: 'Watch demo',
            goal: 'Survive for 15 minutes. Each invasion brings 5 titans.',
            upgrade: 'At God Level, tap a card to choose a visual effect. In the demo, the paladin picks for you.',
            abyssControls: 'Abyss controls',
            abyssDodge: 'Dodge with a lightning dash. You can take damage again on landing.',
            abyssSkill: 'Once charged, release a burst of light. Your clone fights by your side, then explodes among the enemies.',
            status: 'Under maintenance',
            title: mode => mode + ' is under maintenance',
            message: 'You can play Meadows, challenge the Berserker in BOSSFIGHT or try the Abyss demo.',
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
            town: 'Entrar na Vila', stage: 'Portal ao norte · Pradarias ao sul', download: 'Baixar para Android',
            heading: 'Berserker · Ondas',
            abyss: 'Jogar ou assistir', abyssPlay: 'Jogar', abyssWatch: 'Ver demo',
            goal: 'Sobreviva por 15 minutos. Cada invasão traz 5 titãs.',
            upgrade: 'No Nível divino, toque em uma carta para escolher um efeito visual. Na demo, o paladino escolhe.',
            abyssControls: 'Controles de Abyss',
            abyssDodge: 'Esquive com o salto relâmpago. A proteção acaba ao pousar.',
            abyssSkill: 'Quando a habilidade estiver carregada, libere uma rajada de luz. Seu clone luta ao seu lado e explode entre os inimigos.',
            status: 'Em manutenção',
            title: mode => mode + ' em manutenção',
            message: 'Você pode jogar nas Pradarias, enfrentar o Berserker no BOSSFIGHT ou experimentar a demo de Abyss.',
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
            town: 'Entrer au village', stage: 'Portail au nord · Prairies au sud', download: 'Télécharger pour Android',
            heading: 'Berserker · Vagues',
            abyss: 'Jouer ou regarder', abyssPlay: 'Jouer', abyssWatch: 'Voir la démo',
            goal: 'Survis 15 minutes. Chaque invasion amène 5 titans.',
            upgrade: 'Au Niveau divin, touche une carte pour choisir un effet visuel. Dans la démo, le paladin choisit.',
            abyssControls: 'Commandes d’Abyss',
            abyssDodge: 'Esquive avec un bond éclair. La protection cesse à l’atterrissage.',
            abyssSkill: 'Une fois la compétence chargée, libère une rafale de lumière. Ton clone combat à tes côtés puis explose parmi les ennemis.',
            status: 'En maintenance',
            title: mode => mode + ' en maintenance',
            message: 'Tu peux jouer dans les Prairies, défier le Berserker dans BOSSFIGHT ou essayer la démo d’Abyss.',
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
            town: 'むらに入る', stage: '北はポータル · みなみは草原', download: 'Android 版をダウンロード',
            heading: 'バーサーカー・襲来',
            abyss: 'プレイ・デモを見る', abyssPlay: 'プレイ', abyssWatch: 'デモを見る',
            goal: '15分間生き延びよう。侵攻のたびに5体のタイタンが襲ってくる。',
            upgrade: '神レベルではカードをタップして見た目の効果を選ぼう。デモではパラディンが自動で選ぶ。',
            abyssControls: 'Abyssの操作方法',
            abyssDodge: '稲妻のように跳んで攻撃をかわす。着地すると無敵が切れる。',
            abyssSkill: 'チャージが完了したら光を放とう。分身がいっしょに戦い、敵の中で爆発する。',
            status: 'メンテナンス中',
            title: mode => mode + 'はメンテナンス中です',
            message: '草原のプレイ、BOSSFIGHTでの対戦、Abyssのデモをお楽しみいただけます。',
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
    globalThis.expeditionText = lang => copy[lang] || copy.es
    let selectedCard = null
    function updateTitle() {
        title.textContent = current.title(selectedCard.querySelector('.mode-name').textContent.trim())
    }
    function translate(lang) {
        current = copy[lang] || copy.es
        stage.querySelector('.mode-name').textContent = current.town
        stage.querySelector('.mode-desc').textContent = current.stage
        if (download) download.querySelector('span').textContent = current.download
        abyss.querySelector('.mode-name').textContent = I18n.t('mode.demo.name') + ' · Abyss'
        abyss.querySelector('.mode-desc').textContent = current.abyss
        for (const card of cards) setLabel(card.querySelector('.mode-desc'), current.status)
        if (selectedCard) updateTitle()
        document.getElementById('maintenance-message').textContent = current.message
        close.textContent = current.close
        back.textContent = current.back
        document.getElementById('lobby-master-xp').setAttribute('aria-label', current.xp)

        document.getElementById('abyss-goal').textContent = current.goal
        document.getElementById('abyss-upgrade').textContent = current.upgrade
        setLabel(abyssPlay, current.abyssPlay)
        setLabel(abyssWatch, current.abyssWatch)
        abyssPlay.title = current.manual
        abyssWatch.title = current.auto

        config.querySelector('h2').textContent = current.heading
        const subtitle = config.querySelector('p')
        setLabel(subtitle, current.subtitle)
        subtitle.querySelector('strong').textContent = current.difficulty
        const watch = config.querySelector('[data-mode="berserker-auto"]')
        setLabel(play, current.play)
        setLabel(watch, current.watch)
        play.title = current.manual
        watch.title = current.auto

        updateControls(document.body.classList.contains('abyss-open'))
    }
    function updateControls(isAbyss) {
        controls.setAttribute('aria-label', isAbyss ? current.abyssControls : current.controls)
        controls.querySelector('span.bers-touch').textContent = current.drag
        controls.querySelector('dt:last-of-type kbd').textContent = current.space
        const [dodgeButton, skillButton] = controls.querySelectorAll('svg.bers-touch')
        dodgeButton.setAttribute('aria-label', current.dodgeButton)
        skillButton.setAttribute('aria-label', current.skillButton)
        const [move, dodge, skill] = controls.querySelectorAll('dd')
        move.textContent = current.move
        dodge.textContent = isAbyss ? current.abyssDodge : current.dodge
        skill.textContent = isAbyss ? current.abyssSkill : current.skill
    }
    if (typeof I18n !== 'undefined') {
        translate(I18n.lang)
        I18n.onChange?.(translate)
    }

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
        }
    }, true)
})()
