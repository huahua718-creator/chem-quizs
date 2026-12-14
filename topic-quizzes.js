(() => {
    const modes = {
        formulas: [
            ['mixed', '名稱與化學式互換'],
            ['symbol', '看名稱寫化學式'],
            ['name', '看化學式寫名稱'],
            ['pairs', '離子配對：寫化學式與名稱']
        ],
        ions: [
            ['mixed', '名稱與離子式互換'],
            ['symbol', '看名稱寫離子式'],
            ['name', '看離子式寫名稱'],
            ['charge', '看名稱寫電荷（價數）']
        ]
    };

    function setupQuiz(section, groups) {
        section.append(document.querySelector('#extra-quiz-template').content.cloneNode(true));
        const isIonQuiz = section.id === 'ions';
        section.querySelector('h1').textContent = isIonQuiz ? '離子小考' : '化學式小考';

        const mode = section.querySelector('.quiz-mode');
        const scope = section.querySelector('.quiz-scope');
        const scopeLabel = section.querySelector('.quiz-scope-label');
        const total = section.querySelector('.quiz-count');
        const status = section.querySelector('.quiz-status');
        const list = section.querySelector('.quiz-list');
        const start = section.querySelector('.btn-reload');
        const revealAll = section.querySelector('.btn-reveal-all');

        mode.replaceChildren(...modes[section.id].map(([value, label]) => new Option(label, value)));
        scope.replaceChildren(new Option('全部', ''), ...Object.keys(groups).map(group =>
            new Option(isIonQuiz ? group + ' 價' : group, group)
        ));

        function getPool() {
            if (mode.value === 'pairs') return questionBank.pairs;
            const selectedGroups = scope.value ? [[scope.value, groups[scope.value]]] : Object.entries(groups);
            return selectedGroups.flatMap(([group, entries]) =>
                entries.map(([name, symbol]) => [name, symbol, group])
            );
        }

        function resetQuiz() {
            scopeLabel.hidden = mode.value === 'pairs';
            total.textContent = '題庫共 ' + getPool().length + ' 項';
            list.replaceChildren();
            status.textContent = '';
            start.textContent = '開始隨機測驗';
            revealAll.hidden = true;
            revealAll.textContent = '顯示所有答案';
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

            const [name, symbol, charge] = entry;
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
                    <span class="question-box"><span class="question-text">${question}</span></span>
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

        start.addEventListener('click', () => {
            const entries = shuffleArray(getPool()).slice(0, 10);
            const nameToSymbolCount = Math.ceil(entries.length / 2);
            list.style.setProperty('--quiz-rows', nameToSymbolCount);
            list.replaceChildren(...entries.map((entry, index) =>
                createCard(...createQuestion(entry, index, nameToSymbolCount))
            ));
            status.textContent = '本次共 ' + entries.length + ' 題';
            start.textContent = '重新抽題';
            revealAll.hidden = false;
            updateRevealLabel();
        });

        mode.addEventListener('change', resetQuiz);
        scope.addEventListener('change', resetQuiz);
        resetQuiz();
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
