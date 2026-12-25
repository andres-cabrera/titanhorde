// La plaza usa su propio reloj. Las charlas no consumen azar del combate.
globalThis.TownDialogue = (() => {
    'use strict'
    const index = { es: 0, en: 1, pt: 2, fr: 3, ja: 4 }
    const say = (lang, lines) => lines[index[lang] ?? 0]
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

    // Una voz por vecino. El portal está al norte de la plaza.
    const greetings = {
        phoenix:['¿Viste las alas? Mirá esto.','Seen the wings? Watch this.','Viu as asas? Olha só.','Tu as vu les ailes ? Regarde !','翼は見たか？ そら！'],
        engraver:['¡El Fénix lleva oro en los guantes!', 'Gold on the Phoenix gauntlets!', 'Ouro nas luvas da Fênix!', 'Les gants du Phénix sont en or !','フェニックスの籠手は金だ！'],
        tailor:['¡Quiero ser su amiga! ¿Me presentás?', 'I want to be his friend! Introduce us?', 'Quero ser amiga dele! Me apresenta?', 'Je veux être son amie ! Tu me présentes ?', '友達になりたい！ 紹介して！'],
        guard: ['Por acá se va al duelo.', 'This way to the duel.', 'Por aqui se vai ao duelo.', 'Par ici pour le duel.', '決闘ならこちらだ。'],
        sentry: ['En el portal podés elegir ABYSS.', 'Choose ABYSS at the portal.', 'Escolha ABYSS no portal.', 'Choisis ABYSS au portail.', '門でABYSSを選べるよ。'],
        baker: ['¡Llevás migas en la capa!', 'Crumbs on your cloak!', 'Tem migalhas na sua capa!', 'Des miettes sur ta cape !', 'マントにパンくずが！'],
        herbalist: ['Frotá esta hoja. ¿Sentís la menta?', 'Rub this leaf. Smell the mint?', 'Esfregue a folha. Sentiu a hortelã?', 'Frotte la feuille. Ça sent la menthe !', '葉をこすって。ミントの香りだよ。'],
        weaver: ['¡Esa capa pide un remiendo!', 'That cloak needs a patch!', 'Essa capa pede um remendo!', 'Ta cape a besoin d’une pièce !', 'マントを繕ってあげようか？'],
        child: ['¿Una carrera hasta el pozo?', 'Race you to the well!', 'Uma corrida até o poço?', 'On fait la course au puits ?', '井戸まで競争しよう！'],
        merchant: ['¡Al portal, por el camino de arriba!', 'Take the upper road to the portal!', 'O caminho de cima leva ao portal!', 'En haut, c’est le portail !', '上の道を行けば門だよ！'],
        apprentice: ['¿Me enseñás a esquivar?', 'Teach me to dodge?', 'Me ensina a esquivar?', 'Tu m’apprends à esquiver ?', '身のかわし方を教えて！'],
        villager: ['¿También te siguió el gato?', 'Did the cat follow you too?', 'O gato também seguiu você?', 'Le chat te suit aussi ?', '君も猫についてこられた？'],
        smith: ['Esa hebilla suena floja.', 'That buckle sounds loose.', 'Essa fivela parece solta.', 'Cette boucle a du jeu.', '留め具が緩んでるぞ。'],
        courier: ['¡Permiso, que se me hace tarde!', 'Coming through! I’m late!', 'Com licença, estou atrasado!', 'Pardon, je suis en retard !', '通して！ 遅れちゃう！'],
        farmer: ['¡Ojo con los brotes de la huerta!', 'Mind the seedlings!', 'Cuidado com os brotos!', 'Attention aux jeunes pousses !', '畑の芽を踏まないでね！'],
        ranger: ['Por el sur llegás a Praderas.', 'Head south for the Meadows.', 'Ao sul ficam as Pradarias.', 'Au sud, les Prairies.', 'みなみに進むと草原だよ。'],
        cat: ['Mrrr… ¡miau!', 'Prrr… meow!', 'Rrrr… miau!', 'Rrrr… miaou !', 'ゴロゴロ…にゃあ！']
    }
    const reactions = {
        wings: ['¿Cómo hacés para doblar las alas?', 'How do you fold those wings?', 'Como você dobra as asas?', 'Comment tu replies tes ailes ?', '翼はどうやって畳むの？'],
        feather: ['¡Una pluma de esas y te hago un gorro!', 'One feather and I’ll make you a hat!', 'Com uma pena faço um chapéu!', 'Une plume et je te fais un chapeau !', 'その羽で帽子を作れるよ！'],
        gust: ['¡Cuidado con esas alas y mi puesto!', 'Mind my stall with those wings!', 'Cuidado com as asas na minha banca!', 'Attention à mon étal avec ces ailes !', '翼が店に当たりそうだよ！'],
        shine: ['¡Cómo brilla esa armadura!', 'That armor shines!', 'Que armadura brilhante!', 'Quelle armure étincelante !', 'ぴかぴかの鎧だね！'],
        flight: ['¡Con esas alas llegaría a tiempo!', 'With those wings I’d be on time!', 'Com essas asas eu chegaria a tempo!', 'Avec ces ailes, je serais à l’heure !', 'その翼があれば間に合うのに！'],
        armor: ['¡Me veo en tu armadura!', 'I can see myself in your armor!', 'Me vejo na sua armadura!', 'Je me vois dans ton armure !', '鎧に顔が映ってる！'],
        polish: ['¿Con qué pulís esas placas?', 'What do you polish those plates with?', 'Como você lustra essas placas?', 'Comment tu polis ces plaques ?', 'その鎧は何で磨いたんだ？']
    }
    function greeting(p, eq) {
        const role = p.role
        // Los vecinos que dan indicaciones las mantienen con cualquier equipo.
        if (eq.wings) {
            if (role === 'courier') return reactions.flight
            if (role === 'weaver') return reactions.feather
            if (role === 'child' || role === 'apprentice') return reactions.wings
        }
        if (eq.stage >= 2) {
            if (role === 'smith' || role === 'apprentice') return reactions.polish
            if (role === 'child' || role === 'villager') return reactions.armor
        }
        return greetings[role] || greetings.villager
    }
    function greet(lang, p, eq = {}) {
        return say(lang, greeting(p, eq))
    }

    const opening = ['child', 'weaver',
        ['¿Ya puedo correr?', 'Can I run now?', 'Já posso correr?', 'Je peux courir ?', 'もう走っていい？'],
        ['¡Listo el remiendo!', 'All patched up!', 'Remendo pronto!', 'Ça y est, c’est recousu !', '縫い終わったよ！']]
    const chats = [
        ['baker', 'cat',
            ['¿Otra vez vos?', 'You again?', 'Você de novo?', 'Encore toi ?', 'また来たの？'],
            ['¡Miau!', 'Meow!', 'Miau!', 'Miaou !', 'にゃー！']],
        ['guard', 'sentry',
            ['¿Te toca la ronda?', 'Your turn on patrol?', 'Sua vez na ronda?', 'À toi la ronde ?', '見回りの番か？'],
            ['Después del relevo.', 'After the watch changes.', 'Depois da troca.', 'Après la relève.', '交代してからだ。']],
        ['farmer', 'villager',
            ['¿Qué tal los tomates?', 'How are the tomatoes?', 'E os tomates?', 'Et les tomates ?', 'トマトはどう？'],
            ['¡Uno pesa medio kilo!', 'One weighs a whole pound!', 'Um pesa meio quilo!', 'Un demi-kilo, celui-là !', '一つで五百グラム！']],
        ['merchant', 'baker',
            ['¿Queda pan?', 'Any bread left?', 'Sobrou pão?', 'Il reste du pain ?', 'パンはまだある？'],
            ['¡Recién sacado!', 'Fresh from the oven!', 'Saiu agora!', 'Tout juste sorti du four !', '焼きたてだよ！']],
        ['ranger', 'courier',
            ['¿Hay cartas para mí?', 'Any letters for me?', 'Alguma carta pra mim?', 'Du courrier pour moi ?', '手紙は届いた？'],
            ['¡Hoy te llegaron dos!', 'Two for you today!', 'Hoje chegaram duas!', 'Deux aujourd’hui !', '今日は二通だよ！']],
        ['weaver', 'child',
            ['¿Y ese agujero?', 'Another hole?', 'Outro furo?', 'Encore un trou ?', 'また穴が？'],
            ['¡Estaba ahí antes!', 'It was already there!', 'Já estava aí!', 'Il était déjà là !', '前からあったよ！']],
        ['herbalist', 'merchant',
            ['¿Trajiste semillas?', 'Got the seeds?', 'Trouxe as sementes?', 'Tu as les graines ?', '種を持ってきた？'],
            ['¡Dos bolsitas!', 'Two little bags!', 'Dois saquinhos!', 'Deux sachets !', '二袋あるよ！']],
        ['apprentice', 'guard',
            ['¿Así va el escudo?', 'Shield like this?', 'Escudo assim?', 'Le bouclier comme ça ?', '盾はこう？'],
            ['Un poquito más alto.', 'A little higher.', 'Um pouco mais alto.', 'Un peu plus haut.', 'もう少し上だ。']]
    ]
    const calls = {
        baker: ['¡Pan calentito!', 'Hot bread!', 'Pão quentinho!', 'Pain tout chaud !', '焼きたてのパンだよ！'],
        courier: ['¡Permiso!', 'Coming through!', 'Com licença!', 'Pardon !', '通して！'],
        smith: ['¿Dónde dejé las pinzas?', 'Where are my tongs?', 'Cadê a tenaz?', 'Où est ma pince ?', 'やっとこはどこだ？'],
        merchant: ['¡Pasen y vean!', 'Come have a look!', 'Venham ver!', 'Approchez !', 'いらっしゃい！'],
        herbalist: ['¡Qué aroma a menta!', 'That mint smells lovely!', 'Que cheiro de hortelã!', 'Ça sent bon la menthe !', 'ミントのいい香り！'],
        child: ['¡A que no me alcanzás!', 'Catch me if you can!', 'Duvido que me pegue!', 'Attrape-moi si tu peux !', '追いつけるかな！'],
        cat: ['Mrrr…', 'Prrr…', 'Rrrr…', 'Rrrr…', 'ゴロゴロ…']
    }
    const callers = Object.keys(calls)
    const scenes = new WeakMap()
    const show = [
        ['engraver',['¡Esas hombreras del Fénix arden!', 'Those Phoenix pauldrons are on fire!', 'As ombreiras da Fênix estão em chamas!', 'Les épaulières du Phénix flambent !','フェニックスの肩当てが燃えてる！']],
        ['phoenix',['Eso es sin desplegar las alas…', 'And my wings are still folded…', 'E nem abri as asas ainda…', 'Et mes ailes sont encore repliées…','まだ翼を広げてないぞ…']],
        ['tailor',['¡Qué peto! ¿Querés ser mi amigo?', 'What a breastplate! Can we be friends?', 'Que peitoral! Vamos ser amigos?', 'Quel plastron ! On devient amis ?', 'すてきな胸当て！ 友達になろうよ！']],
        ['engraver',['¡Yo también! Te pulo los guanteletes.', 'Me too! I’ll polish your gauntlets.', 'Eu também! Vou polir suas manoplas.', 'Moi aussi ! Je polirai tes gantelets.', '僕も！ 籠手を磨くよ！']],
        ['phoenix',['¡Hecho! Hay lugar para dos bajo el ala.', 'Deal! Room for two under my wing.', 'Fechado! Cabem dois sob a minha asa.', 'Marché conclu ! À deux sous mon aile !','よし！ 翼の下に二人入れるぞ！']]
    ]
    function ambient(lang, model, eq = {}) {
        const { time, player, people } = model
        const find = role => people.find(p => p.role === role)
        const close = p => p && distance(player, p) < 108
        const bubble = (person, line) => ({ person, text: say(lang, line) })
        const beat=(time % 38)-8
        if(beat>=0 && beat<15 && distance(player,find('phoenix'))<78) {
            const [role,lines]=show[Math.floor(beat/3)]
            const actor=find(role)
            if(close(actor))return beat%3<2.7 ? bubble(actor,lines) : null
        }
        // El chico se queda quieto cinco segundos junto a la tejedora.
        if (time < 5) {
            const turn = time < 2.5 ? 0 : 1
            const p = find(opening[turn])
            if (close(p)) return bubble(p, opening[turn + 2])
        }
        let s = scenes.get(model)
        if (!s) {
            s = { next: 0, chat: 0, call: 0, turn: 0, greeted: null }
            scenes.set(model, s)
        }
        if (s.greeted && distance(s.greeted, player) > 34) s.greeted = null
        if (s.speaker && time < s.until && close(s.speaker)) return bubble(s.speaker, s.line)
        function speak(p, lines, pause) {
            s.speaker = p
            s.line = lines
            s.until = time + 2.45
            s.next = s.until + pause
            return bubble(p, lines)
        }
        if (s.reply) {
            const { person, line } = s.reply
            s.reply = null
            if (close(person) && distance(person, s.speaker) < 49) return speak(person, line, 1.8)
        }
        const near = model.nearest(21)
        if (near && !s.greeted) {
            s.greeted = near
            // El mercader cruza la plaza muy pronto. Al hablarle en persona
            // sigue indicando el portal, incluso si ya reaccionó al equipo.
            if (near.role === 'merchant') {
                if (eq.wings) return speak(near, reactions.gust, 2)
                if (eq.stage >= 2) return speak(near, reactions.shine, 2)
            }
            return speak(near, greeting(near, eq), 2)
        }
        if (time < s.next) return null
        // Alternar pregones y diálogos. Solo intercambian frases los vecinos
        // que siguen a distancia de hablarse al llegar el turno de responder.
        if (s.turn++ % 2 === 0) {
            for (let i = 0; i < chats.length; i++) {
                const slot = (s.chat + i) % chats.length
                const [a, b, ask, answer] = chats[slot]
                const first = find(a), second = find(b)
                if (!close(first) || !close(second) || distance(first, second) > 38) continue
                s.chat = (slot + 1) % chats.length
                s.reply = { person: second, line: answer }
                return speak(first, ask, 0)
            }
        }
        for (let i = 0; i < callers.length; i++) {
            const slot = (s.call + i) % callers.length
            const p = find(callers[slot])
            if (!close(p)) continue
            s.call = (slot + 1) % callers.length
            return speak(p, calls[p.role], 2.4)
        }
        s.next = time + 2
        return null
    }
    return { ambient, greet }
})()
