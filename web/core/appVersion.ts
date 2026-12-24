/** The newest app in Releases. Phones with an older one are told about it. Change it only when a version becomes the main download, not for a test build. */
export const LATEST_APP = '1.2.3'
/** The newest version of any kind. Only phones that can install an update from inside the app (1.2.2 and later) are told about it. Change it with every test release. */
export const LATEST_TEST_APP = '1.2.3'
export const latestFor = (app: unknown) => (typeof app === 'string' && /^1\.(2\.([2-9]|\d{2,})|[3-9]\.\d+)$/.test(app) ? LATEST_TEST_APP : LATEST_APP)
