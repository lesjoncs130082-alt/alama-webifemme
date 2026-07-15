// Fonction serveur (Vercel) : reçoit le prompt + le moteur choisi ("claude" ou "openai")
// depuis la page Alma, appelle le bon fournisseur avec la clé secrète correspondante
// (jamais visible côté client), renvoie le texte.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Méthode non autorisée." });
    return;
  }

  const { prompt, moteur } = req.body || {};
  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "Le message envoyé à Alma est vide ou invalide." });
    return;
  }

  const moteurChoisi = moteur === "openai" ? "openai" : "claude";

  try {
    const texte =
      moteurChoisi === "openai"
        ? await appellerOpenAI(prompt)
        : await appellerClaude(prompt);
    res.status(200).json({ texte, moteur: moteurChoisi });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || String(err) });
  }
}

async function appellerClaude(prompt) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    const e = new Error(
      "Clé Claude manquante côté serveur. Dans Vercel : Settings > Environment Variables > ajouter ANTHROPIC_API_KEY, puis redéployer."
    );
    e.status = 500;
    throw e;
  }

  const reponse = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 2600,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!reponse.ok) {
    const detail = await reponse.text();
    const e = new Error("Erreur côté Claude : " + detail);
    e.status = 502;
    throw e;
  }

  const data = await reponse.json();
  return (data.content || []).map((bloc) => bloc.text || "").join("");
}

async function appellerOpenAI(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const e = new Error(
      "Clé ChatGPT manquante côté serveur. Dans Vercel : Settings > Environment Variables > ajouter OPENAI_API_KEY, puis redéployer."
    );
    e.status = 500;
    throw e;
  }

  const reponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + apiKey,
    },
    body: JSON.stringify({
      model: "gpt-5.4-mini",
      max_tokens: 2600,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!reponse.ok) {
    const detail = await reponse.text();
    const e = new Error("Erreur côté ChatGPT : " + detail);
    e.status = 502;
    throw e;
  }

  const data = await reponse.json();
  return data.choices?.[0]?.message?.content || "";
}
