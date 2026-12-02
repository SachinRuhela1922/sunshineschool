// ==========================================
// ATTENDANCE -> PARENT WHATSAPP (attendance.html + attendance2.html)
// Har student ke saath WhatsApp button + "Send one by one" button.
// Browser ek click par ek hi WhatsApp khol sakta hai, isliye har click par
// agle student ke parent ka WhatsApp khulta hai (message pehle se likha hua).
// ==========================================
(function () {
    const SCHOOL = "Sun Shine Junior High School";

    const css = `
        .wa-bar { display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap; background:#effaf3; border:1.5px solid #bfe8cf;
            border-radius:20px; padding:0.75rem 1rem; margin-bottom:1rem; }
        .wa-bar .wa-title { font-weight:700; color:#1d6b3a; font-size:0.9rem; display:flex; align-items:center; gap:0.45rem; }
        .wa-bar .wa-title i { color:#25d366; font-size:1.15rem; }
        .wa-bar select { padding:0.45rem 0.8rem; border:1.5px solid #bfe8cf; border-radius:14px; background:#fff; font-size:0.82rem; font-weight:600; color:#2d1f0c; outline:none; }
        .wa-bar .wa-progress { font-size:0.78rem; color:#4d7a5d; font-weight:600; }
        .wa-next { border:none; border-radius:60px; padding:0.55rem 1.2rem; font-weight:700; font-size:0.85rem; cursor:pointer;
            background:#25d366; color:#fff; display:inline-flex; align-items:center; gap:0.45rem; box-shadow:0 4px 12px rgba(37,211,102,0.25); }
        .wa-next:hover { background:#1fb857; }
        .wa-next:disabled { background:#9fd9b4; cursor:not-allowed; box-shadow:none; }
        .wa-reset { border:1.5px solid #bfe8cf; background:#fff; color:#1d6b3a; border-radius:60px; padding:0.45rem 0.9rem; font-weight:600; font-size:0.78rem; cursor:pointer; }
        .wa-btn { border:1.5px solid #25d366; background:#fff; color:#25d366; width:34px; height:34px; border-radius:50%;
            display:inline-flex; align-items:center; justify-content:center; cursor:pointer; font-size:1.05rem; transition:all 0.15s; flex-shrink:0; }
        .wa-btn:hover { background:#25d366; color:#fff; }
        .wa-btn.sent { background:#25d366; color:#fff; }
        .wa-btn.nophone { border-color:#e0d4c4; color:#c9b8a2; cursor:not-allowed; background:#fff; }
        .student-row.wa-current { outline:2px solid #25d366; outline-offset:1px; }
        .student-list.holiday-mode .student-row .wa-btn { pointer-events:auto; }
    `;

    function injectCss() {
        if (document.getElementById("waAttendanceCss")) return;
        const s = document.createElement("style");
        s.id = "waAttendanceCss";
        s.textContent = css;
        document.head.appendChild(s);
    }

    // Parent ka number: father -> mother -> guardian -> contact
    function parentPhone(st) {
        const raw = st?.father?.phone || st?.mother?.phone || st?.guardian?.phone || st?.contact?.phone || st?.phone || "";
        let digits = String(raw).replace(/\D/g, "");
        if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
        if (digits.length === 10) digits = "91" + digits;
        return digits.length >= 11 ? digits : "";
    }

    function dmy(iso) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return iso || "";
        const [y, m, d] = iso.split("-");
        return `${d}/${m}/${y}`;
    }

    function classLabel(c) {
        return /^\d+$/.test(String(c).trim()) ? `Class ${c}` : c;
    }

    function esc(v) {
        return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function currentStatus(st) {
        const holiday = document.getElementById("holidayToggle");
        if (holiday && holiday.checked) return "Holiday";
        const r = document.querySelector(`input[name="attendance-${st._id}"]:checked`);
        return r ? r.value : "Present";
    }

    function buildMessage(st, className, dateIso) {
        const status = currentStatus(st);
        const date = dmy(dateIso);
        const name = st.studentName || "Student";
        const roll = st.rollNumber ? `, Roll No. ${st.rollNumber}` : "";
        let en, hi;
        if (status === "Holiday") {
            const hName = (document.getElementById("holidayName")?.value || "").trim();
            en = `School is closed on *${date}*${hName ? ` for *${hName}*` : ""}. It is a holiday for *${name}*.`;
            hi = `${date} ko school ki chhutti hai${hName ? ` (${hName})` : ""}.`;
        } else if (status === "Absent") {
            en = `Your child *${name}* (${classLabel(className)}${roll}) was *ABSENT* from school today (${date}).`;
            hi = `Aapka bachcha aaj school me *ABSENT* (gair-hazir) tha. Kripya karan batayein.`;
        } else {
            en = `Your child *${name}* (${classLabel(className)}${roll}) was *PRESENT* in school today (${date}).`;
            hi = `Aapka bachcha aaj school me *PRESENT* (hazir) tha.`;
        }
        return `Dear Parent,\n\n${en}\n${hi}\n\nRegards,\n${SCHOOL}`;
    }

    function openWhatsApp(phone, text) {
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
        const w = window.open(url, "_blank");
        if (!w) window.location.href = url; // popup block hua to isi tab me
    }

    /**
     * students: list (same order as .student-row), className, getDate(): ISO date
     */
    function init(students, className, getDate) {
        injectCss();
        const list = document.querySelector(".student-list");
        const rows = list ? Array.from(list.querySelectorAll(".student-row")) : [];
        if (!list || !rows.length) return;

        const sent = new Set();
        const btns = [];

        rows.forEach((row, i) => {
            const st = students[i];
            if (!st) return;
            const phone = parentPhone(st);
            const b = document.createElement("button");
            b.type = "button";
            b.className = "wa-btn" + (phone ? "" : " nophone");
            b.innerHTML = `<i class="fab fa-whatsapp"></i>`;
            b.title = phone ? `WhatsApp parent (+${phone})` : "Parent phone number not saved";
            b.addEventListener("click", () => {
                if (!phone) { alert(`${st.studentName}: parent phone number not saved in profile.`); return; }
                sendTo(i);
            });
            (row.querySelector(".attendance-options") || row).appendChild(b);
            btns[i] = b;
        });

        const bar = document.createElement("div");
        bar.className = "wa-bar";
        bar.innerHTML = `
            <span class="wa-title"><i class="fab fa-whatsapp"></i> Parents ko WhatsApp</span>
            <select id="waFilter">
                <option value="all">All students</option>
                <option value="Absent">Only Absent</option>
                <option value="Present">Only Present</option>
            </select>
            <button type="button" class="wa-next" id="waNext"></button>
            <button type="button" class="wa-reset" id="waReset"><i class="fas fa-rotate-left"></i> Restart</button>
            <span class="wa-progress" id="waProgress"></span>
        `;
        list.parentNode.insertBefore(bar, list);

        const nextBtn = bar.querySelector("#waNext");
        const filterEl = bar.querySelector("#waFilter");
        const progress = bar.querySelector("#waProgress");

        function queue() {
            const f = filterEl.value;
            return students
                .map((st, i) => ({ st, i }))
                .filter(({ st }) => parentPhone(st) && (f === "all" || currentStatus(st) === f));
        }

        function refresh() {
            const q = queue();
            const done = q.filter(x => sent.has(x.i)).length;
            const next = q.find(x => !sent.has(x.i));
            const noPhone = students.filter(st => !parentPhone(st)).length;
            rows.forEach(r => r.classList.remove("wa-current"));
            if (next) {
                nextBtn.disabled = false;
                nextBtn.innerHTML = `<i class="fab fa-whatsapp"></i> Send next: ${esc(next.st.studentName || "-")} (${done + 1}/${q.length})`;
                rows[next.i]?.classList.add("wa-current");
            } else {
                nextBtn.disabled = true;
                nextBtn.innerHTML = q.length ? `<i class="fas fa-check-double"></i> All sent (${q.length})` : `<i class="fab fa-whatsapp"></i> No one to send`;
            }
            progress.textContent = `${done}/${q.length} sent${noPhone ? ` · ${noPhone} without phone` : ""}`;
        }

        function sendTo(i) {
            const st = students[i];
            const phone = parentPhone(st);
            if (!phone) return;
            openWhatsApp(phone, buildMessage(st, className, getDate()));
            sent.add(i);
            btns[i]?.classList.add("sent");
            refresh();
        }

        nextBtn.addEventListener("click", () => {
            const next = queue().find(x => !sent.has(x.i));
            if (next) sendTo(next.i);
        });
        bar.querySelector("#waReset").addEventListener("click", () => {
            sent.clear();
            btns.forEach(b => b && b.classList.remove("sent"));
            refresh();
        });
        filterEl.addEventListener("change", refresh);
        // Present/Absent badle to "Only Absent" list bhi badle
        list.addEventListener("change", refresh);
        document.getElementById("holidayToggle")?.addEventListener("change", refresh);

        refresh();
    }

    window.AttendanceWA = { init };
})();
