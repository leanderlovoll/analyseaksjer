// ===== TILSTAND =====
const tilstand = {
    aktivTab: 'oversikt',
    alleAksjer: ALLE_AKSJER,
    sammenligningsListe: [],
};

// ===== HJELPEFUNKSJONER =====
function formaterTall(verdi, type) {
    if (verdi === null || verdi === undefined) return '-';
    const formatter = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 2 });
    switch (type) {
        case 'kurs':
            return new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(verdi);
        case 'prosent':
            return (verdi * 100).toFixed(1) + '%';
        case 'ratio':
            return formatter.format(verdi);
        case 'mrd':
            if (verdi >= 1e9) return formatter.format(verdi / 1e9) + ' mrd';
            if (verdi >= 1e6) return formatter.format(verdi / 1e6) + ' mill';
            return formatter.format(verdi);
        case 'tekst':
            return verdi || '-';
        case 'score':
            return verdi.toFixed(1);
        default:
            return formatter.format(verdi);
    }
}

// ===== NAVIGASJON =====
function byttTab(tabNavn) {
    tilstand.aktivTab = tabNavn;
    document.querySelectorAll('.visning').forEach(v => v.classList.remove('aktiv'));
    document.querySelectorAll('.tab-knapp').forEach(k => k.classList.remove('aktiv'));
    document.getElementById('visning-' + tabNavn).classList.add('aktiv');
    document.querySelector('[data-tab="' + tabNavn + '"]').classList.add('aktiv');
}

// ===== OVERSIKT =====
let sortering = { kolonne: 'markedsverdi', retning: 'desc' };
let filtrerteAksjer = [];

function lastAksjeoversikt() {
    const sektorFilter = document.getElementById('sektor-filter').value;
    let aksjer = tilstand.alleAksjer;
    if (sektorFilter) {
        aksjer = aksjer.filter(a => a.sektor === sektorFilter);
    }
    filtrerteAksjer = [...aksjer];
    filtrerPaaTekst();
}

function renderTabell(aksjer) {
    const tbody = document.getElementById('aksje-tbody');
    if (aksjer.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text-secondary)">Ingen aksjer funnet</td></tr>';
        return;
    }
    tbody.innerHTML = aksjer.map(a => {
        const erLagtTil = tilstand.sammenligningsListe.includes(a.ticker);
        return '<tr>' +
            '<td><strong>' + a.ticker.replace('.OL', '') + '</strong></td>' +
            '<td>' + a.navn + '</td>' +
            '<td><span style="color:var(--text-secondary)">' + a.sektor + '</span></td>' +
            '<td class="tall">' + formaterTall(a.kurs, 'kurs') + '</td>' +
            '<td class="tall">' + formaterTall(a.pe, 'ratio') + '</td>' +
            '<td class="tall">' + (a.dividendeYield != null ? formaterTall(a.dividendeYield, 'prosent') : '-') + '</td>' +
            '<td class="tall">' + (a.roe != null ? formaterTall(a.roe, 'prosent') : '-') + '</td>' +
            '<td class="tall">' + formaterTall(a.markedsverdi, 'mrd') + '</td>' +
            '<td class="handling-kolonne"><button class="sammenlign-rad-knapp ' + (erLagtTil ? 'lagt-til' : '') +
            '" data-ticker="' + a.ticker + '" onclick="toggleSammenligning(\'' + a.ticker + '\')">' +
            (erLagtTil ? '&#10003;' : '+') + '</button></td></tr>';
    }).join('');
}

function sorterTabell(kolonne) {
    if (sortering.kolonne === kolonne) {
        sortering.retning = sortering.retning === 'asc' ? 'desc' : 'asc';
    } else {
        sortering.kolonne = kolonne;
        sortering.retning = ['ticker', 'navn', 'sektor'].includes(kolonne) ? 'asc' : 'desc';
    }
    oppdaterSorteringsUI();
    filtrerteAksjer.sort((a, b) => {
        let va = a[kolonne], vb = b[kolonne];
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (typeof va === 'string') { va = va.toLowerCase(); vb = vb.toLowerCase(); }
        let r = va < vb ? -1 : va > vb ? 1 : 0;
        return sortering.retning === 'desc' ? -r : r;
    });
    renderTabell(filtrerteAksjer);
}

