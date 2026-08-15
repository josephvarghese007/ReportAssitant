// ─── Road Test Module ───
(function () {
    'use strict';

    // ─── STATE ───
    let currentSection = 0;
    let categories = [];
    let results = {};
    let inspectionId = '';

    // ─── INIT ───
    document.addEventListener('DOMContentLoaded', init);

    function init() {
        loadDarkMode();
        parseCategories();
        loadInspectionInfo();
        buildCategoryNav();
        renderCurrentSection();
        updateStats();
    }

    // ─── CATEGORIES ───
    function parseCategories() {
        const catMap = new Map();
        ROAD_TEST_CHECKLIST.forEach(item => {
            if (!catMap.has(item.adc)) {
                catMap.set(item.adc, []);
            }
            catMap.get(item.adc).push(item);
        });
        categories = Array.from(catMap.entries()).map(([name, items]) => ({ name, items }));
    }

    // ─── INSPECTION INFO ───
    function loadInspectionInfo() {
        const params = new URLSearchParams(window.location.search);
        inspectionId = params.get('inspectionId') || '';

        // Try to load from localStorage
        let info = null;
        if (inspectionId) {
            const stored = localStorage.getItem('pdiInspection');
            if (stored) {
                try {
                    const data = JSON.parse(stored);
                    if (data.inspectionId === inspectionId) {
                        info = data;
                    }
                } catch (e) { /* ignore */ }
            }
        }

        if (!inspectionId) {
            // Generate an ID
            inspectionId = 'PDI-' + new Date().getFullYear() + '-' + String(Date.now()).slice(-4);
        }

        document.getElementById('infoInspectionId').value = inspectionId;

        if (info) {
            document.getElementById('infoRegNumber').value = info.registration || '';
            document.getElementById('infoVin').value = info.vin || '';
            document.getElementById('infoModel').value = info.model || '';
            document.getElementById('infoCustomer').value = info.customer || '';
            document.getElementById('infoInspector').value = info.inspector || '';
            document.getElementById('infoDate').value = info.date || '';
            document.getElementById('infoLocation').value = info.location || '';
            document.getElementById('noInspectionMsg').style.display = 'none';
        } else {
            document.getElementById('infoDate').value = new Date().toISOString().split('T')[0];
            if (new URLSearchParams(window.location.search).get('inspectionId')) {
                document.getElementById('noInspectionMsg').style.display = 'block';
            }
        }

        // Load saved results
        loadResults();
    }

    window.saveInspectionInfo = function () {
        const info = {
            inspectionId: inspectionId,
            registration: document.getElementById('infoRegNumber').value,
            vin: document.getElementById('infoVin').value,
            model: document.getElementById('infoModel').value,
            customer: document.getElementById('infoCustomer').value,
            inspector: document.getElementById('infoInspector').value,
            date: document.getElementById('infoDate').value,
            location: document.getElementById('infoLocation').value
        };
        localStorage.setItem('pdiInspection', JSON.stringify(info));
        showToast('Inspection info saved', 'success');
    };

    // ─── RESULTS STORAGE ───
    function loadResults() {
        const stored = localStorage.getItem('pdiInspectionResults');
        if (stored) {
            try {
                const all = JSON.parse(stored);
                const key = safeKey(inspectionId);
                if (Object.prototype.hasOwnProperty.call(all, key) && all[key].roadTest) {
                    results = all[key].roadTest;
                }
            } catch (e) { /* ignore */ }
        }
    }

    function safeKey(key) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') return '_safe_' + key;
        return key;
    }

    function saveResults() {
        const stored = localStorage.getItem('pdiInspectionResults');
        let all = {};
        try { all = JSON.parse(stored) || {}; } catch (e) { /* ignore */ }
        const key = safeKey(inspectionId);
        if (!Object.prototype.hasOwnProperty.call(all, key)) all[key] = {};
        all[key].roadTest = results;
        localStorage.setItem('pdiInspectionResults', JSON.stringify(all));
    }

    // ─── CATEGORY NAV ───
    function buildCategoryNav() {
        const list = document.getElementById('categoryList');
        list.innerHTML = categories.map((cat, i) => {
            const label = cat.name.replace(/^\d+-/, '').replace(/-\w+$/, '');
            return `<button class="cat-btn ${i === currentSection ? 'active' : ''}" data-idx="${i}" onclick="jumpToCategory(${i})">${i + 1}. ${label} <span class="cat-count">(${cat.items.length})</span></button>`;
        }).join('');
    }

    window.jumpToCategory = function (idx) {
        currentSection = idx;
        renderCurrentSection();
        buildCategoryNav();
        updateStats();
        window.scrollTo(0, document.getElementById('checklistContainer').offsetTop - 60);
    };

    // ─── RENDER SECTION ───
    function renderCurrentSection() {
        const cat = categories[currentSection];
        const container = document.getElementById('checklistContainer');

        let html = `<div class="section-header"><h2>${cat.name}</h2><p>${cat.items.length} checks</p></div>`;

        cat.items.forEach((item, idx) => {
            const r = results[item.pdc] || {};
            const status = r.status || '';
            html += `
            <div class="check-card ${status ? 'answered' : ''} ${status === 'FAIL' ? 'failed' : ''}" id="card-${item.pdc}">
                <div class="check-header">
                    <span class="check-id">${item.pdc}</span>
                    <span class="check-status ${status.toLowerCase()}">${status || 'PENDING'}</span>
                </div>
                <div class="check-body">
                    <p class="check-checkpoint"><strong>${item.picp}</strong></p>
                    <p class="check-meta"><i class="fas fa-microscope"></i> ${item.method}</p>
                    <p class="check-spec"><i class="fas fa-check-circle"></i> ${item.spec}</p>
                    <p class="check-detail"><small>${item.sadc} › ${item.pldc}</small></p>
                </div>
                <div class="check-actions">
                    <button class="btn-pass ${status === 'PASS' ? 'active' : ''}" onclick="setStatus('${item.pdc}','PASS')"><i class="fas fa-check"></i> Pass</button>
                    <button class="btn-fail ${status === 'FAIL' ? 'active' : ''}" onclick="setStatus('${item.pdc}','FAIL')"><i class="fas fa-times"></i> Fail</button>
                    <button class="btn-na ${status === 'N/A' ? 'active' : ''}" onclick="setStatus('${item.pdc}','N/A')">N/A</button>
                </div>
                <div class="check-remarks">
                    <input type="text" placeholder="Remarks..." value="${escapeHtml(r.remarks || '')}" onchange="setRemarks('${item.pdc}', this.value)" />
                </div>
            </div>`;
        });

        container.innerHTML = html;
        document.getElementById('sectionIndicator').textContent = `${currentSection + 1} / ${categories.length}`;
        document.getElementById('btnPrev').disabled = currentSection === 0;
        document.getElementById('btnNext').disabled = currentSection === categories.length - 1;
    }

    window.setStatus = function (pdc, status) {
        if (!results[pdc]) results[pdc] = { status: '', remarks: '', evidence: [] };
        results[pdc].status = results[pdc].status === status ? '' : status;
        saveResults();
        renderCurrentSection();
        updateStats();
    };

    window.setRemarks = function (pdc, remarks) {
        if (!results[pdc]) results[pdc] = { status: '', remarks: '', evidence: [] };
        results[pdc].remarks = remarks;
        saveResults();
    };

    window.navigateSection = function (dir) {
        currentSection = Math.max(0, Math.min(categories.length - 1, currentSection + dir));
        renderCurrentSection();
        buildCategoryNav();
        updateStats();
        window.scrollTo(0, document.getElementById('checklistContainer').offsetTop - 60);
    };

    // ─── STATS ───
    function updateStats() {
        const total = ROAD_TEST_CHECKLIST.length;
        let passed = 0, failed = 0, na = 0;
        Object.values(results).forEach(r => {
            if (r.status === 'PASS') passed++;
            else if (r.status === 'FAIL') failed++;
            else if (r.status === 'N/A') na++;
        });
        const completed = passed + failed + na;
        document.getElementById('totalCount').textContent = total;
        document.getElementById('completedCount').textContent = completed;
        document.getElementById('passedCount').textContent = passed;
        document.getElementById('failedCount').textContent = failed;
        document.getElementById('pendingCount').textContent = total - completed;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
        document.getElementById('progressBar').style.width = pct + '%';
    }

    // ─── COMPLETION ───
    window.completeRoadTest = function () {
        const total = ROAD_TEST_CHECKLIST.length;
        let passed = 0, failed = 0, na = 0;
        Object.values(results).forEach(r => {
            if (r.status === 'PASS') passed++;
            else if (r.status === 'FAIL') failed++;
            else if (r.status === 'N/A') na++;
        });
        const unanswered = total - passed - failed - na;
        const pct = Math.round(((passed + failed + na) / total) * 100);

        let warning = '';
        if (unanswered > 0) {
            warning = `<div class="warning"><i class="fas fa-exclamation-triangle"></i> ${unanswered} checks are still unanswered!</div>`;
        }

        document.getElementById('modalContent').innerHTML = `
            ${warning}
            <table class="summary-table">
                <tr><td>Total Checks</td><td><strong>${total}</strong></td></tr>
                <tr><td>Passed</td><td class="text-pass"><strong>${passed}</strong></td></tr>
                <tr><td>Failed</td><td class="text-fail"><strong>${failed}</strong></td></tr>
                <tr><td>Not Applicable</td><td>${na}</td></tr>
                <tr><td>Unanswered</td><td class="text-warn"><strong>${unanswered}</strong></td></tr>
                <tr><td>Completion</td><td><strong>${pct}%</strong></td></tr>
            </table>
        `;

        document.getElementById('modalConfirmBtn').onclick = function () {
            const finalData = {
                inspectionId: inspectionId,
                testType: 'ROAD_TEST',
                status: 'COMPLETED',
                total: total,
                passed: passed,
                failed: failed,
                notApplicable: na,
                unanswered: unanswered,
                completedAt: new Date().toISOString(),
                checks: results
            };
            // Save final result
            const stored = localStorage.getItem('pdiInspectionResults');
            let all = {};
            try { all = JSON.parse(stored) || {}; } catch (e) { /* ignore */ }
            const key = safeKey(inspectionId);
            if (!Object.prototype.hasOwnProperty.call(all, key)) all[key] = {};
            all[key].roadTestFinal = finalData;
            localStorage.setItem('pdiInspectionResults', JSON.stringify(all));
            closeModal();
            showToast('Road Test completed and saved!', 'success');
        };

        document.getElementById('modalOverlay').style.display = 'flex';
    };

    window.closeModal = function () {
        document.getElementById('modalOverlay').style.display = 'none';
    };

    // ─── DARK MODE ───
    window.toggleDarkMode = function () {
        document.body.classList.toggle('dark');
        localStorage.setItem('darkMode', document.body.classList.contains('dark'));
    };

    function loadDarkMode() {
        if (localStorage.getItem('darkMode') === 'true') {
            document.body.classList.add('dark');
        }
    }

    // ─── UTILS ───
    function escapeHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function showToast(msg, type) {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = 'toast ' + (type || '');
        toast.textContent = msg;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }
})();
