#!/usr/bin/env python3
"""
Hent aksjedata fra Yahoo Finance og generer aksjeanalysator.html.
Bruk: python3 hent_data.py
Åpne deretter aksjeanalysator.html i nettleseren.
"""

import yfinance as yf
import json
import time
from datetime import datetime
from data.aksjer_oslo import OSLO_AKSJER, SEKTORER

BATCH_STORRELSE = 10


def hent_aksjedata():
    """Henter data for alle aksjer fra yfinance."""
    alle_tickers = [a["ticker"] for a in OSLO_AKSJER]
    resultat = []
    antall = len(alle_tickers)

    for i in range(0, antall, BATCH_STORRELSE):
        batch = alle_tickers[i:i + BATCH_STORRELSE]
        print(f"  Henter batch {i // BATCH_STORRELSE + 1}/{(antall + BATCH_STORRELSE - 1) // BATCH_STORRELSE}: {', '.join(t.replace('.OL','') for t in batch)}")

        try:
            tickers_str = " ".join(batch)
            tickers_obj = yf.Tickers(tickers_str)
            for ticker_symbol in batch:
                try:
                    ticker_key = ticker_symbol.replace(".", "-")
                    if ticker_key in tickers_obj.tickers:
                        info = tickers_obj.tickers[ticker_key].info
                    elif ticker_symbol in tickers_obj.tickers:
                        info = tickers_obj.tickers[ticker_symbol].info
                    else:
                        info = yf.Ticker(ticker_symbol).info

                    statisk = next((a for a in OSLO_AKSJER if a["ticker"] == ticker_symbol), {})
                    kurs = info.get("currentPrice") or info.get("regularMarketPrice")
                    dividend_rate = info.get("dividendRate")
                    if kurs and dividend_rate:
                        dy = dividend_rate / kurs
                    elif info.get("dividendYield") is not None:
                        dy = info.get("dividendYield") / 100
                    elif info.get("trailingAnnualDividendYield"):
                        dy = info.get("trailingAnnualDividendYield")
                    else:
                        dy = None

                    # Utbyttedata
                    ex_dato = info.get("exDividendDate")
                    if ex_dato and isinstance(ex_dato, (int, float)):
                        from datetime import datetime as dt
                        try:
                            ex_dato = dt.fromtimestamp(ex_dato).strftime("%Y-%m-%d")
                        except Exception:
                            ex_dato = None

                    data = {
                        "ticker": ticker_symbol,
                        "navn": statisk.get("navn", info.get("shortName", ticker_symbol)),
                        "sektor": statisk.get("sektor", "Ukjent"),
                        "kurs": info.get("currentPrice") or info.get("regularMarketPrice"),
                        "valuta": info.get("currency", "NOK"),
                        "markedsverdi": info.get("marketCap"),
                        "pe": info.get("trailingPE"),
                        "forwardPe": info.get("forwardPE"),
                        "dividendeYield": dy,
                        "dividendePerAksje": info.get("dividendRate") or info.get("trailingAnnualDividendRate"),
                        "utbetalingsgrad": info.get("payoutRatio"),
                        "exDividendeDato": ex_dato,
                        "eps": info.get("trailingEps"),
                        "roe": info.get("returnOnEquity"),
                        "beta": info.get("beta"),
                        "prisPerBok": info.get("priceToBook"),
                        "gjeldTilEk": info.get("debtToEquity") / 100 if info.get("debtToEquity") is not None else None,
                        "femtiToUkerHoey": info.get("fiftyTwoWeekHigh"),
                        "femtiToUkerLav": info.get("fiftyTwoWeekLow"),
                        "femtiDagersSnitt": info.get("fiftyDayAverage"),
                        "toHundreDagersSnitt": info.get("twoHundredDayAverage"),
                        "inntektsVekst": info.get("revenueGrowth"),
                        "bruttoMargin": info.get("grossMargins"),
                        "ebitda": info.get("ebitda"),
                        "friKontantstroem": info.get("freeCashflow"),
                        "anbefaling": info.get("recommendationKey"),
                    }
                    resultat.append(data)
                    print(f"    {ticker_symbol}: {data['kurs']} NOK")
                except Exception as e:
                    print(f"    {ticker_symbol}: FEIL - {e}")
                    statisk = next((a for a in OSLO_AKSJER if a["ticker"] == ticker_symbol), {})
                    resultat.append({
                        "ticker": ticker_symbol,
                        "navn": statisk.get("navn", ticker_symbol),
                        "sektor": statisk.get("sektor", "Ukjent"),
                        "kurs": None,
                    })
        except Exception as e:
            print(f"  Batch-feil: {e}")
        time.sleep(1)

    return resultat