function oppdaterSorteringsUI() {
    document.querySelectorAll('#aksje-tabell th.sorterbar').forEach(th => {
        th.classList.remove('aktiv-sort', 'sort-asc', 'sort-desc');
        if (th.dataset.kolonne === sortering.kolonne) {
            th.classList.add('aktiv-sort', 'sort-' + sortering.retning);
        }
    });
}

function filtrerPaaTekst() {
    const soketekst = document.getElementById('sok-input').value.toLowerCase().trim();
    const sektorFilter = document.getElementById('sektor-filter').value;
    let aksjer = tilstand.alleAksjer;
    if (sektorFilter) aksjer = aksjer.filter(a => a.sektor === sektorFilter);
    if (soketekst) {
        aksjer = aksjer.filter(a =>
            a.navn.toLowerCase().includes(soketekst) || a.ticker.toLowerCase().includes(soketekst)
        );
    }
    filtrerteAksjer = [...aksjer];
    if (sortering.kolonne) {
        filtrerteAksjer.sort((a, b) => {
            let va = a[sortering.kolonne], vb = b[sortering.kolonne];
            if (va === null || va === undefined) return 1;
            if (vb === null || vb === undefined) return -1;
            if (typeof va === 'string') { va = va.toLowerCase(); vb = vb.toLowerCase(); }
            let r = va < vb ? -1 : va > vb ? 1 : 0;
            return sortering.retning === 'desc' ? -r : r;
        });
    }
    renderTabell(filtrerteAksjer);
}

function toggleSammenligning(ticker) {
    if (tilstand.sammenligningsListe.includes(ticker)) {
        tilstand.sammenligningsListe = tilstand.sammenligningsListe.filter(t => t !== ticker);
    } else if (tilstand.sammenligningsListe.length < 5) {
        tilstand.sammenligningsListe.push(ticker);
    }
    oppdaterSammenligningUI();
    oppdaterSammenligningKnapper();
}

function oppdaterSammenligningKnapper() {
    document.querySelectorAll('.sammenlign-rad-knapp').forEach(k => {
        const t = k.dataset.ticker;
        if (tilstand.sammenligningsListe.includes(t)) {
            k.classList.add('lagt-til'); k.innerHTML = '&#10003;';
        } else {
            k.classList.remove('lagt-til'); k.textContent = '+';
        }
    });
}

// ===== RANGERING =====
const NOKKELTAL_DEF = [
    { id: 'dividendeYield', navn: 'Direkteavkastning', retning: 1, format: 'prosent' },
    { id: 'pe', navn: 'P/E-forhold', retning: -1, format: 'ratio' },
    { id: 'forwardPe', navn: 'Forward P/E', retning: -1, format: 'ratio' },
    { id: 'roe', navn: 'Egenkapitalavkastning (ROE)', retning: 1, format: 'prosent' },
    { id: 'eps', navn: 'Fortjeneste per aksje (EPS)', retning: 1, format: 'kurs' },
    { id: 'prisPerBok', navn: 'Pris/Bok (P/B)', retning: -1, format: 'ratio' },
    { id: 'beta', navn: 'Beta (risiko)', retning: -1, format: 'ratio' },
    { id: 'inntektsVekst', navn: 'Inntektsvekst', retning: 1, format: 'prosent' },
    { id: 'bruttoMargin', navn: 'Bruttomargin', retning: 1, format: 'prosent' },
    { id: 'markedsverdi', navn: 'Markedsverdi', retning: 1, format: 'mrd' },
    { id: 'dividendePerAksje', navn: 'Utbytte per aksje', retning: 1, format: 'kurs' },
    { id: 'utbetalingsgrad', navn: 'Utbetalingsgrad', retning: -1, format: 'prosent' },
    { id: 'gjeldTilEk', navn: 'Gjeld/Egenkapital', retning: -1, format: 'ratio' },
];
let valgteNokkeltal = {};

