# Screen Credits

[Screen Credits on CoolCode](https://coolcode.ca/screencredits/) · [Sources and method](https://coolcode.ca/screencredits/#method)

Which Canadian shows list the same company? Play a six-question quiz or follow company names through federal film and TV tax credit records.

<!-- coolcode:guide -->
Try Double Feature with Degrassi, then follow Epitome Pictures Inc. to 27 entries. Select a bar to see the 17 entries in the 1995–2010 list or the 10 in the newer file. The lists overlap in 2010 and may include several rows for one show.
<!-- /coolcode:guide -->

## Try it

- [Play Double Feature](https://coolcode.ca/screencredits/#round=degrassi). Pick the title with the same listed company name. Each match earns one point. Degrassi: The Next Generation (I) and Instant Star (I) list Epitome Pictures Inc. at records 2,848 and 5,519 in the 1995–2010 CSV. The tickets show the printed titles, company names and source rows. Open the company and use Back to quiz to keep playing.
- [Explore Epitome Pictures Inc.](https://coolcode.ca/screencredits/#company=Epitome+Pictures+Inc.) Company counts include all matching rows across both files, counting an exact name once per row. Bar lengths show the share of these rows in each file. Select a bar to filter by file. The periods identify the files. They do not specify release dates.
- Search Schitt’s Creek. Open the first season at row 16,568 in the since-2010 CSV, then select Not A Real Company Productions Inc. This exact name appears once. Back to results restores the other seasons and the farewell special. When a name appears on several titles, the preview favours a title that starts with a different word.

## What the records mean

Canadian Heritage lists certified productions in two files covering 1995–2010 and since 2010. The newer list is dated July 13, 2026. A Part A certificate identifies the named recipient. No conclusions about tax amounts, ownership or full-season certification follow. Heritage can remove revoked entries from a later edition. The two lists overlap in 2010. Keep repeated titles and all company fields. Word searches fold accents. A company link uses the entire printed name, ignoring case and spacing.

The footer shows the date the inputs were checked. This is a reviewed snapshot. The date does not imply continuous monitoring. The publisher links, file names and SHA-256 checksums are in [sources.json](sources.json).

## Privacy and navigation

Search, selection and quiz scoring run locally. Reloading clears your score. Copy question includes only the starting question ID. The tool uses no cookies or browser storage. A search link can include your query, filters and page. Check it before sharing. The shared CoolCode counter identifies the tool. Following a source link opens the publisher’s site. Fonts are self-hosted with their licences in web/. Use relative paths for assets and keep the final navigation pass in scripts/build.py after generating all pages.

## Expand or customize

1. Edit [web/presets.json](web/presets.json). Add a title or company to searches, or set pageSize to a positive integer. The first entry opens by default. Visitors can use the complete index. For each quiz question add a unique stable slug in `id`, one printed `title` and three printed titles in `choices`. Match case and spaces loosely but keep accents, punctuation and season numbers. Each title must identify one row. Exactly one choice must share a company name with the clue. The tool calculates answers from the records. The data test flags a missing or ambiguous round. When changing the number or order of questions, update the browser walkthrough and public description too.
2. A preset change needs no network refresh. For a source change, download the official files, check their layout and coverage, calculate each digest with `sha256sum` and edit the URL, file name and digest in sources.json. Advance edition to the actual review date. Use the standard Python library. Record the CSV header row, period label and count. Retain both original periods when updating the newer list. Recheck the fields and validation in scripts/collect.py for a new edition.
3. Run `python3 scripts/collect.py --output /tmp/screencredits-review.json`. Add `--cache /path/to/files` to read the named files offline. Review changes in counts, any missing values, the worked examples and exact source references before copying the result to web/records.json. Keep earlier releases available in Git. Update dates and examples in web/index.html, tool.json, this guide and the tests as needed.
4. Run the checks below. Preview with `python3 -m http.server 8000 --directory dist`. Check the selected examples and the sources on desktop and mobile. Commit only reviewed inputs, source, tests and documentation. Verify both Git email fields and run `git push origin main`. The Pages workflow builds offline and publishes after tests pass.
5. Verify the live page, then follow the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) including guide, metadata and operations checks.

## Checks

The build requires Python 3. Browser checks use Playwright and Chromium.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
```
