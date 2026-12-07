# Marked-up revision

`report_marked.tex` marks every change since the version the advisor reviewed on 5 December 2026, which was built from commit `a180f18`. Added text is blue with a wavy underline, deleted text is red and struck through, and a change bar sits in the margin next to each change.

To compile it, upload it into the same Overleaf project as `latex/`, because it uses the same `figures/` and `IEEEtran.cls`. Set it as the main document and compile with pdfLaTeX. Use the clean `latex/report.tex` for the final submission.

To rebuild it after further edits:

```bash
git show a180f18:docs/project_report/latex/report_single_file.tex > /tmp/old.tex
latexdiff --type=CULINECHBAR /tmp/old.tex docs/project_report/latex/report_single_file.tex \
  > docs/project_report/revision/report_marked.tex
```
