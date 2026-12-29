# Review workbook: every fact in the app, how it was checked, and columns for a human reviewer.
import json, sys
sys.path.insert(0, '.')
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
G = json.load(open('../app/graph.json')); R = json.load(open('gray_check.json'))
wb = Workbook(); A = Font(name='Arial', size=10); B = Font(name='Arial', size=10, bold=True)
fill = {'verified': 'D9EAD3', 'MATCH': 'FFF2CC'}; red = 'F4CCCC'
# ---- Read me ----
ws = wb.active; ws.title = 'Read me'
lines = ["Anatomy Graph: fact review sheet", "",
 "Every fact shown in the app is listed in 'Facts', one row per muscle and field.",
 "Source 'verified' = two or more independent sources agree (Wikidata, Wikipedia, Gray's 1918). These were checked earlier.",
 "Source 'AI' = written by Claude, then auto-compared with Gray's Anatomy 1918. 'MATCH' means Gray's text contains the same nerve, bones or movement words.",
 "A MATCH is not proof: Gray's 1918 uses older names and the comparison is keyword-based. Rows with NO MATCH / PARTIAL / NO KEY TERMS are never used in quizzes.",
 "", "How to review: fill in the yellow columns. Verdict: Correct / Wrong / Partly correct. If not Correct, write the fix and a source (textbook + page).",
 "Use a current textbook (e.g. Moore's Clinically Oriented Anatomy, Gray's Anatomy for Students) as the reference, not Gray's 1918.",
 "", "The 'Nerve paths' tab lists the schematic 3D nerve routes for review against an atlas.",
 "Example review row (row 2 of Facts): Verdict 'Correct', Reviewer 'initials', Source 'Moore 8e p.745'."]
for i, t in enumerate(lines, 1): ws.cell(i, 1, t).font = B if i == 1 else A
ws.column_dimensions['A'].width = 130
# ---- Facts ----
ws = wb.create_sheet('Facts')
H = ['Muscle', 'Region', 'Field', 'Fact in the app', 'Source', "Gray's 1918 check", 'Used in quiz', "Gray's 1918 text (nerve paragraph)", 'Verdict', 'Correction', 'Reference', 'Reviewer']
ws.append(H)
for c in range(1, len(H) + 1): ws.cell(1, c).font = B
r = 1
for m in sorted(G['muscles']):
    rec = G['muscles'][m]
    rows = [('nerve', '; '.join(rec['nerve']) + (f" ({rec['branch']})" if rec.get('branch') else ''))] + [(f, rec['facts'][f]) for f in ('action', 'origin', 'insertion') if rec['facts'].get(f)]
    for f, val in rows:
        st = rec.get('status', {}).get(f, 'verified' if rec.get('source') == 'verified' else '')
        used = 'yes' if st in ('verified', 'MATCH') else 'no'
        gt = R.get(m, {}).get('gray_nerve_text', '') if (f == 'nerve' and rec.get('source') == 'ai') else ''
        ws.append([m, rec['region'], f, val, rec.get('source', 'verified'), st, used, gt, '', '', '', '']); r += 1
        colr = fill.get(st, red)
        for c in (5, 6): ws.cell(r, c).fill = PatternFill('solid', start_color=colr)
for row in ws.iter_rows(min_row=2):
    for c in row: c.font = A; c.alignment = Alignment(wrap_text=True, vertical='top')
for c in range(9, 13):
    for rr in range(2, r + 1): ws.cell(rr, c).fill = PatternFill('solid', start_color='FFFF00')
