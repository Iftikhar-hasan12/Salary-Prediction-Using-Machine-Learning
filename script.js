const API = 'http://127.0.0.1:8000';
const PAGE_SIZE = 10;

const form        = document.getElementById('salaryForm');
const predictBtn  = document.getElementById('predictBtn');
const resultBox   = document.getElementById('resultBox');
const salaryOutput = document.getElementById('salaryOutput');
const resultMeta  = document.getElementById('resultMeta');
const historyBody = document.getElementById('historyBody');
const historyEmpty   = document.getElementById('historyEmpty');
const historyLoading = document.getElementById('historyLoading');
const historyCount   = document.getElementById('historyCount');
const pagination  = document.getElementById('pagination');
const btnPrev     = document.getElementById('btnPrev');
const btnNext     = document.getElementById('btnNext');
const pageInfo    = document.getElementById('pageInfo');
const deleteModal = document.getElementById('deleteModal');

let currentPage   = 0;
let totalRecords  = 0;
let allRecords    = [];
let searchQuery   = '';
let deleteTarget  = null;

// ── Toast ──────────────────────────────────────────────
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const span  = document.getElementById('toastMessage');
    toast.className = `toast show ${type}`;
    span.textContent = message;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('show'), 4000);
}

// ── Currency ───────────────────────────────────────────
function fmt(n) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency', currency: 'USD', maximumFractionDigits: 0
    }).format(n);
}

// ── Stats ──────────────────────────────────────────────
async function loadStats() {
    try {
        const res = await fetch(`${API}/stats`);
        const d   = await res.json();
        document.getElementById('statTotal').textContent = d.total_predictions.toLocaleString();
        document.getElementById('statAvg').textContent   = d.avg_salary ? fmt(d.avg_salary) : '—';
        document.getElementById('statMax').textContent   = d.max_salary ? fmt(d.max_salary) : '—';
        document.getElementById('statMin').textContent   = d.min_salary ? fmt(d.min_salary) : '—';
    } catch (_) {}
}

// ── History ────────────────────────────────────────────
async function loadHistory(page = 0) {
    historyLoading.hidden = false;
    historyEmpty.hidden   = true;
    historyBody.innerHTML = '';
    pagination.hidden     = true;

    try {
        const offset = page * PAGE_SIZE;
        const res    = await fetch(`${API}/history?limit=${PAGE_SIZE}&offset=${offset}`);
        const data   = await res.json();

        totalRecords = data.total;
        allRecords   = data.records;
        currentPage  = page;

        renderRows(data.records);
        updatePagination();
        historyCount.textContent =
            `${totalRecords.toLocaleString()} record${totalRecords !== 1 ? 's' : ''}`;

    } catch (err) {
        historyBody.innerHTML = `
            <tr><td colspan="7" style="text-align:center;padding:2rem;color:#e03e3e;">
                <i class="fas fa-exclamation-triangle"></i>
                Could not load history — is the API running?
            </td></tr>`;
    } finally {
        historyLoading.hidden = true;
    }
}