function initRangering() {
    const container = document.getElementById('nokkeltal-velger');
    container.innerHTML = NOKKELTAL_DEF.map(d => {
        const rtekst = d.retning > 0 ? '\u2191 H\u00f8yere er bedre' : '\u2193 Lavere er bedre';
        const rkl = d.retning > 0 ? 'hoey' : 'lav';
        return '<div class="nokkeltal-item" data-id="' + d.id + '" onclick="toggleNokkeltal(\'' + d.id + '\')">' +
            '<input type="checkbox" id="nok-' + d.id + '">' +
            '<span class="nokkeltal-label">' + d.navn + '</span>' +
            '<button class="retning-toggle ' + rkl + '" data-id="' + d.id +
            '" onclick="event.stopPropagation();byttRetning(\'' + d.id + '\')">' + rtekst + '</button></div>';
    }).join('');
    NOKKELTAL_DEF.forEach(d => { valgteNokkeltal[d.id] = { valgt: false, retning: d.retning }; });
    document.getElementById('ranger-knapp').addEventListener('click', utfoerRangering);
}

function toggleNokkeltal(id) {
    const item = document.querySelector('.nokkeltal-item[data-id="' + id + '"]');
    const cb = document.getElementById('nok-' + id);
    valgteNokkeltal[id].valgt = !valgteNokkeltal[id].valgt;
    cb.checked = valgteNokkeltal[id].valgt;
    item.classList.toggle('valgt', valgteNokkeltal[id].valgt);
}

function byttRetning(id) {
    valgteNokkeltal[id].retning *= -1;
    const knapp = document.querySelector('.retning-toggle[data-id="' + id + '"]');
    if (valgteNokkeltal[id].retning > 0) {
        knapp.textContent = '\u2191 H\u00f8yere er bedre'; knapp.className = 'retning-toggle hoey';
    } else {
        knapp.textContent = '\u2193 Lavere er bedre'; knapp.className = 'retning-toggle lav';
    }
}

function utfoerRangering() {
    const valgte = Object.entries(valgteNokkeltal).filter(([_, v]) => v.valgt).map(([id]) => id);
    if (valgte.length === 0) { alert('Velg minst ett n\u00f8kkeltall.'); return; }
    const vekter = {};
    valgte.forEach(id => { vekter[id] = valgteNokkeltal[id].retning; });
    const sektorV = document.getElementById('rangering-sektor').value;
    let aksjer = tilstand.alleAksjer;
    if (sektorV) aksjer = aksjer.filter(a => a.sektor === sektorV);

    const medData = []; const utenData = [];
    aksjer.forEach(a => {
        if (valgte.every(n => a[n] != null)) medData.push({...a});
        else utenData.push(a);
    });

    if (medData.length === 0) {
        alert('Ingen aksjer har data for alle valgte n\u00f8kkeltall.'); return;
    }

    valgte.forEach(n => {
        const verdier = medData.map(a => a[n]);
        const minV = Math.min(...verdier), maxV = Math.max(...verdier);
        const spenn = maxV !== minV ? maxV - minV : 1;
        medData.forEach(a => {
            let norm = (a[n] - minV) / spenn * 100;
            if (vekter[n] < 0) norm = 100 - norm;
            a['_' + n + '_score'] = Math.round(norm * 10) / 10;
        });
    });
    medData.forEach(a => {
        const total = valgte.reduce((s, n) => s + (a['_' + n + '_score'] || 0), 0);
        a.totalScore = Math.round(total / valgte.length * 10) / 10;
    });
    medData.sort((a, b) => b.totalScore - a.totalScore);
    medData.forEach((a, i) => { a.rang = i + 1; });

    visRangeringResultat(medData, valgte, utenData.length);
}