def generer_html(aksjer, sektorer):
    """Genererer komplett HTML-fil med data innebygd, CSS og JS som eksterne filer."""

    tidspunkt = datetime.now().strftime("%d.%m.%Y kl. %H:%M")
    aksjer_json = json.dumps(aksjer, ensure_ascii=False, default=str)
    sektorer_json = json.dumps(sektorer, ensure_ascii=False)

    html = f"""<!DOCTYPE html>
<html lang="no">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Aksjeanalysator - Oslo Børs</title>
    <link rel="stylesheet" href="static/css/style.css">
</head>
<body>
    <div class="app-container">
        <header class="header">
            <h1>Aksjeanalysator</h1>
            <p class="undertittel">Analyser, filtrer og sammenlign aksjer på Oslo Børs</p>
            <p class="data-tidspunkt">Data oppdatert: {tidspunkt}</p>
            <nav class="tab-nav">
                <button class="tab-knapp aktiv" data-tab="oversikt">Oversikt</button>
                <button class="tab-knapp" data-tab="rangering">Rangering</button>
                <button class="tab-knapp" data-tab="sammenligning">Sammenligning</button>
                <button class="tab-knapp" data-tab="nokkeltal">Nøkkeltall</button>
            </nav>
        </header>
        <main class="innhold">
            <section id="visning-oversikt" class="visning aktiv">
                <div class="filter-bar">
                    <div class="filter-gruppe">
                        <label for="sektor-filter">Sektor</label>
                        <select id="sektor-filter"><option value="">Alle sektorer</option></select>
                    </div>
                    <div class="filter-gruppe">
                        <label for="sok-input">Søk</label>
                        <input type="text" id="sok-input" placeholder="Søk etter aksje...">
                    </div>
                </div>
                <div class="tabell-container">
                    <table id="aksje-tabell">
                        <thead><tr>
                            <th data-kolonne="ticker" class="sorterbar">Ticker</th>
                            <th data-kolonne="navn" class="sorterbar">Navn</th>
                            <th data-kolonne="sektor" class="sorterbar">Sektor</th>
                            <th data-kolonne="kurs" class="sorterbar tall">Kurs</th>
                            <th data-kolonne="pe" class="sorterbar tall">P/E</th>
                            <th data-kolonne="dividendeYield" class="sorterbar tall">Dir.avk.</th>
                            <th data-kolonne="roe" class="sorterbar tall">ROE</th>
                            <th data-kolonne="markedsverdi" class="sorterbar tall">Mrd. NOK</th>
                            <th class="handling-kolonne">Sammenlign</th>
                        </tr></thead>
                        <tbody id="aksje-tbody"></tbody>
                    </table>
                </div>
            </section>
            <section id="visning-rangering" class="visning">
                <div class="rangering-oppsett">
                    <div class="kort">
                        <h2>Velg nøkkeltall</h2>
                        <p class="kort-beskrivelse">Velg hvilke nøkkeltall du vil rangere etter, og om høyere eller lavere verdi er best.</p>
                        <div id="nokkeltal-velger" class="nokkeltal-grid"></div>
                        <div class="rangering-filter">
                            <label for="rangering-sektor">Filtrer på sektor</label>
                            <select id="rangering-sektor"><option value="">Alle sektorer</option></select>
                        </div>
                        <button id="ranger-knapp" class="primaer-knapp">Ranger aksjer</button>
                    </div>
                </div>
                <div id="rangering-resultat" class="rangering-resultat skjult">
                    <div class="resultat-header">
                        <h2>Resultat</h2>
                        <span id="rangering-info" class="info-tekst"></span>
                    </div>
                    <div class="tabell-container">
                        <table id="rangering-tabell">
                            <thead><tr id="rangering-thead-rad"></tr></thead>
                            <tbody id="rangering-tbody"></tbody>
                        </table>
                    </div>
                </div>
            </section>
            <section id="visning-sammenligning" class="visning">
                <div class="sammenligning-velger">
                    <div class="kort">
                        <h2>Velg aksjer å sammenligne</h2>
                        <p class="kort-beskrivelse">Velg 2-5 aksjer for side-om-side sammenligning.</p>
                        <div class="sammenligning-sok-container">
                            <input type="text" id="sammenligning-sok" placeholder="Søk etter aksje å legge til...">
                            <div id="sammenligning-forslag" class="forslag-liste skjult"></div>
                        </div>
                        <div id="valgte-aksjer" class="chip-container"></div>
                        <button id="sammenlign-knapp" class="primaer-knapp" disabled>Sammenlign</button>
                    </div>
                </div>
                <div id="sammenligning-resultat" class="sammenligning-resultat skjult">
                    <div id="sammenligning-kort-container" class="sammenligning-grid"></div>
                    <div id="anbefaling-container"></div>
                </div>
            </section>
            <section id="visning-nokkeltal" class="visning">
                <div class="forklaring-intro">
                    <h2>Hva betyr nøkkeltallene?</h2>
                    <p>Her er en enkel forklaring på de viktigste nøkkeltallene du møter når du analyserer aksjer. Bruk disse til å forstå hva tallene i oversikten, rangeringen og sammenligningen faktisk betyr.</p>
                </div>
                <div id="forklaring-grid" class="forklaring-grid"></div>
            </section>
        </main>
    </div>

<script>
const ALLE_AKSJER = {aksjer_json};
const SEKTORER = {sektorer_json};
</script>
<script src="static/js/app.js"></script>
</body>
</html>"""

    return html


if __name__ == "__main__":
    print("Aksjeanalysator - Henter data fra Yahoo Finance...")
    print(f"Henter {len(OSLO_AKSJER)} aksjer...")
    print()

    aksjer = hent_aksjedata()
    med_data = sum(1 for a in aksjer if a.get("kurs"))
    print(f"\nFerdig! {med_data}/{len(aksjer)} aksjer med kursdata.")

    html = generer_html(aksjer, SEKTORER)
    filnavn = "index.html"
    with open(filnavn, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"\nGenerert: {filnavn}")
    print(f"Push til GitHub og aktiver GitHub Pages for å publisere.")
