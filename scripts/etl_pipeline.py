"""
etl_pipeline.py
---------------
ETL pipeline for the Pipeline Activity Dashboard.

Extract   - reads the weekly Pipeline Activity Report workbook (.xlsx)
Transform - normalizes weekly metrics, pipeline, dead-deal and Zoho status data
Load      - writes data/pipeline-data.generated.js for the front end

Usage:
    pip install -r requirements.txt
    python scripts/etl_pipeline.py "Pipeline_Activity_Report.xlsx" data
"""
import sys, json, datetime, re, pathlib
import openpyxl

src, out = sys.argv[1], pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
wb = openpyxl.load_workbook(src, data_only=True)
INPUT = pathlib.Path(src).name


def iso(v):
    if isinstance(v, datetime.datetime):
        return v.date().isoformat()
    if isinstance(v, (int, float)) and 30000 < v < 60000:  # Excel serial date typed as a number
        return (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(v))).isoformat()
    return None


def clean(s):
    if s is None:
        return None
    s = str(s).replace("\xa0", " ").strip()
    return s or None


def num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


DATA = {}


def dump(name, rows, sheet):
    # rows that repeat exactly (for example a block pasted twice) are kept once
    unique = list({json.dumps(r, sort_keys=True): r for r in reversed(rows)}.values())[::-1]
    if len(unique) < len(rows):
        print(f"{name}: skipped {len(rows) - len(unique)} exact repeats")
    rows = unique
    if name == "weekly" and len({r["week"] for r in rows}) < len(rows):
        sys.exit("::error::Dashboard not updated. The same week appears twice in Pipeline Summary with different numbers.")
    DATA[name] = rows
    print(f"{name}: {len(rows)} rows from sheet '{sheet}'")


# ---- Pipeline Summary: one row per week (columns D.. are weeks, rows are metrics)
ws = wb["Pipeline Summary"]
LABELS = {
    "Off Market Deals": "off_market", "On Market Deals": "on_market",
    "Weekly Deals Received": "received", "Dead": "dead",
    "Discuss in Screening Meeting": "discuss", "Assess Underwriting Potential": "assess_uw",
    "Need to Contact Level 1": "need_contact_l1", "Path to Closing": "path_to_closing",
    "Waiting on Info": "waiting_info", "Failed Screening": "failed",
    "Passed Screening": "passed", "Passing Rate": "excel_pass_rate",
    "Weekly Deals Screened": "screened", "Screening Team Reached Out": "team_reached",
    "Greg Reached Out": "greg_reached", "Brian Reached Out": "brian_reached",
    "Brian Zoho": "brian_zoho", "Brian Manual": "brian_manual",
    "Greg Zoho": "greg_zoho", "Greg Manual": "greg_manual",
    "Weekly Reached Out": "reached_out", "Weekly Deals Underwritten": "underwritten",
    "Weekly Deals Reviewed with Investment Committee": "ic_reviewed",
    "Deals Offered On": "offered", "Total Deals Need to Submit LOI": "need_loi",
    "Waiting on Feedback on LOI": "waiting_loi", "Third Party Deals": "third_party",
    "Third Party Deals Underwritten": "third_party_uw",
}
header = [c.value for c in ws[3]]
week_cols = [(i, iso(v)) for i, v in enumerate(header) if iso(v)]
weekly = [{"week": w} for _, w in week_cols]
for row in ws.iter_rows(min_row=4, values_only=True):
    label = re.sub(r"\s+", " ", str(row[2] or "")).strip()
    key = LABELS.get(label)
    if not key:
        continue
    for n, (i, _) in enumerate(week_cols):
        v = num(row[i])
        weekly[n][key] = round(v, 6) if isinstance(v, float) else v
# a week column not filled in yet (every metric blank) is left out
weekly = [w for w in weekly if any(v is not None for k, v in w.items() if k != "week")]
dump("weekly", weekly, "Pipeline Summary")

# ---- Pipeline: active deals (QA test rows left out)
ws = wb["Pipeline"]
hdr = [clean(c.value) for c in ws[1]]
keys = ["name", "next_steps", "description", "tag", "status", "property_type", "units",
        "acres", "asking_price", "broker", "company", "street", "city", "state"]
pipe = []
for r in ws.iter_rows(min_row=2, values_only=True):
    d = dict(zip(keys, r))
    if not d["name"] or d["company"] in ("QA", "CRMOZ") or str(d["name"]).lower().startswith("test"):
        continue
    for k in ("units", "acres", "asking_price"):
        d[k] = num(d[k])
    for k in keys:
        if k not in ("units", "acres", "asking_price"):
            d[k] = clean(d[k])
    pipe.append(d)
dump("pipeline", pipe, "Pipeline")

# ---- Dead Report
ws = wb["Dead Report"]
keys = ["name", "reason", "units", "acres", "asking_price", "street", "city", "state", "market"]
dead = []
for r in ws.iter_rows(min_row=2, values_only=True):
    d = dict(zip(keys, r))
    if not d["name"]:
        continue
    for k in ("units", "acres", "asking_price"):
        d[k] = num(d[k])
    for k in ("name", "reason", "street", "city", "state", "market"):
        d[k] = clean(d[k])
    dead.append(d)
dump("dead", dead, "Dead Report")

# ---- Zoho Deals: status-change log, one row per change
FIX = {"On hold": "On Hold", "Need to SCreen": "Need to Screen",
       "Screened - Ready to Underwrite": "Screened-Ready to Underwrite"}
ws = wb["Zoho Deals"]
log = []
for r in ws.iter_rows(min_row=2, values_only=True):
    if not r[1]:
        continue
    st, prev = clean(r[4]), clean(r[2])
    m = clean(r[6])
    log.append({
        "deal": clean(r[1]),
        "prev_status": FIX.get(prev, prev),
        "prev_date": iso(r[3]),
        "status": FIX.get(st, st),
        "date": iso(r[5]),
        "market": {"Off": "Off Market", "-": None}.get(m, m),
        "contact": clean(r[7]),
    })
dump("status_log", log, "Zoho Deals")

# ---- Load: write the front-end data module
DATA["source_file"] = INPUT
(out / "pipeline-data.generated.js").write_text(
    "// Generated by scripts/etl_pipeline.py - do not edit by hand.\n"
    "window.PAR_DATA = " + json.dumps(DATA, ensure_ascii=False) + ";\n",
    encoding="utf-8",
)
print("wrote", out / "pipeline-data.generated.js")
