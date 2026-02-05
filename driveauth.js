/* driveauth.js
   Google Drive OAuth (GIS)
   One-time consent, silent reuse
   No UI, no crypto
*/

(function () {

  // --------------------
  // CONFIG
  // --------------------
  const GOOGLE_CLIENT_ID =
    "628807779499-qq9iinlr23b5tfk06bbt55as264hlo2o.apps.googleusercontent.com";

  const DRIVE_SCOPE =
    "https://www.googleapis.com/auth/drive.appdata";

  // --------------------
  // INTERNAL STATE (SCOPED — NO GLOBAL COLLISION)
  // --------------------
  let tokenClient = null;
  let driveToken = null;
  let authInProgress = false;

  // --------------------
  // INIT
  // --------------------
  function initDriveAuth() {
    if (tokenClient) return;
    if (!window.google?.accounts?.oauth2) return;

    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      prompt: "",
      callback: (resp) => {
        authInProgress = false;

        if (!resp || !resp.access_token) {
          Log.error("AUTH", "Token missing");
          return;
        }

        driveToken = resp.access_token;
        Log.info("AUTH", "Token acquired");

        Drive.setAccessToken(driveToken);
      }
    });

    Log.info("AUTH", "Token client initialized");
  }

  // --------------------
  // REQUEST TOKEN
  // --------------------
  function requestDriveToken() {
    if (driveToken || authInProgress) return;

    authInProgress = true;
    Log.info("AUTH", "Requesting token");

    tokenClient.requestAccessToken();
  }

  // --------------------
  // AUTO-HOOK AFTER UNLOCK
  // --------------------
  setInterval(() => {
    if (!window.Core) return;
    if (Core.locked) return;
    if (Core.driveReady) return;

    initDriveAuth();
    requestDriveToken();
  }, 100);

  // --------------------
  // EXPORT (OPTIONAL)
  // --------------------
  window.DriveAuth = {
    request: requestDriveToken
  };

})();