dv = DataValidation(type='list', formula1='"Correct,Wrong,Partly correct"', allow_blank=True); ws.add_data_validation(dv); dv.add(f'I2:I{r}')
for i, w in enumerate([30, 18, 10, 60, 10, 16, 10, 60, 14, 40, 22, 12], 1): ws.column_dimensions[get_column_letter(i)].width = w
ws.freeze_panes = 'B2'; ws.auto_filter.ref = f'A1:L{r}'
NF = r
# ---- Nerve paths ----
ws = wb.create_sheet('Nerve paths')
paths = [('brachial plexus', 'Roots beside C5–T1 → behind the middle of the clavicle → axilla, medial to the humeral neck'),
 ('musculocutaneous nerve', 'Axilla → through coracobrachialis → between biceps and brachialis → lateral elbow'),
 ('median nerve', 'Axilla → medial arm with the brachial artery → cubital fossa → between the forearm flexors → carpal tunnel → palm'),
 ('anterior interosseous nerve', 'Branch of median below the elbow → on the interosseous membrane → pronator quadratus'),
 ('ulnar nerve', 'Axilla → medial arm → behind the medial epicondyle → medial forearm → beside the pisiform (Guyon canal) → hypothenar'),
 ('radial nerve', 'Axilla → spiral (radial) groove behind the humerus → lateral, in front of the lateral epicondyle → superficial branch down the radius; posterior interosseous branch through supinator to the back of the forearm'),
 ('axillary nerve', 'Axilla → quadrangular space behind the surgical neck → around the lateral humerus under deltoid'),
 ('femoral nerve', 'Beside L3 in psoas → under the inguinal ligament → femoral triangle → anterior thigh; saphenous branch down the medial knee and leg'),
 ('obturator nerve', 'Beside L3 → lateral pelvic wall → obturator foramen → medial thigh'),
 ('sciatic nerve', 'Sacral plexus → greater sciatic notch → between greater trochanter and ischial tuberosity → posterior thigh → popliteal apex'),
 ('tibial nerve', 'Popliteal fossa → deep posterior leg → behind the medial malleolus'),
 ('common fibular nerve', 'Lateral popliteal fossa → around the neck of the fibula'),
 ('deep fibular nerve', 'Fibular neck → anterior leg on the interosseous membrane → front of the ankle'),
 ('superficial fibular nerve', 'Fibular neck → lateral leg → anterolateral ankle')]
ws.append(['Nerve', 'Route drawn (schematic, both sides)', 'Verdict', 'What to fix', 'Reviewer'])
for c in range(1, 6): ws.cell(1, c).font = B
for p in paths: ws.append(list(p) + ['', '', ''])
for row in ws.iter_rows(min_row=2):
    for c in row: c.font = A; c.alignment = Alignment(wrap_text=True, vertical='top')
for rr in range(2, len(paths) + 2):
    for c in (3, 4, 5): ws.cell(rr, c).fill = PatternFill('solid', start_color='FFFF00')
dv2 = DataValidation(type='list', formula1='"Correct,Wrong,Partly correct"', allow_blank=True); ws.add_data_validation(dv2); dv2.add(f'C2:C{len(paths)+1}')
for i, w in enumerate([28, 100, 14, 40, 12], 1): ws.column_dimensions[get_column_letter(i)].width = w
# ---- Summary (formulas) ----
ws = wb.create_sheet('Summary')
ws.append(['Measure', 'Count']); ws['A1'].font = B; ws['B1'].font = B
items = [('Facts in the app', f'=COUNTA(Facts!A2:A{NF})'), ('Verified (2+ sources)', f'=COUNTIF(Facts!F2:F{NF},"verified")'),
 ("AI, matches Gray's 1918", f'=COUNTIF(Facts!F2:F{NF},"MATCH")'), ('AI, needs review', f'=COUNTIFS(Facts!E2:E{NF},"ai",Facts!F2:F{NF},"<>MATCH")'),
 ('Used in quizzes', f'=COUNTIF(Facts!G2:G{NF},"yes")'), ('Reviewed so far', f'=COUNTA(Facts!I2:I{NF})'), ('Marked wrong', f'=COUNTIF(Facts!I2:I{NF},"Wrong")')]
for k, f in items: ws.append([k, f])
for row in ws.iter_rows(min_row=2):
    for c in row: c.font = A
ws.column_dimensions['A'].width = 30; ws.column_dimensions['B'].width = 12
wb.save('/mnt/user-data/outputs/Anatomy_Graph_Fact_Review.xlsx'); print('rows', NF - 1)
