// Adapted from WeddingSite site-urls.js
const BASE="sendoff.site"
  var RESERVED = ["www", "api", "app", "admin", "owner", "auth", "login", "signin", "signup", "account", "dashboard",
    "mail", "email", "smtp", "static", "cdn", "assets", "status", "docs", "help", "support", "blog",
    "billing", "pay", "payments", "checkout", "webhooks", "staging", "preview", "dev", "test", "demo-admin"];

  function isSubdomainSlug(slug) {
    slug = String(slug || "");
    return /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(slug) && RESERVED.indexOf(slug) < 0;
  }
  function slugFromHost(host) {
    host = String(host == null ? "" : host).toLowerCase();
    if (host.slice(-(BASE.length + 1)) !== "." + BASE) return "";
    var label = host.slice(0, -(BASE.length + 1));
    return label.indexOf(".") < 0 && isSubdomainSlug(label) ? label : "";
  }
export {isSubdomainSlug,slugFromHost}

