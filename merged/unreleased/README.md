# Unreleased Worlds Index

<!-- coolcode:guide -->
Try the fictional project list and search Fogbound to follow one game from prototype to production. For real records, open a Canada Media Fund XLSX or CSV export. Review Column settings and select Remember in this browser to reopen the matched fields next time. Searches and pins stay in the tab. Verify release history separately.
<!-- /coolcode:guide -->

A browser-local CoolCode workbench for private research into games, films and interactive projects supported by the Canada Media Fund.

Try the [fictional walkthrough](https://coolcode.ca/screencredits/unreleased/#example) without a file, or work with real records below.

1. Open the official [Funded Projects Database](https://cmf-fmc.ca/funded-projects/) and filter by year, program or project.
2. Select **Export Results (XLSX)** in the source. CSV exports are also supported.
3. Open the file in the Unreleased Worlds Index and search the imported rows. Use **Column settings** to correct any unmapped fields. A project title column is required. For a legacy .xls workbook, use Save As in Excel or LibreOffice to convert to .xlsx or .csv.
4. Optionally choose **Remember in this browser**. The saved copy opens on ordinary return visits. Opening another export or trying the demo leaves it untouched. Choose **Replace saved copy in this browser** to update it after changing columns or obtaining a newer export.
5. **Delete saved copy** removes the persistent copy. **Close in this tab** clears the current view. Use both on a shared device.

Search covers the full imported row, including unrecognized columns. Exact phrases can be enclosed in double quotes. Filters appear for relevant columns when the export contains values. Use the fiscal-year chart, project record details, and an in-tab research queue to explore related funding stages. Original project lookup links open a matching search on CMF.

An export row describes a published funding record. One title may have multiple rows for different years or stages. Compare the original listing, production company catalogues, and archived sites to investigate whether, when, or under which name a project shipped.

## Compare with Screen Credits

Open a real project and choose **Compare with Screen Credits** to check that title and applicant against the public Canadian Heritage Part A certificate rows. The public snapshot loads on demand. The comparison stays in this tab and checks complete names, ignoring case and extra spaces. It distinguishes title, company and joint matches. Use the source CSV and record number to verify each lead. A shared name cannot establish a funding relationship, certification of the funded project or a release date. Fictional practice rows stay separate.

## Source and rights

CMF describes CSV export on the [official project database page](https://cmf-fmc.ca/funded-projects/). Its current export control uses XLSX. The [CMF legal terms](https://cmf-fmc.ca/legal/) limit copying and printing to internal use and reserve further publishing or distribution subject to written consent.

The public site contains invented practice rows. It never uploads the export or fetches a CMF database on a schedule. A lookup link sends a title to CMF or a title and applicant to DuckDuckGo when opened.

Only an explicit save writes one snapshot to IndexedDB in the current browser profile on the CoolCode origin. It contains the source filename, local save time, chosen column headings and mapping, and those columns of rows with usable titles. Other sheets, unmatched cells, searches, filters and pins are excluded. Reopen the original export to search extra fields. Anyone using the same profile can see the saved copy and same-origin scripts can access it. Browser storage may be cleared or evicted. Keep your original export. A failed replacement transaction leaves the prior snapshot intact.

Supported files are CSV/TSV and unencrypted XLSX, up to 50 MiB, 100,000 project rows, and 120 columns. The first visible worksheet is used. If the browser cannot unpack XLSX, save a CSV copy and use that instead. Fiscal-year trends describe the imported rows rather than every CMF project.

## Build and check

For the combined site run the [host checks](../../README.md#checks) in the repository root. For a standalone local preview run the commands below in this folder. The local preview includes a copy of the public credit list and its matching code. The combined build shares these assets with the parent.

```sh
python3 scripts/build.py
node --test tests/import.test.mjs
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium
python3 tests/browser_smoke.py --standalone
python3 -m http.server --directory dist
```

The standard library builder copies five static importer assets to the combined site at `/screencredits/unreleased/`. The standalone preview adds the two shared assets in `dist/`. Push reviewed web changes to main to run the build and Pages deployment. Visitors need only a modern browser. If IndexedDB is unavailable, current-tab imports still work.