function visRangeringResultat(aksjer, valgte, ekskludert) {
    const container = document.getElementById('rangering-resultat');
    const info = document.getElementById('rangering-info');
    const thead = document.getElementById('rangering-thead-rad');
    const tbody = document.getElementById('rangering-tbody');
    container.classList.remove('skjult');
    info.textContent = aksjer.length + ' aksjer rangert' + (ekskludert > 0 ? ' (' + ekskludert + ' ekskludert pga. manglende data)' : '');
    let hdr = '<th>Rang</th><th>Ticker</th><th>Navn</th><th class="tall">Poeng</th>';
    valgte.forEach(id => {
        const d = NOKKELTAL_DEF.find(x => x.id === id);
        hdr += '<th class="tall">' + (d ? d.navn : id) + '</th>';
    });
    thead.innerHTML = hdr;
    tbody.innerHTML = aksjer.map(a => {
        const sc = a.totalScore >= 70 ? 'var(--accent-groenn)' : a.totalScore >= 40 ? 'var(--accent-gul)' : 'var(--accent-roed)';
        const bw = Math.max(a.totalScore, 2);
        let r = '<td><strong>#' + a.rang + '</strong></td><td>' + a.ticker.replace('.OL','') +
            '</td><td>' + a.navn + '</td><td class="tall">' + formaterTall(a.totalScore, 'score') +
            '<div class="score-bar-container"><div class="score-bar" style="width:' + bw + '%;background:' + sc + '"></div></div></td>';
        valgte.forEach(id => {
            const d = NOKKELTAL_DEF.find(x => x.id === id);
            r += '<td class="tall">' + formaterTall(a[id], d ? d.format : 'ratio') + '</td>';
        });
        return '<tr>' + r + '</tr>';
    }).join('');
}

// ===== SAMMENLIGNING =====
const SAMM_FELTER = [
    { id: 'kurs', navn: 'Kurs', format: 'kurs', retning: 0 },
    { id: 'markedsverdi', navn: 'Markedsverdi', format: 'mrd', retning: 1 },
    { id: 'pe', navn: 'P/E', format: 'ratio', retning: -1 },
    { id: 'forwardPe', navn: 'Forward P/E', format: 'ratio', retning: -1 },
    { id: 'dividendeYield', navn: 'Direkteavkastning', format: 'prosent', retning: 1 },
    { id: 'eps', navn: 'EPS', format: 'kurs', retning: 1 },
    { id: 'roe', navn: 'ROE', format: 'prosent', retning: 1 },
    { id: 'prisPerBok', navn: 'Pris/Bok', format: 'ratio', retning: -1 },
    { id: 'beta', navn: 'Beta', format: 'ratio', retning: -1 },
    { id: 'inntektsVekst', navn: 'Inntektsvekst', format: 'prosent', retning: 1 },
    { id: 'bruttoMargin', navn: 'Bruttomargin', format: 'prosent', retning: 1 },
    { id: 'dividendePerAksje', navn: 'Utbytte/aksje', format: 'kurs', retning: 1 },
    { id: 'utbetalingsgrad', navn: 'Utbetalingsgrad', format: 'prosent', retning: 0 },
    { id: 'exDividendeDato', navn: 'Ex-utbytte dato', format: 'tekst', retning: 0 },
    { id: 'gjeldTilEk', navn: 'Gjeld/EK', format: 'ratio', retning: -1 },
    { id: 'femtiToUkerHoey', navn: '52-ukers h\u00f8y', format: 'kurs', retning: 0 },
    { id: 'femtiToUkerLav', navn: '52-ukers lav', format: 'kurs', retning: 0 },
];

function initSammenligning() {
    const sokInput = document.getElementById('sammenligning-sok');
    let timer;
    sokInput.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => visSokForslag(sokInput.value), 200);
    });
    sokInput.addEventListener('focus', () => { if (sokInput.value.trim()) visSokForslag(sokInput.value); });
    document.addEventListener('click', e => {
        if (!e.target.closest('.sammenligning-sok-container')) skjulForslag();
    });
    document.getElementById('sammenlign-knapp').addEventListener('click', utfoerSammenligning);
}

