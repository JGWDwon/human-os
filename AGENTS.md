# Human-OS app maintenance

When a release changes the app's user-facing workflow, study rules, or exported data meaning, update the corresponding entries and revision in `docs/app-usage-for-coaches.json` with the implementation. This file is included in JSON backup metadata and the PC analysis program reads the committed guide during source precheck. Describe historical compatibility and the meaning of missing data when relevant. The guide describes app behavior and data semantics; it is not evidence that a user performed an action or that a strategy worked.
