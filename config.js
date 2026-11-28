// Vul hier alleen het publieke HTTPS-adres van de docentproxy in.
globalThis.DOBBLE_PROXY =
  ["localhost", "127.0.0.1"].includes(location.hostname) &&
  location.port === "8081"
    ? "http://127.0.0.1:8787"
    : "https://dobble-workshop-proxy.onrender.com";