function visSokForslag(tekst) {
    const container = document.getElementById('sammenligning-forslag');
    const s = tekst.toLowerCase().trim();
    if (!s) { skjulForslag(); return; }
    const treff = tilstand.alleAksjer.filter(a =>
        !tilstand.sammenligningsListe.includes(a.ticker) &&
        (a.navn.toLowerCase().includes(s) || a.ticker.toLowerCase().includes(s))
    ).slice(0, 8);
    if (!treff.length) { container.classList.add('skjult'); return; }
    container.innerHTML = treff.map(a =>
        '<div class="forslag-item" onclick="velgFraForslag(\'' + a.ticker + '\')">' +
        '<span>' + a.navn + '</span><span class="ticker">' + a.ticker.replace('.OL','') + '</span></div>'
    ).join('');
    container.classList.remove('skjult');
}

function skjulForslag() { document.getElementById('sammenligning-forslag').classList.add('skjult'); }

function velgFraForslag(ticker) {
    toggleSammenligning(ticker);
    document.getElementById('sammenligning-sok').value = '';
    skjulForslag();
}

function oppdaterSammenligningUI() {
    const container = document.getElementById('valgte-aksjer');
    const knapp = document.getElementById('sammenlign-knapp');
    container.innerHTML = tilstand.sammenligningsListe.map(ticker => {
        const a = tilstand.alleAksjer.find(x => x.ticker === ticker);
        return '<div class="chip"><span>' + (a ? a.navn : ticker) +
            '</span><button class="chip-fjern" onclick="toggleSammenligning(\'' + ticker + '\')">&times;</button></div>';
    }).join('');
    knapp.disabled = tilstand.sammenligningsListe.length < 2;
}

function utfoerSammenligning() {
    if (tilstand.sammenligningsListe.length < 2) return;
    const aksjer = tilstand.sammenligningsListe.map(t => tilstand.alleAksjer.find(a => a.ticker === t)).filter(Boolean);
    visSammenligningResultat(aksjer);
}

function visSammenligningResultat(aksjer) {
    const res = document.getElementById('sammenligning-resultat');
    const kort = document.getElementById('sammenligning-kort-container');
    res.classList.remove('skjult');
    const beste = {}, darligste = {};
    SAMM_FELTER.forEach(f => {
        if (f.retning === 0) return;
        const v = aksjer.map(a => ({ ticker: a.ticker, verdi: a[f.id] })).filter(x => x.verdi != null);
        if (v.length < 2) return;
        v.sort((a, b) => a.verdi - b.verdi);
        if (f.retning > 0) { beste[f.id] = v[v.length-1].ticker; darligste[f.id] = v[0].ticker; }
        else { beste[f.id] = v[0].ticker; darligste[f.id] = v[v.length-1].ticker; }
    });
    kort.innerHTML = aksjer.map(a => {
        const rader = SAMM_FELTER.map(f => {
            let kl = '';
            if (beste[f.id] === a.ticker) kl = 'beste-verdi';
            else if (darligste[f.id] === a.ticker) kl = 'darligste-verdi';
            return '<div class="sammenligning-rad"><span class="etikett">' + f.navn +
                '</span><span class="verdi ' + kl + '">' + formaterTall(a[f.id], f.format) + '</span></div>';
        }).join('');
        return '<div class="sammenligning-kort"><div class="sammenligning-kort-header"><h3>' + a.navn +
            '</h3><span class="ticker-label">' + a.ticker.replace('.OL','') + ' \u00B7 ' + a.sektor +
            '</span><div class="kurs-stor">' + formaterTall(a.kurs, 'kurs') + ' NOK</div></div>' + rader + '</div>';
    }).join('');

    document.getElementById('anbefaling-container').innerHTML = lagAnbefaling(aksjer, beste, darligste);
}

