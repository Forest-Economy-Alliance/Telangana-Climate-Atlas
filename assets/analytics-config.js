/* Analytics settings. Pick one provider and paste its ID, then deploy.
   provider: "none" (default, nothing is sent), "gtm", "plausible", "umami", "ga4" or "posthog"
     gtm:       id = the Google Tag Manager container ID, e.g. "GTM-XXXXXXX". GA4 is then set up inside Tag Manager.
     plausible: id = the site domain as entered in Plausible, e.g. "climateatlas.example.org"
     umami:     id = the Website ID (a UUID) from Umami Cloud
     ga4:       id = the Measurement ID, e.g. "G-XXXXXXXXXX"
     posthog:   id = the Project API key (starts with "phc_"); host = "https://eu.i.posthog.com" or "https://us.i.posthog.com"
   To see what would be sent without sending it, open any page with ?analytics=debug and look at the browser console. */
window.ATLAS_ANALYTICS = {
  provider: "gtm",
  id: "GTM-PCPNKLZK", // BIPP's Google Tag Manager container
  host: "",
  respectDoNotTrack: true // send nothing when the browser asks not to be tracked (Do Not Track or Global Privacy Control)
};
