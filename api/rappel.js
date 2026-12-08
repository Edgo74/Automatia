// Route Vercel : POST /api/rappel
// Reçoit le formulaire « Être rappelé » et t'envoie un e-mail via Resend.
// Variables d'environnement (à mettre dans Vercel > Settings > Environment Variables, jamais dans le code) :
//   RESEND_API_KEY  : la clé API Resend
//   RAPPEL_TO       : ton adresse e-mail, qui reçoit les demandes
//   RAPPEL_FROM     : facultatif. Par défaut "Pizzeria T1 <onboarding@resend.dev>"
//                     (onboarding@resend.dev n'envoie qu'à l'adresse du compte Resend ; un domaine vérifié lève cette limite)

const MAX = { prenom: 60, restaurant: 120, ville: 80, telephone: 25 };

function clean(v, max) {
  return String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
}
function esc(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "method" });
  }

  const body = typeof req.body === "string" ? safeJson(req.body) : (req.body || {});

  // Piège à robots : un humain ne remplit jamais ce champ caché.
  if (body._gotcha) return res.status(200).json({ ok: true });

  const data = {};
  for (const k of Object.keys(MAX)) data[k] = clean(body[k], MAX[k]);

  const missing = Object.keys(MAX).filter((k) => !data[k]);
  if (missing.length) return res.status(400).json({ ok: false, error: "missing", fields: missing });

  const tel = data.telephone.replace(/[\s.\-]/g, "");
  if (!/^(\+33|0033|0)[1-9]\d{8}$/.test(tel)) return res.status(400).json({ ok: false, error: "phone" });

  const key = process.env.RESEND_API_KEY;
  const to = process.env.RAPPEL_TO;
  if (!key || !to) return res.status(500).json({ ok: false, error: "config" });

  const telIntl = tel.replace(/^(0033|0)/, "+33");
  const sujet = `À rappeler : ${data.restaurant} (${data.ville})`;
  const html = `
    <h2 style="font-family:sans-serif">Nouvelle demande de rappel</h2>
    <table style="font-family:sans-serif;font-size:15px;border-collapse:collapse">
      <tr><td style="padding:4px 12px 4px 0;color:#666">Prénom</td><td><b>${esc(data.prenom)}</b></td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#666">Restaurant</td><td><b>${esc(data.restaurant)}</b></td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#666">Ville</td><td>${esc(data.ville)}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#666">Téléphone</td><td><a href="tel:${esc(telIntl)}">${esc(data.telephone)}</a></td></tr>
    </table>
    <p style="font-family:sans-serif;color:#666;font-size:13px">Envoyé depuis la page du test T1 le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}.</p>`;

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RAPPEL_FROM || "Pizzeria T1 <onboarding@resend.dev>",
        to: [to],
        subject: sujet,
        html,
        text: `Prénom : ${data.prenom}\nRestaurant : ${data.restaurant}\nVille : ${data.ville}\nTéléphone : ${data.telephone}`,
      }),
    });
    if (!r.ok) {
      console.error("Resend", r.status, await r.text());
      return res.status(502).json({ ok: false, error: "send" });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Resend", e);
    return res.status(502).json({ ok: false, error: "send" });
  }
};

function safeJson(s) {
  try { return JSON.parse(s); } catch { return {}; }
}