// ===== ANBEFALINGSMOTOR =====
function lagAnbefaling(aksjer, beste, darligste) {
    if (aksjer.length < 2) return '';

    const scoreFelter = SAMM_FELTER.filter(f => f.retning !== 0);

    const poeng = aksjer.map(a => {
        let antallBest = 0, antallDarligst = 0;
        const styrker = [], svakheter = [];
        scoreFelter.forEach(f => {
            if (a[f.id] == null) return;
            if (beste[f.id] === a.ticker) {
                antallBest++;
                styrker.push({ felt: f, verdi: a[f.id] });
            }
            if (darligste[f.id] === a.ticker) {
                antallDarligst++;
                svakheter.push({ felt: f, verdi: a[f.id] });
            }
        });
        return { aksje: a, antallBest, antallDarligst, styrker, svakheter, score: antallBest - antallDarligst };
    });

    poeng.sort((a, b) => b.score - a.score);
    const vinner = poeng[0];

    function fmtV(felt, verdi) {
        return formaterTall(verdi, felt.format);
    }

    let html = '<div class="anbefaling-boks">';
    html += '<h3>Analyse og anbefaling</h3>';

    html += '<div class="anbefaling-vinner">' + vinner.aksje.navn + ' scorer best totalt (' +
        vinner.antallBest + ' av ' + scoreFelter.length + ' n\u00f8kkeltall med best verdi)</div>';

    poeng.forEach(p => {
        html += '<div class="anbefaling-aksje">';
        html += '<h4>' + p.aksje.navn + ' (' + p.aksje.ticker.replace('.OL','') + ')</h4>';

        if (p.styrker.length > 0) {
            p.styrker.forEach(s => {
                const retTekst = s.felt.retning > 0 ? 'h\u00f8yest' : 'lavest';
                html += '<div class="anbefaling-punkt styrke">Best p\u00e5 ' + s.felt.navn.toLowerCase() +
                    ': ' + fmtV(s.felt, s.verdi) + ' (' + retTekst + ' er best)</div>';
            });
        }
        if (p.svakheter.length > 0) {
            p.svakheter.forEach(s => {
                const retTekst = s.felt.retning > 0 ? 'lavest' : 'h\u00f8yest';
                html += '<div class="anbefaling-punkt svakhet">Svakest p\u00e5 ' + s.felt.navn.toLowerCase() +
                    ': ' + fmtV(s.felt, s.verdi) + ' (' + retTekst + ' blant de valgte)</div>';
            });
        }
        if (p.styrker.length === 0 && p.svakheter.length === 0) {
            html += '<div class="anbefaling-punkt">Midt p\u00e5 treet p\u00e5 de fleste n\u00f8kkeltall</div>';
        }
        html += '</div>';
    });

    html += '<div class="anbefaling-tekst" style="margin-top:16px;border-top:1px solid var(--border-color);padding-top:16px;">';
    if (vinner.antallBest > vinner.antallDarligst) {
        const hovedStyrker = vinner.styrker.slice(0, 3).map(s => s.felt.navn.toLowerCase()).join(', ');
        html += '<strong>Konklusjon:</strong> Basert p\u00e5 n\u00f8kkeltallene er <strong>' + vinner.aksje.navn +
            '</strong> det sterkeste valget, spesielt innen ' + hovedStyrker + '. ';
    } else {
        html += '<strong>Konklusjon:</strong> Aksjene er relativt jevne. <strong>' + vinner.aksje.navn +
            '</strong> har en liten fordel totalt sett. ';
    }

    const medUtbytte = aksjer.filter(a => a.dividendeYield != null && a.dividendeYield > 0);
    if (medUtbytte.length > 0) {
        const besteUtbytte = medUtbytte.reduce((a, b) => (a.dividendeYield || 0) > (b.dividendeYield || 0) ? a : b);
        html += 'For utbytteinvestorer er <strong>' + besteUtbytte.navn +
            '</strong> mest interessant med ' + formaterTall(besteUtbytte.dividendeYield, 'prosent') + ' dividendegrad';
        if (besteUtbytte.dividendePerAksje) {
            html += ' (' + formaterTall(besteUtbytte.dividendePerAksje, 'kurs') + ' NOK per aksje)';
        }
        html += '. ';
    }

    const medBeta = aksjer.filter(a => a.beta != null);
    if (medBeta.length >= 2) {
        const lavBeta = medBeta.reduce((a, b) => a.beta < b.beta ? a : b);
        const hoyBeta = medBeta.reduce((a, b) => a.beta > b.beta ? a : b);
        if (lavBeta.ticker !== hoyBeta.ticker) {
            html += 'Risikomessig er <strong>' + lavBeta.navn + '</strong> (beta ' +
                formaterTall(lavBeta.beta, 'ratio') + ') mer stabil enn <strong>' + hoyBeta.navn +
                '</strong> (beta ' + formaterTall(hoyBeta.beta, 'ratio') + ').';
        }
    }

    html += '</div></div>';
    return html;
}