// ── Render rows ────────────────────────────────────────
function renderRows(records) {
    historyBody.innerHTML = '';

    const filtered = searchQuery
        ? records.filter(r =>
            r.gender_label.toLowerCase().includes(searchQuery) ||
            r.phd_label.toLowerCase().includes(searchQuery) ||
            String(r.age).includes(searchQuery)
          )
        : records;

    if (filtered.length === 0) {
        historyEmpty.hidden = false;
        return;
    }
    historyEmpty.hidden = true;

    const offset = currentPage * PAGE_SIZE;

    filtered.forEach((r, i) => {
        const dt      = new Date(r.created_at);
        const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const timeStr = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

        const tr = document.createElement('tr');
        tr.style.animationDelay = `${i * 0.03}s`;
        tr.innerHTML = `
            <td class="cell-id">${offset + i + 1}</td>
            <td class="cell-salary">${fmt(r.predicted_salary)}</td>
            <td><span class="chip chip--role">${r.gender_label}</span></td>
            <td>${r.age}</td>
            <td><span class="chip chip--edu">${r.phd_label}</span></td>
            <td>
                <span style="display:block;line-height:1.2">
                    <span style="font-weight:600">${dateStr}</span><br>
                    <span style="font-size:0.75rem;color:var(--text-light)">${timeStr}</span>
                </span>
            </td>
            <td>
                <button class="btn-delete" data-id="${r.id}" title="Delete record">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        historyBody.appendChild(tr);
    });

    historyBody.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => {
            deleteTarget = parseInt(btn.dataset.id);
            deleteModal.hidden = false;
        });
    });
}

// ── Pagination ─────────────────────────────────────────
function updatePagination() {
    const total = Math.ceil(totalRecords / PAGE_SIZE);
    if (total <= 1) { pagination.hidden = true; return; }
    pagination.hidden = false;
    btnPrev.disabled  = currentPage === 0;
    btnNext.disabled  = currentPage >= total - 1;
    pageInfo.textContent = `Page ${currentPage + 1} of ${total}`;
}

btnPrev.addEventListener('click', () => { if (currentPage > 0) loadHistory(currentPage - 1); });
btnNext.addEventListener('click', () => loadHistory(currentPage + 1));

// ── Search ─────────────────────────────────────────────
let searchTimer;
document.getElementById('historySearch').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderRows(allRecords);
    }, 250);
});

// ── Refresh ────────────────────────────────────────────
document.getElementById('btnRefresh').addEventListener('click', async () => {
    const btn = document.getElementById('btnRefresh');
    btn.classList.add('spinning');
    await Promise.all([loadHistory(currentPage), loadStats()]);
    btn.classList.remove('spinning');
});

// ── Delete modal ───────────────────────────────────────
document.getElementById('modalCancel').addEventListener('click', () => {
    deleteModal.hidden = true;
    deleteTarget = null;
});

document.getElementById('modalConfirm').addEventListener('click', async () => {
    if (!deleteTarget) return;
    deleteModal.hidden = true;
    try {
        await fetch(`${API}/history/${deleteTarget}`, { method: 'DELETE' });
        showToast('Record deleted.', 'success');
        await Promise.all([loadHistory(currentPage), loadStats()]);
    } catch (err) {
        showToast('Delete failed.', 'error');
    } finally {
        deleteTarget = null;
    }
});

deleteModal.addEventListener('click', e => {
    if (e.target === deleteModal) { deleteModal.hidden = true; deleteTarget = null; }
});

// ── Predict form ───────────────────────────────────────
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const data = {
        gender: parseInt(document.getElementById('gender').value),  // 0 or 1
        age:    parseInt(document.getElementById('age').value),
        phd:    parseInt(document.getElementById('phd').value),     // 0 or 1
    };

    // Basic validation
    if (isNaN(data.age) || data.age < 18 || data.age > 80) {
        showToast('Age must be between 18 and 80.', 'error');
        return;
    }

    predictBtn.disabled = true;
    predictBtn.innerHTML = '<div class="spinner"></div><span>Predicting...</span>';
    resultBox.classList.remove('show');

    try {
        const res    = await fetch(`${API}/predict`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify(data),
        });

        const result = await res.json();

        if (res.ok) {
            salaryOutput.textContent = fmt(result.predicted_salary);
            const gLabel = data.gender === 1 ? 'Male' : 'Female';
            const pLabel = data.phd    === 1 ? 'PhD'  : 'No PhD';
            resultMeta.textContent = `${gLabel} · Age ${data.age} · ${pLabel}`;
            resultBox.classList.add('show');
            showToast('Prediction complete!', 'success');
            setTimeout(() => Promise.all([loadHistory(0), loadStats()]), 600);
        } else {
            showToast('Prediction failed: ' + (result.detail || 'Unknown error'), 'error');
        }

    } catch (err) {
        showToast('Cannot connect to API. Is it running?', 'error');
    } finally {
        predictBtn.disabled = false;
        predictBtn.innerHTML = '<span>Predict Salary</span><i class="fas fa-arrow-right"></i>';
    }
});

// ── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadStats();
    loadHistory(0);
});
