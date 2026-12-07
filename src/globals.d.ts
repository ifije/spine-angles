// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

/** Version from package.json, substituted at build time. */
declare const __APP_VERSION__: string

/** The day the app was built (UTC, YYYY-MM-DD), substituted at build time. */
declare const __BUILD_DATE__: string

/** Which of the help's `needs` files (src/help.json) were in the repository when the app was built. */
declare const __GUIDE_PRESENT__: string[]