// ===== N\u00d8KKELTALL-FORKLARINGER =====
const FORKLARINGER = [
    { tittel: 'P/E (Pris/Fortjeneste)', ikon: '\ud83d\udcca', beskrivelse: 'Pris delt p\u00e5 fortjeneste per aksje. Viser hvor mange \u00e5r det tar \u00e5 \u00abtjene inn\u00bb aksjekursen med dagens overskudd. En P/E p\u00e5 15 betyr at du betaler 15 kr for hver krone selskapet tjener.', hint: 'Lavere er ofte bedre', hintType: 'lav' },
    { tittel: 'Forward P/E', ikon: '\ud83d\udd2e', beskrivelse: 'Samme som P/E, men bruker analytikernes forventede fremtidige fortjeneste i stedet for historisk. Nyttig for \u00e5 se om markedet forventer vekst eller nedgang.', hint: 'Lavere er ofte bedre', hintType: 'lav' },
    { tittel: 'Direkteavkastning', ikon: '\ud83d\udcb0', beskrivelse: 'Hvor mye utbytte du f\u00e5r i prosent av aksjekursen. Hvis en aksje koster 100 kr og betaler 5 kr i utbytte, er direkteavkastningen 5%. H\u00f8yere betyr mer penger tilbake til deg.', hint: 'H\u00f8yere er bedre', hintType: 'hoey' },
    { tittel: 'Utbytte per aksje', ikon: '\ud83e\ude99', beskrivelse: 'Hvor mange kroner selskapet betaler i utbytte per aksje per \u00e5r. Dette er den faktiske utbetalingen du mottar som aksjon\u00e6r.', hint: 'H\u00f8yere er bedre', hintType: 'hoey' },
    { tittel: 'Utbetalingsgrad', ikon: '\ud83e\udd67', beskrivelse: 'Hvor stor andel av overskuddet som betales ut som utbytte. 50% betyr at halvparten av overskuddet g\u00e5r til aksjon\u00e6rene. For h\u00f8y (over 80-90%) kan tyde p\u00e5 at utbyttet ikke er b\u00e6rekraftig.', hint: 'Moderat er best (30-70%)', hintType: 'noytral' },
    { tittel: 'EPS (Fortjeneste per aksje)', ikon: '\ud83d\udcc8', beskrivelse: 'Hvor mye overskudd selskapet genererer per aksje du eier. H\u00f8yere EPS betyr at selskapet er mer l\u00f8nnsomt per aksje.', hint: 'H\u00f8yere er bedre', hintType: 'hoey' },
    { tittel: 'ROE (Egenkapitalavkastning)', ikon: '\ud83c\udfe6', beskrivelse: 'M\u00e5ler hvor flinke selskapet er til \u00e5 tjene penger p\u00e5 egenkapitalen (pengene de har). En ROE p\u00e5 15% betyr at selskapet tjener 15 \u00f8re for hver krone i egenkapital.', hint: 'H\u00f8yere er bedre (over 10%)', hintType: 'hoey' },
    { tittel: 'P/B (Pris/Bok)', ikon: '\ud83d\udcd5', beskrivelse: 'Aksjekursen delt p\u00e5 bokf\u00f8rt verdi per aksje. Under 1 kan bety at aksjen er billig i forhold til eiendelene. Over 3 kan bety at markedet har h\u00f8ye forventninger.', hint: 'Lavere er ofte bedre', hintType: 'lav' },
    { tittel: 'Beta', ikon: '\ud83c\udfa2', beskrivelse: 'M\u00e5ler hvor mye aksjen svinger sammenlignet med markedet. Beta 1.0 = svinger like mye som markedet. Over 1 = mer volatil. Under 1 = mer stabil. H\u00f8y beta betyr h\u00f8yere risiko, men ogs\u00e5 potensielt h\u00f8yere avkastning.', hint: 'Lavere er tryggere', hintType: 'lav' },
    { tittel: 'Markedsverdi', ikon: '\ud83c\udfe2', beskrivelse: 'Samlet verdi av alle utst\u00e5ende aksjer i selskapet. Store selskaper (over 10 mrd) er typisk tryggere og mer likvide enn sm\u00e5.', hint: 'Avhenger av strategi', hintType: 'noytral' },
    { tittel: 'Inntektsvekst', ikon: '\ud83d\ude80', beskrivelse: 'Hvor mye selskapets inntekter har vokst det siste \u00e5ret i prosent. Positiv vekst betyr at selskapet selger mer enn f\u00f8r.', hint: 'Positiv vekst er bra', hintType: 'hoey' },
    { tittel: 'Bruttomargin', ikon: '\u2702\ufe0f', beskrivelse: 'Hvor mye selskapet sitter igjen med etter varekostnader, i prosent av inntektene. H\u00f8yere margin betyr bedre l\u00f8nnsomhet p\u00e5 det de selger.', hint: 'H\u00f8yere er bedre', hintType: 'hoey' },
    { tittel: 'Gjeld/EK', ikon: '\u2696\ufe0f', beskrivelse: 'Gjeld delt p\u00e5 egenkapital. Viser hvor mye selskapet er bel\u00e5nt. En verdi p\u00e5 1 betyr like mye gjeld som egenkapital. Over 2 kan tyde p\u00e5 h\u00f8y risiko.', hint: 'Lavere er tryggere', hintType: 'lav' },
    { tittel: 'EBITDA', ikon: '\u2699\ufe0f', beskrivelse: 'Driftsresultat f\u00f8r renter, skatt og avskrivninger. Viser den underliggende l\u00f8nnsomheten i driften, uten at finansiering og regnskapsregler p\u00e5virker. Nyttig for \u00e5 sammenligne selskaper.', hint: 'H\u00f8yere er bedre', hintType: 'hoey' },
];

function initForklaringer() {
    const grid = document.getElementById('forklaring-grid');
    grid.innerHTML = FORKLARINGER.map(f =>
        '<div class="forklaring-kort">' +
        '<h3><span class="ikon">' + f.ikon + '</span> ' + f.tittel + '</h3>' +
        '<p>' + f.beskrivelse + '</p>' +
        '<span class="forklaring-hint ' + f.hintType + '">' + f.hint + '</span>' +
        '</div>'
    ).join('');
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.tab-knapp').forEach(k => {
        k.addEventListener('click', () => byttTab(k.dataset.tab));
    });
    ['sektor-filter', 'rangering-sektor'].forEach(id => {
        const el = document.getElementById(id);
        SEKTORER.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s; opt.textContent = s; el.appendChild(opt);
        });
    });
    document.querySelectorAll('#aksje-tabell th.sorterbar').forEach(th => {
        th.addEventListener('click', () => sorterTabell(th.dataset.kolonne));
    });
    document.getElementById('sektor-filter').addEventListener('change', lastAksjeoversikt);
    let debounce;
    document.getElementById('sok-input').addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(filtrerPaaTekst, 200);
    });
    lastAksjeoversikt();
    initRangering();
    initSammenligning();
    initForklaringer();
});
