"use strict";

const TitanMastery = (() => {
    const rules = Object.freeze({ max: 1000, base: 200, k: 4, pow: 0.75, afk: 0.33 });
    function need(lv) {
        return Math.round((rules.base + rules.k * lv ** rules.pow) / 10) * 10;
    }
    function restore(saved) {
        const data = saved && typeof saved === 'object' ? saved : {};
        const level = 'lv' in data ? Number(data.lv) : 1;
        const points = 'xp' in data ? Number(data.xp) : 0;
        const lv = Math.min(rules.max, Math.max(1, Math.floor(level || 1)));
        const xp = lv >= rules.max ? 0 : Math.min(need(lv) - 1, Math.max(0, points || 0));
        return { lv, xp };
    }

    function award(progress, amount, afk) {
        if (!Number.isFinite(amount) || amount <= 0 || progress.lv >= rules.max)
            return 0;
        const before = progress.lv;
        progress.xp += amount * (afk ? rules.afk : 1);
        while (progress.lv < rules.max && progress.xp >= need(progress.lv)) {
            progress.xp -= need(progress.lv);
            progress.lv++;
        }
        if (progress.lv >= rules.max)
            progress.xp = 0;
        return progress.lv - before;
    }
    return { rules, need, restore, award };
})();
