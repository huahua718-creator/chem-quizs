(() => {
    const modes = {
        formulas: [
            ['mixed', '名稱與化學式互換'],
            ['symbol', '看名稱寫化學式'],
            ['name', '看化學式寫名稱'],
            ['hint', '只看備註寫名稱與化學式'],
            ['pairs', '離子配對：寫化學式與名稱']
        ],
        ions: [
            ['mixed', '名稱與離子式互換'],
            ['symbol', '看名稱寫離子式'],
            ['name', '看離子式寫名稱'],
            ['hint', '只看備註寫名稱與離子式'],
            ['charge', '看名稱寫電荷（價數）']
        ]
    };

    function renderPairBank(entries) {
        const anions = [...new Set(entries.map(([, anion]) => anion))];
        const rows = new Map();
        for (const pair of entries) {
            const [cation] = pair;
            if (!rows.has(cation)) rows.set(cation, []);
            rows.get(cation).push(pair);
        }
        return `
            <table class="pair-matrix">
                <caption>化合物組合雙向細目表</caption>
                <thead><tr>
                    <th scope="col">陽離子 ＼ 陰離子</th>
                    ${anions.map(anion => `<th scope="col">${anion}</th>`).join('')}
                </tr></thead>
                <tbody>${[...rows].map(([cation, pairs]) => `
                    <tr><th scope="row">${cation}</th>
                    ${pairs.map(([, , formula, name, unstable]) =>
                        `<td><strong class="bank-symbol">${formula}${unstable ? '*' : ''}</strong><br><span class="bank-name">${name}</span></td>`
                    ).join('')}</tr>`
                ).join('')}</tbody>
            </table>
            <p class="bank-note">配對提示：依列首及欄首找出陽離子與陰離子，使總電荷為零，並將比例約成最簡整數比。</p>
            <p class="bank-note">* 標記的組合在常溫水溶液中易分解或不存在，供書寫練習。</p>`;
    }

    function setupQuiz(section, groups) {
        section.append(document.querySelector('#extra-quiz-template').content.cloneNode(true));
        const isIonQuiz = section.id === 'ions';
        const heading = section.querySelector('h1');
        const topic = isIonQuiz ? '離子' : '化學式';
        const title = topic + '小考';
        for (const link of section.querySelectorAll('[data-hint-pdf]')) {
            const edition = link.dataset.hintPdf;
            const slug = isIonQuiz ? 'ion' : 'formula';
            link.href = 'output/pdf/' + slug + '-hint-' + edition + '.pdf';
            link.download = topic + '－只看備註－' + (edition === 'worksheet' ? '學生練習卷' : '教師解答') + '.pdf';
        }
        const setup = section.querySelector('.quiz-setup');
        const run = section.querySelector('.extra-quiz-run');
        const bank = section.querySelector('.bank-scroll');
        const bankHeading = section.querySelector('.bank-heading');
        const mask = section.querySelector('.bank-mask');
        mask.querySelector('[value="symbol"]').textContent = isIonQuiz ? '遮擋離子式' : '遮擋化學式';
        mask.addEventListener('change', () => { bank.dataset.mask = mask.value; });

        const mode = section.querySelector('.quiz-mode');
        const scope = section.querySelector('.quiz-scope');
        const count = section.querySelector('.question-count');
        let preferredCount = 10;
        count.addEventListener('change', () => { preferredCount = Number(count.value); });
        const scopeLabel = section.querySelector('.quiz-scope-label');
        const total = section.querySelector('.quiz-count');
        const status = section.querySelector('.quiz-status');
        const list = section.querySelector('.quiz-list');
        const start = section.querySelector('.quiz-start');
        const revealAll = section.querySelector('.btn-reveal-all');

        mode.replaceChildren(...modes[section.id].map(([value, label]) => new Option(label, value)));
        scope.replaceChildren(new Option('全部', ''), ...Object.keys(groups).map(group =>
            new Option(isIonQuiz ? group + ' 價' : group, group)
        ));

        function getGroups() {
            return scope.value ? [[scope.value, groups[scope.value]]] : Object.entries(groups);
        }

        function getPool() {
            if (mode.value === 'pairs') return questionBank.pairs;
            return getGroups().flatMap(([group, entries]) =>
                entries.map(([name, symbol, note]) => [name, symbol, note, group])
            );
        }

        function renderBankTable(group, entries, caption = true) {
            return `
                <table aria-label="${group}">
                    ${caption ? `<caption>${group}</caption>` : ''}
                    <thead><tr><th scope="col">中文名稱</th>
                    <th scope="col">${isIonQuiz ? '離子式' : '化學式'}</th><th scope="col">備註與提示</th></tr></thead>
                    <tbody>${entries.map(([name, symbol, note]) =>
                        `<tr><th scope="row"><span class="bank-name">${name}</span></th><td><span class="bank-symbol">${symbol}</span></td><td class="bank-hint">${note}</td></tr>`
                    ).join('')}</tbody>
                </table>`;
        }

        function updateBank() {
            const pairs = mode.value === 'pairs';
            const available = getPool().length;
            scopeLabel.hidden = pairs;
            total.textContent = '題庫共 ' + available + ' 項';
            count.replaceChildren(...Array.from({ length: available }, (_, index) =>
                new Option(String(index + 1), String(index + 1))
            ));
            count.value = String(Math.min(preferredCount, available));

            bank.innerHTML = pairs ? renderPairBank(questionBank.pairs) : getGroups().map(([group, entries]) => {
                if (isIonQuiz) return renderBankTable(group + ' 價離子', entries);
                const midpoint = Math.ceil(entries.length / 2);
                return `<div class="bank-group"><h3>${group}</h3><div class="bank-columns">
                    ${renderBankTable(group, entries.slice(0, midpoint), false)}
                    ${renderBankTable(group, entries.slice(midpoint), false)}
                </div></div>`;
            }).join('');
            bank.scrollTo(0, 0);
        }

        function createQuestion(entry, index, nameToSymbolCount) {
            if (mode.value === 'pairs') {
                const [cation, anion, formula, name, unstable] = entry;
                const note = unstable
                    ? '<small class="answer-note">此組合在常溫水溶液中易分解或不存在，供書寫練習。</small>'
                    : '';
                return [
                    '<span class="pair-ions">' + cation + '</span><span class="pair-ions">＋ ' + anion + '</span>',
                    formula + '<span class="answer-detail">' + name + '</span>' + note
                ];
            }

            const [name, symbol, note, charge] = entry;
            if (mode.value === 'hint') return [
                note,
                name + '<span class="answer-detail">' + symbol + '</span>'
            ];
            if (mode.value === 'charge') return [name, charge];
            const askName = mode.value === 'name' || (mode.value === 'mixed' && index >= nameToSymbolCount);
            return askName ? [symbol, name] : [name, symbol];
        }

        function createCard(question, answer) {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'quiz-row-card';
            card.setAttribute('aria-expanded', 'false');
            card.innerHTML = `
                <span class="row-section">
                    <span class="question-box"><span class="question-text${mode.value === 'hint' ? ' quiz-hint-question' : ''}">${question}</span></span>
                    <span class="arrow-divider" aria-hidden="true">➔</span>
                    <span class="answer-box">
                        <span class="answer-content masked">
                            <span class="answer-placeholder">顯示答案</span>
                            <span class="answer-detail" hidden>${answer}</span>
                        </span>
                    </span>
                </span>`;
            const surface = card.querySelector('.answer-content');
            const placeholder = surface.firstElementChild;
            const detail = surface.lastElementChild;

            card.addEventListener('click', () => {
                const show = detail.hidden;
                detail.hidden = !show;
                placeholder.hidden = show;
                surface.classList.toggle('masked', !show);
                card.setAttribute('aria-expanded', String(show));
                updateRevealLabel();
            });
            return card;
        }

        function allRevealed() {
            return [...list.children].every(card => card.getAttribute('aria-expanded') === 'true');
        }

        function updateRevealLabel() {
            revealAll.textContent = allRevealed() ? '隱藏所有答案' : '顯示所有答案';
        }

        revealAll.addEventListener('click', () => {
            const expanded = String(allRevealed());
            for (const card of list.children) {
                if (card.getAttribute('aria-expanded') === expanded) card.click();
            }
        });

        function drawQuestions() {
            const entries = shuffleArray(getPool()).slice(0, Number(count.value));
            const nameToSymbolCount = Math.ceil(entries.length / 2);
            list.style.setProperty('--quiz-rows', nameToSymbolCount);
            list.replaceChildren(...entries.map((entry, index) =>
                createCard(...createQuestion(entry, index, nameToSymbolCount))
            ));
            status.textContent = '本次共 ' + entries.length + ' 題';
            updateRevealLabel();
        }

        start.addEventListener('click', () => {
            drawQuestions();
            setup.hidden = true;
            run.hidden = false;
            heading.textContent = title + '｜作答';
            heading.focus({ preventScroll: true });
            window.scrollTo(0, 0);
        });

        run.querySelector('.btn-reload').addEventListener('click', drawQuestions);
        run.querySelector('.btn-back').addEventListener('click', () => {
            run.hidden = true;
            setup.hidden = false;
            heading.textContent = title;
            bankHeading.focus({ preventScroll: true });
            window.scrollTo(0, 0);
        });

        mode.addEventListener('change', updateBank);
        scope.addEventListener('change', updateBank);
        heading.textContent = title;
        updateBank();
    }

    setupQuiz(document.querySelector('#formulas'), questionBank.formula);
    setupQuiz(document.querySelector('#ions'), questionBank.ions);

    const links = [...document.querySelectorAll('.quiz-navigation a')];

    function showCurrentPage() {
        const active = links.find(link => link.hash === location.hash) || links[0];
        for (const link of links) {
            const selected = link === active;
            document.getElementById(link.hash.slice(1)).hidden = !selected;
            if (selected) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
    }

    window.addEventListener('hashchange', showCurrentPage);
    showCurrentPage();
})();
